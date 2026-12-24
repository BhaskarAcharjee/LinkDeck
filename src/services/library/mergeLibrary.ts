import type {
  Collection,
  ItemPreview,
  LibraryData,
  LibraryItem,
  Project,
  ProjectItem
} from '../../core/types';
import { getDescendantIds, parentsFirst } from './collectionTree';
import { newId } from './itemFactory';

/**
 * What to do when an incoming item is already in the library.
 * - skip: leave the existing item exactly as it is
 * - fill: only fill in fields that are empty
 * - overwrite: take the incoming title, organization and metadata
 * - keep_both: add it again as a separate record
 */
export type DuplicateMode = 'skip' | 'fill' | 'overwrite' | 'keep_both';

export interface MergeSummary {
  added: number;
  updated: number;
  unchanged: number;
  collectionsAdded: number;
  projectsAdded: number;
  associationsAdded: number;
}

export interface MergePlan {
  items: LibraryItem[];
  collections: Collection[];
  projects: Project[];
  projectItems: ProjectItem[];
  previews: ItemPreview[];
  summary: MergeSummary;
  /** Incoming item id -> id in the library. */
  itemIds: Map<string, string>;
}

const FILLABLE = [
  'favicon', 'shortLabel', 'description', 'notes', 'collectionId', 'accountProfileId', 'serviceId', 'launcherCategory',
  'customIcon', 'customColor', 'readingStatus', 'estimatedReadingTime', 'readAt', 'source', 'thumbnail', 'design'
] as const satisfies readonly (keyof LibraryItem)[];

const isEmpty = (v: unknown) => v === undefined || v === null || v === '';
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

function mergeItem(existing: LibraryItem, incoming: LibraryItem, mode: 'fill' | 'overwrite'): LibraryItem {
  const merged: LibraryItem = { ...existing };
  if (mode === 'overwrite') {
    const { id: _id, openCount, lastOpenedAt, createdAt, updatedAt: _u, ...rest } = incoming;
    // Fields the import does not know about must not blank out what is here.
    Object.assign(merged, Object.fromEntries(Object.entries(rest).filter(([, v]) => v !== undefined)));
    merged.openCount = Math.max(existing.openCount, openCount || 0);
    merged.lastOpenedAt = Math.max(existing.lastOpenedAt || 0, lastOpenedAt || 0) || undefined;
    merged.createdAt = Math.min(existing.createdAt, createdAt);
  } else {
    for (const key of FILLABLE) {
      if (isEmpty(merged[key]) && !isEmpty(incoming[key])) Object.assign(merged, { [key]: incoming[key] });
    }
    if (merged.tags.length === 0) merged.tags = incoming.tags;
  }
  return merged;
}

/**
 * Works out what to write so `incoming` becomes part of `current`. Items match
 * by id, then by canonical URL. Merging the same data twice changes nothing.
 */
