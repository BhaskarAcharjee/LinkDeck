import type { Collection, ItemType, LibraryItem, Project, ProjectItem } from '../../core/types';
import { getPathName } from '../library/collectionTree';
import { PLATFORM_LABELS } from '../design/platforms';

/** Short names people type for a service. */
const ALIASES: Record<string, string> = {
  yt: 'youtube', gh: 'github', fb: 'firebase', gpt: 'chatgpt', gcal: 'calendar', gdrive: 'drive', gdocs: 'docs',
  gsheets: 'sheets', wa: 'whatsapp', gcp: 'google cloud', ga: 'analytics', rc: 'revenuecat', lc: 'leetcode',
  gfg: 'geeksforgeeks'
};

/** `@name` narrows a search, for example "@article compose". */
const PREFIXES: Record<string, (d: SearchDoc) => boolean> = {
  quick: d => d.item.type === 'quick_link',
  bookmark: d => d.item.type === 'bookmark',
  article: d => d.item.type === 'article',
  design: d => !!d.item.design || d.item.launcherCategory === 'design',
  ai: d => d.item.launcherCategory === 'ai' || d.item.tags.includes('ai'),
  dev: d => d.item.launcherCategory === 'development',
  google: d => d.item.launcherCategory === 'google' || d.item.launcherCategory === 'media',
  social: d => d.item.launcherCategory === 'social',
  pinned: d => d.item.isPinned,
  favorite: d => d.item.isFavorite,
  unsorted: d => !d.item.collectionId
};

export const SEARCH_PREFIXES = [...Object.keys(PREFIXES), 'project', 'collection'];

interface SearchDoc {
  item: LibraryItem;
  title: string;
  projects: string;
  collection: string;
  tags: string;
  url: string;
  platform: string;
  notes: string;
}

export type SearchHit =
  | { kind: 'item'; score: number; item: LibraryItem }
  | { kind: 'project'; score: number; project: Project }
  | { kind: 'collection'; score: number; collection: Collection };

const WEIGHTS: [keyof Omit<SearchDoc, 'item'>, number][] = [
  ['title', 15], ['projects', 14], ['tags', 12], ['platform', 10], ['collection', 8], ['url', 6], ['notes', 4]
];

const ITEM_TYPE_BONUS: Record<ItemType, number> = { quick_link: 4, bookmark: 0, article: 0 };

export interface SearchSource {
  items: LibraryItem[];
  projects: Project[];
  collections: Collection[];
  projectItems: ProjectItem[];
}

/** Built once per library change. Searching only scans the prepared text. */
export class SearchIndex {
  private docs: SearchDoc[];
  private projects: Project[];
  private collections: Collection[];
  private includeNotes: boolean;

  constructor(source: SearchSource, includeNotes = true) {
    this.projects = source.projects;
    this.collections = source.collections;
    this.includeNotes = includeNotes;
    const projects = new Map(source.projects.map(p => [p.id, `${p.name} ${p.slug}`]));
    const paths = new Map(source.collections.map(c => [c.id, getPathName(source.collections, c.id).toLowerCase()]));
    const perItem = new Map<string, { names: string[]; notes: string[] }>();
    for (const l of source.projectItems) {
      const entry = perItem.get(l.itemId) ?? { names: [], notes: [] };
      entry.names.push(projects.get(l.projectId) ?? '', l.customGroup ?? '');
      entry.notes.push(l.notes ?? '');
      perItem.set(l.itemId, entry);
    }
    this.docs = source.items.map(item => ({
      item,
      title: `${item.title} ${item.shortLabel ?? ''}`.trim().toLowerCase(),
      projects: (perItem.get(item.id)?.names.join(' ') ?? '').toLowerCase(),
      collection: item.collectionId ? (paths.get(item.collectionId) ?? '') : 'unsorted',
      tags: item.tags.join(' ').toLowerCase(),
      url: `${item.url} ${item.serviceId ?? ''}`.toLowerCase(),
      platform: item.design
        ? `${PLATFORM_LABELS[item.design.platform]} ${item.design.creator ?? ''} design reference`.toLowerCase()
        : '',
      notes: [item.notes, item.description, ...(perItem.get(item.id)?.notes ?? [])].join(' ').toLowerCase()
    }));
  }

