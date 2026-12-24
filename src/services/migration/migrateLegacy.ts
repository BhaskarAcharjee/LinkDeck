import type {
  AccountProfile,
  AppSettings,
  Collection,
  LibraryData,
  LibraryItem,
  Project,
  ProjectItem
} from '../../core/types';
import type {
  LegacyArticle,
  LegacyBookmark,
  LegacyProjectResource,
  LegacyQuickSite
} from '../../core/legacyTypes';
import { detectDesign } from '../design/platforms';
import { normalizeProjectPurpose } from '../library/projectPurpose';
import { typeDefaults, urlFields } from '../library/itemFactory';

export interface LegacyLibrary {
  bookmarks?: LegacyBookmark[];
  quickSites?: LegacyQuickSite[];
  articles?: LegacyArticle[];
  collections?: Collection[];
  projects?: Project[];
  projectResources?: LegacyProjectResource[];
  accountProfiles?: AccountProfile[];
  settings?: AppSettings;
}

export interface MigrationReport {
  input: { quickLinks: number; bookmarks: number; articles: number; collections: number; projects: number; associations: number };
  output: { items: number; collections: number; projects: number; associations: number };
  /** Bookmarks recognised as design references from their address. */
  designReferences: string[];
  /** Items whose collection no longer existed. They are in Unsorted now. */
  brokenCollections: string[];
  /** Associations that pointed at a missing item or project. */
  droppedAssociations: string[];
  /** Two old records used one id; the second got a new one. */
  renamedIds: { from: string; to: string }[];
  /** Different records with the same address. Reported, never merged. */
  duplicates: { urlKey: string; ids: string[] }[];
}

/** Moves every field not consumed by the new model into `legacy`. */
function leftovers(record: object, used: string[]): Record<string, unknown> | undefined {
  const rest = Object.entries(record).filter(([k, v]) => !used.includes(k) && v !== undefined);
  return rest.length ? Object.fromEntries(rest) : undefined;
}

const COMMON = ['id', 'title', 'url', 'cleanUrl', 'domain'];

function fromQuickSite(q: LegacyQuickSite): LibraryItem {
  return {
    id: q.id,
    type: 'quick_link',
    title: q.title,
    ...urlFields(q.url),
    cleanUrl: q.cleanUrl || urlFields(q.url).cleanUrl,
    favicon: q.icon,
    shortLabel: q.shortLabel,
    tags: [],
    accountProfileId: q.accountProfileId,
    isPinned: !!q.isPinned,
    isFavorite: false,
    isArchived: false,
    isHidden: !!q.isHidden,
    openCount: q.openCount || 0,
    lastOpenedAt: q.lastOpenedAt,
    sortOrder: q.sortOrder || 0,
    createdAt: q.createdAt,
    updatedAt: q.updatedAt ?? q.createdAt,
    serviceId: q.serviceId,
    launcherCategory: q.category,
    customIcon: q.customIcon,
    customColor: q.customColor,
    legacy: leftovers(q, [
      ...COMMON, 'icon', 'shortLabel', 'accountProfileId', 'isPinned', 'isHidden', 'openCount', 'lastOpenedAt',
      'sortOrder', 'createdAt', 'updatedAt', 'serviceId', 'category', 'customIcon', 'customColor'
    ])
  };
}

function fromBookmark(b: LegacyBookmark): LibraryItem {
  const design = detectDesign(b.url);
  return {
    id: b.id,
    type: 'bookmark',
    title: b.title,
    ...urlFields(b.url),
    cleanUrl: b.cleanUrl || urlFields(b.url).cleanUrl,
    favicon: b.favicon,
    description: b.description,
    notes: b.notes,
    collectionId: b.collectionId,
    tags: b.tags || [],
    accountProfileId: b.accountProfileId,
    isPinned: !!b.isPinned,
    isFavorite: !!b.isFavorite,
    isArchived: !!b.isArchived,
    isHidden: false,
    openCount: b.openCount || 0,
    lastOpenedAt: b.lastOpenedAt,
    sortOrder: b.sortOrder || 0,
    createdAt: b.createdAt,
    updatedAt: b.updatedAt ?? b.createdAt,
    linkHealth: b.linkHealth,
    design: design?.isReference ? { platform: design.platform } : undefined,
    legacy: leftovers(b, [
      ...COMMON, 'favicon', 'description', 'notes', 'collectionId', 'tags', 'accountProfileId', 'isPinned',
      'isFavorite', 'isArchived', 'openCount', 'lastOpenedAt', 'sortOrder', 'createdAt', 'updatedAt', 'linkHealth',
      // Becomes an association. A stage with no project has no home, so it stays in `legacy`.
      ...(b.projectId ? ['projectId', 'projectStage'] : [])
    ])
  };
}