export function planMerge(current: LibraryData, incoming: LibraryData, mode: DuplicateMode): MergePlan {
  const summary: MergeSummary = {
    added: 0, updated: 0, unchanged: 0, collectionsAdded: 0, projectsAdded: 0, associationsAdded: 0
  };
  const now = Date.now();

  // Collections: same id, else same name under the same parent.
  const collections = new Map(current.collections.map(c => [c.id, c]));
  const collectionPuts = new Map<string, Collection>();
  const collectionIds = new Map<string, string>();
  const nameKey = (parentId: string | undefined, name: string) => `${parentId || ''}::${name.trim().toLowerCase()}`;
  const byName = new Map(current.collections.map(c => [nameKey(c.parentId, c.name), c.id]));
  for (const c of parentsFirst(incoming.collections)) {
    const parentId = c.parentId ? collectionIds.get(c.parentId) : undefined;
    const match = collections.has(c.id) ? c.id : byName.get(nameKey(parentId, c.name));
    if (!match) {
      const added = { ...c, parentId };
      collections.set(c.id, added);
      collectionPuts.set(c.id, added);
      collectionIds.set(c.id, c.id);
      byName.set(nameKey(parentId, c.name), c.id);
      summary.collectionsAdded++;
      continue;
    }
    collectionIds.set(c.id, match);
    if (mode === 'overwrite') {
      const existing = collections.get(match)!;
      const next = { ...existing, ...c, id: match, parentId, createdAt: existing.createdAt };
      const loops =
        parentId === match || (parentId && getDescendantIds([...collections.values()], match).includes(parentId));
      if (loops) next.parentId = existing.parentId;
      if (!same(next, existing)) {
        collections.set(match, next);
        collectionPuts.set(match, next);
      }
    }
  }

  // Projects: same id, else same name or slug.
  const projects = new Map(current.projects.map(p => [p.id, p]));
  const projectPuts = new Map<string, Project>();
  const projectIds = new Map<string, string>();
  for (const p of incoming.projects) {
    const match =
      projects.get(p.id) ??
      [...projects.values()].find(
        x => x.name.toLowerCase() === p.name.toLowerCase() || (!!p.slug && x.slug.toLowerCase() === p.slug.toLowerCase())
      );
    projectIds.set(p.id, match?.id ?? p.id);
    if (!match) {
      projects.set(p.id, p);
      projectPuts.set(p.id, p);
      summary.projectsAdded++;
    } else if (mode === 'overwrite') {
      const defined = Object.fromEntries(Object.entries(p).filter(([, v]) => v !== undefined));
      const next = { ...match, ...defined, id: match.id, createdAt: match.createdAt };
      if (!same(next, match)) {
        projects.set(match.id, next);
        projectPuts.set(match.id, next);
      }
    }
  }

  // Items: same id, else same canonical URL.
  const items = new Map(current.items.map(i => [i.id, i]));
  const byUrl = new Map<string, string>();
  for (const i of current.items) if (!byUrl.has(i.urlKey)) byUrl.set(i.urlKey, i.id);
  const itemPuts = new Map<string, LibraryItem>();
  const itemIds = new Map<string, string>();
  for (const raw of incoming.items) {
    const item = { ...raw, collectionId: raw.collectionId ? collectionIds.get(raw.collectionId) : undefined };
    const matchId = items.has(item.id) ? item.id : byUrl.get(item.urlKey);
    if (!matchId || mode === 'keep_both') {
      const id = items.has(item.id) ? newId('dup') : item.id;
      const added = { ...item, id };
      items.set(id, added);
      itemPuts.set(id, added);
      itemIds.set(raw.id, id);
      if (!byUrl.has(item.urlKey)) byUrl.set(item.urlKey, id);
      summary.added++;
      continue;
    }
    itemIds.set(raw.id, matchId);
    const existing = items.get(matchId)!;
    const merged = mode === 'skip' ? existing : mergeItem(existing, item, mode);
    if (same(merged, existing)) {
      summary.unchanged++;
    } else {
      const next = { ...merged, updatedAt: now };
      items.set(matchId, next);
      itemPuts.set(matchId, next);
      summary.updated++;
    }
  }

  // Associations: one per project and item, whatever the ids say.
  const linkKey = (l: ProjectItem) => `${l.projectId}::${l.itemId}`;
  const links = new Map(current.projectItems.map(l => [linkKey(l), l]));
  const linkIds = new Set(current.projectItems.map(l => l.id));
  const linkPuts = new Map<string, ProjectItem>();
  for (const raw of incoming.projectItems) {
    const projectId = projectIds.get(raw.projectId);
    const itemId = itemIds.get(raw.itemId);
    if (!projectId || !itemId) continue;
    const link = { ...raw, projectId, itemId };
    const existing = links.get(linkKey(link));
    if (existing) {
      if (mode !== 'overwrite') continue;
      const next = { ...existing, ...link, id: existing.id, createdAt: existing.createdAt };
      if (!same(next, existing)) linkPuts.set(linkKey(next), next);
      continue;
    }
    if (linkIds.has(link.id)) link.id = newId('pi');
    linkIds.add(link.id);
    links.set(linkKey(link), link);
    linkPuts.set(linkKey(link), link);
    summary.associationsAdded++;
  }

  const havePreview = new Set(current.previews.map(p => p.id));
  const previews: ItemPreview[] = [];
  for (const p of incoming.previews) {
    const id = itemIds.get(p.id);
    if (id && (mode === 'overwrite' || !havePreview.has(id))) previews.push({ ...p, id });
  }

  return {
    items: [...itemPuts.values()],
    collections: [...collectionPuts.values()],
    projects: [...projectPuts.values()],
    projectItems: [...linkPuts.values()],
    previews,
    summary,
    itemIds
  };
}