  private static parse(query: string) {
    let text = query.trim().toLowerCase();
    let prefix: string | undefined;
    const match = text.match(/^@(\w+)\s*/);
    if (match && SEARCH_PREFIXES.includes(match[1])) {
      prefix = match[1];
      text = text.slice(match[0].length);
    }
    return { prefix, tokens: text.split(/\s+/).filter(Boolean) };
  }

  /** Zero means no match: every word must appear somewhere. */
  private score(doc: SearchDoc, tokens: string[]): number {
    let total = 1;
    for (const token of tokens) {
      const alias = ALIASES[token];
      let best = 0;
      for (const [field, weight] of WEIGHTS) {
        if (field === 'notes' && !this.includeNotes) continue;
        const text = doc[field];
        if (text.includes(token) || (alias && text.includes(alias))) {
          best += weight;
          if (field === 'title' && (text.startsWith(token) || (alias && text.startsWith(alias)))) best += 10;
        }
      }
      if (best === 0) return 0;
      total += best;
    }
    const { item } = doc;
    if (item.isFavorite) total += 3;
    if (item.isPinned) total += 3;
    if (item.isArchived) total -= 20;
    return Math.max(1, total + ITEM_TYPE_BONUS[item.type] + Math.min(item.openCount * 0.5, 10));
  }

  /** Items that match, best first. An empty query returns everything in library order. */
  items(query: string): LibraryItem[] {
    const { prefix, tokens } = SearchIndex.parse(query);
    const filter = prefix ? PREFIXES[prefix] : undefined;
    const docs = filter ? this.docs.filter(filter) : this.docs;
    if (tokens.length === 0) return docs.map(d => d.item);
    return docs
      .map(d => ({ item: d.item, score: this.score(d, tokens) }))
      .filter(r => r.score > 0)
      .sort((a, b) => b.score - a.score)
      .map(r => r.item);
  }

  /** Items, projects and collections together, for the command palette. */
  universal(query: string, limit = 30): SearchHit[] {
    const { prefix, tokens } = SearchIndex.parse(query);
    const hits: SearchHit[] = [];
    const nameScore = (text: string) => {
      const lower = text.toLowerCase();
      if (!tokens.every(t => lower.includes(t))) return 0;
      return 20 + tokens.length * 12 + (tokens[0] && lower.startsWith(tokens[0]) ? 14 : 0);
    };
    if (!prefix || prefix === 'project') {
      for (const project of this.projects) {
        const score = nameScore(`${project.name} ${project.description ?? ''} ${project.tags.join(' ')}`);
        if (score && (tokens.length || prefix)) hits.push({ kind: 'project', score, project });
      }
    }
    if (!prefix || prefix === 'collection') {
      for (const collection of this.collections) {
        const score = nameScore(`${collection.name} ${collection.description ?? ''}`);
        if (score && (tokens.length || prefix)) hits.push({ kind: 'collection', score, collection });
      }
    }
    if (prefix !== 'project' && prefix !== 'collection') {
      const filter = prefix ? PREFIXES[prefix] : undefined;
      for (const doc of this.docs) {
        if (filter && !filter(doc)) continue;
        const score = this.score(doc, tokens);
        if (score > 0) hits.push({ kind: 'item', score, item: doc.item });
      }
    }
    return hits.sort((a, b) => b.score - a.score).slice(0, limit);
  }
}

/** Launcher order: pinned first in their own order, then most and most recently used. */
export function rankQuickLinks(items: LibraryItem[], now = Date.now()): LibraryItem[] {
  const DAY = 86_400_000;
  const score = (i: LibraryItem) => {
    const age = i.lastOpenedAt ? now - i.lastOpenedAt : Infinity;
    return Math.min(i.openCount * 2, 80) + (age < DAY ? 20 : age < 7 * DAY ? 10 : age < 30 * DAY ? 5 : 0);
  };
  return items
    .filter(i => i.type === 'quick_link' && !i.isHidden && !i.isArchived)
    .sort((a, b) => {
      if (a.isPinned !== b.isPinned) return a.isPinned ? -1 : 1;
      if (a.isPinned) return a.sortOrder - b.sortOrder;
      return score(b) - score(a) || a.sortOrder - b.sortOrder;
    });
}