function fromArticle(a: LegacyArticle, index: number): LibraryItem {
  return {
    id: a.id,
    type: 'article',
    title: a.title,
    ...urlFields(a.url),
    cleanUrl: a.cleanUrl || urlFields(a.url).cleanUrl,
    favicon: a.favicon,
    description: a.excerpt,
    collectionId: a.collectionId,
    tags: a.tags || [],
    isPinned: false,
    isFavorite: !!a.isFavorite,
    isArchived: a.readingStatus === 'archived',
    isHidden: false,
    openCount: 0,
    sortOrder: index + 1,
    createdAt: a.savedAt,
    updatedAt: a.updatedAt ?? a.savedAt,
    readingStatus: a.readingStatus || 'unread',
    estimatedReadingTime: a.estimatedReadingTime,
    readAt: a.readAt,
    source: a.source,
    thumbnail: a.thumbnail,
    legacy: leftovers(a, [
      ...COMMON, 'source', 'favicon', 'thumbnail', 'excerpt', 'collectionId', 'tags', 'readingStatus', 'isFavorite',
      'estimatedReadingTime', 'savedAt', 'updatedAt', 'readAt'
    ])
  };
}

/**
 * Converts a v1–v3 library to the v4 model. Pure, and always gives the same
 * output for the same input, so running it twice is harmless.
 */
export function migrateLegacy(source: LegacyLibrary): { library: LibraryData; report: MigrationReport } {
  const collections = source.collections || [];
  const projects = source.projects || [];
  const resources = source.projectResources || [];
  const collectionIds = new Set(collections.map(c => c.id));
  const projectIds = new Set(projects.map(p => p.id));

  const report: MigrationReport = {
    input: {
      quickLinks: source.quickSites?.length || 0,
      bookmarks: source.bookmarks?.length || 0,
      articles: source.articles?.length || 0,
      collections: collections.length,
      projects: projects.length,
      associations: resources.length
    },
    output: { items: 0, collections: collections.length, projects: projects.length, associations: 0 },
    designReferences: [],
    brokenCollections: [],
    droppedAssociations: [],
    renamedIds: [],
    duplicates: []
  };

  // Bookmarks go first: associations only ever pointed at bookmark ids, so on
  // an id clash the bookmark is the one that must keep it.
  const converted = [
    ...(source.bookmarks || []).map(fromBookmark),
    ...(source.quickSites || []).map(fromQuickSite),
    ...(source.articles || []).map(fromArticle)
  ];

  const items = new Map<string, LibraryItem>();
  const byUrl = new Map<string, string[]>();
  for (const raw of converted) {
    const item = { ...raw, ...typeDefaults(raw, raw.type) };
    if (items.has(item.id)) {
      let id = `${item.id}_${item.type}`;
      while (items.has(id)) id += '_2';
      report.renamedIds.push({ from: item.id, to: id });
      item.id = id;
    }
    if (item.collectionId && !collectionIds.has(item.collectionId)) {
      report.brokenCollections.push(item.id);
      item.legacy = { ...item.legacy, collectionId: item.collectionId };
      item.collectionId = undefined;
    }
    if (item.design) report.designReferences.push(item.id);
    byUrl.set(item.urlKey, [...(byUrl.get(item.urlKey) || []), item.id]);
    items.set(item.id, item);
  }
  report.duplicates = [...byUrl].filter(([, ids]) => ids.length > 1).map(([urlKey, ids]) => ({ urlKey, ids }));

  const links = new Map<string, ProjectItem>();
  for (const r of resources) {
    if (!items.has(r.bookmarkId) || !projectIds.has(r.projectId)) {
      report.droppedAssociations.push(r.id);
      continue;
    }
    const key = `${r.projectId}::${r.bookmarkId}`;
    if (links.has(key)) continue;
    links.set(key, {
      id: r.id,
      projectId: r.projectId,
      itemId: r.bookmarkId,
      purpose: normalizeProjectPurpose(r.purpose),
      customGroup: r.customGroup,
      isPinned: !!r.isPinned,
      sortOrder: r.sortOrder,
      createdAt: r.createdAt
    });
  }
  // Bookmarks once carried their project inline. Cover any that never got a link row.
  for (const b of source.bookmarks || []) {
    if (!b.projectId) continue;
    const key = `${b.projectId}::${b.id}`;
    if (links.has(key)) continue;
    if (!projectIds.has(b.projectId)) {
      report.droppedAssociations.push(`${b.id} -> ${b.projectId}`);
      continue;
    }
    links.set(key, {
      id: `pr_mig_${b.id}_${b.projectId}`,
      projectId: b.projectId,
      itemId: b.id,
      purpose: normalizeProjectPurpose(b.projectStage),
      isPinned: false,
      sortOrder: links.size + 1,
      createdAt: b.createdAt
    });
  }

  const library: LibraryData = {
    items: [...items.values()],
    collections,
    projects,
    projectItems: [...links.values()],
    accountProfiles: source.accountProfiles || [],
    previews: [],
    settings: source.settings
  };
  report.output.items = library.items.length;
  report.output.associations = library.projectItems.length;
  return { library, report };
}
