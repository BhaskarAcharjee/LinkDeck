import type { LibraryData, LibraryItem, ProjectItem } from '../../core/types';
import {
  buildTree,
  flattenTree,
  getDescendantIds,
  getPathName,
  withAncestors,
  type CollectionTreeNode
} from '../library/collectionTree';
import { groupLabel } from '../library/projectPurpose';
import { serializeBackup } from './backup';

export type ExportScope =
  | { type: 'all' }
  | { type: 'collection'; collectionId: string | 'unsorted' }
  | { type: 'project'; projectId: string }
  | { type: 'articles' }
  | { type: 'design' }
  | { type: 'selection'; itemIds: string[]; label?: string };

export interface ScopedLibrary {
  label: string;
  library: LibraryData;
}

/** The part of the library a scope covers. An unknown scope target gives nothing, never everything. */
export function scopeLibrary(scope: ExportScope, data: LibraryData): ScopedLibrary {
  if (scope.type === 'all') return { label: 'Entire LinkDeck library', library: data };

  let label: string;
  let items: LibraryItem[];
  let links: ProjectItem[] | undefined;
  switch (scope.type) {
    case 'collection': {
      const root = data.collections.find(c => c.id === scope.collectionId);
      if (scope.collectionId === 'unsorted') {
        label = 'Unsorted';
        items = data.items.filter(i => !i.collectionId);
      } else {
        const ids = new Set(root ? [root.id, ...getDescendantIds(data.collections, root.id)] : []);
        label = root?.name ?? 'Missing collection';
        items = data.items.filter(i => i.collectionId && ids.has(i.collectionId));
      }
      break;
    }
    case 'project': {
      const project = data.projects.find(p => p.id === scope.projectId);
      links = data.projectItems.filter(l => l.projectId === scope.projectId);
      const ids = new Set(links.map(l => l.itemId));
      label = project?.name ?? 'Missing project';
      items = data.items.filter(i => ids.has(i.id));
      break;
    }
    case 'articles':
      label = 'Articles';
      items = data.items.filter(i => i.type === 'article');
      break;
    case 'design':
      label = 'Design references';
      items = data.items.filter(i => i.design);
      break;
    case 'selection': {
      const ids = new Set(scope.itemIds);
      items = data.items.filter(i => ids.has(i.id));
      label = scope.label ?? `${items.length} selected items`;
      break;
    }
  }

  const itemIds = new Set(items.map(i => i.id));
  links ??= data.projectItems.filter(l => itemIds.has(l.itemId));
  const projectIds = new Set(links.map(l => l.projectId));
  if (scope.type === 'project') projectIds.add(scope.projectId);
  const subtree =
    scope.type === 'collection' ? [scope.collectionId, ...getDescendantIds(data.collections, scope.collectionId)] : [];
  return {
    label,
    library: {
      items,
      // Ancestors come along so the folder path survives.
      collections: withAncestors(data.collections, [...items.flatMap(i => i.collectionId ?? []), ...subtree]),
      projects: data.projects.filter(p => projectIds.has(p.id)),
      projectItems: links,
      previews: data.previews.filter(p => itemIds.has(p.id)),
      accountProfiles: []
    }
  };
}

export function exportJson(scope: ExportScope, data: LibraryData): string {
  const { label, library } = scopeLibrary(scope, data);
  return serializeBackup(library, scope.type, label);
}

const escapeHtml = (value: string) =>
  value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** One line per value: browsers and our parser both read the format line by line. */
const attr = (name: string, value: string | undefined) =>
  value ? ` ${name}="${escapeHtml(value.replace(/\s*\r?\n\s*/g, ' '))}"` : '';

/**
 * Netscape bookmark file, readable by every browser. Folders mirror the
 * collection tree and every item appears once; projects travel as attributes.
 */
export function exportHtml(scope: ExportScope, data: LibraryData): string {
  const { label, library } = scopeLibrary(scope, data);
  const accounts = new Map(data.accountProfiles.map(a => [a.id, a]));
  const projects = new Map(library.projects.map(p => [p.id, p]));
  const linksOf = new Map<string, ProjectItem[]>();
  for (const l of library.projectItems) linksOf.set(l.itemId, [...(linksOf.get(l.itemId) || []), l]);
  const seconds = (ms: number) => String(Math.floor(ms / 1000));
  const now = seconds(Date.now());
  const out: string[] = [];

  const writeItem = (item: LibraryItem, indent: string) => {
    const account = item.accountProfileId ? accounts.get(item.accountProfileId) : undefined;
    const linked = (linksOf.get(item.id) || []).flatMap(l => {
      const project = projects.get(l.projectId);
      return project ? [{ name: project.name, purpose: l.purpose, ...(l.customGroup ? { group: l.customGroup } : {}) }] : [];
    });
    const attrs = [
      attr('HREF', item.url),
      attr('ADD_DATE', seconds(item.createdAt)),
      attr('ICON', item.favicon),
      attr('TAGS', item.tags.join(',')),
      attr('DATA-LINKDECK-TYPE', item.type),
      attr('DATA-LINKDECK-COLLECTION', getPathName(data.collections, item.collectionId)),
      attr('DATA-LINKDECK-PROJECT', linked[0]?.name),
      attr('DATA-LINKDECK-STAGE', linked[0]?.purpose),
      attr('DATA-LINKDECK-PROJECTS', linked.length ? JSON.stringify(linked) : undefined),
      attr('DATA-LINKDECK-CATEGORY', item.type === 'quick_link' ? item.launcherCategory : undefined),
      attr('DATA-LINKDECK-SHORT-LABEL', item.shortLabel),
      attr('DATA-LINKDECK-PINNED', item.isPinned ? 'true' : undefined),
      attr('DATA-LINKDECK-FAVORITE', item.isFavorite ? 'true' : undefined),
      attr('DATA-LINKDECK-DESCRIPTION', item.description),
      attr('DATA-LINKDECK-NOTES', item.notes),
      attr('DATA-LINKDECK-READ-STATE', item.type === 'article' ? item.readingStatus : undefined),
      attr('DATA-LINKDECK-READ-TIME', item.type === 'article' ? String(item.estimatedReadingTime ?? '') : undefined),
      attr('DATA-LINKDECK-DESIGN', item.design?.platform),
      attr('DATA-LINKDECK-CREATOR', item.design?.creator),
      attr('DATA-LINKDECK-PREVIEW', item.design?.previewUrl),
      attr('DATA-LINKDECK-AUTHUSER', account ? String(account.googleAuthUserIndex) : undefined),
      attr('DATA-LINKDECK-ACCOUNT', account?.id)
    ];
    out.push(`${indent}<DT><A${attrs.join('')}>${escapeHtml(item.title.replace(/\s+/g, ' '))}</A>`);
  };

  const writeFolder = (name: string, indent: string, body: (indent: string) => void) => {
    out.push(`${indent}<DT><H3 ADD_DATE="${now}" LAST_MODIFIED="${now}">${escapeHtml(name)}</H3>`, `${indent}<DL><p>`);
    body(indent + '    ');
    out.push(`${indent}</DL><p>`);
  };

  const inFolder = new Map<string, LibraryItem[]>();
  const loose: LibraryItem[] = [];
  const known = new Set(library.collections.map(c => c.id));
  for (const item of [...library.items].sort((a, b) => a.sortOrder - b.sortOrder)) {
    if (item.collectionId && known.has(item.collectionId)) {
      inFolder.set(item.collectionId, [...(inFolder.get(item.collectionId) || []), item]);
    } else loose.push(item);
  }

  const writeNode = (node: CollectionTreeNode, indent: string) =>
    writeFolder(node.collection.name, indent, inner => {
      inFolder.get(node.collection.id)?.forEach(i => writeItem(i, inner));
      node.children.forEach(child => writeNode(child, inner));
    });

  buildTree(library.collections).forEach(node => writeNode(node, '    '));
  if (loose.length > 0) writeFolder('Unsorted', '    ', inner => loose.forEach(i => writeItem(i, inner)));

  return [
    '<!DOCTYPE NETSCAPE-Bookmark-file-1>',
    `<!-- LinkDeck export: ${escapeHtml(label).replace(/--/g, '- -')} -->`,
    '<META HTTP-EQUIV="Content-Type" CONTENT="text/html; charset=UTF-8">',
    `<TITLE>${escapeHtml(label)}</TITLE>`,
    '<H1>Bookmarks</H1>',
    '<DL><p>',
    ...out,
    '</DL><p>',
    ''
  ].join('\n');
}

export interface ExportPreview {
  label: string;
  quickLinks: number;
  bookmarks: number;
  articles: number;
  designReferences: number;
  /** Folder or project-group outline with item counts. */
  outline: { name: string; depth: number; count: number }[];
}

export function previewExport(scope: ExportScope, data: LibraryData): ExportPreview {
  const { label, library } = scopeLibrary(scope, data);
  const count = (type: LibraryItem['type']) => library.items.filter(i => i.type === type).length;
  const outline: ExportPreview['outline'] = [];
  if (scope.type === 'project') {
    const groups = new Map<string, number>();
    for (const l of library.projectItems) groups.set(groupLabel(l), (groups.get(groupLabel(l)) || 0) + 1);
    groups.forEach((n, name) => outline.push({ name, depth: 0, count: n }));
  } else {
    for (const { collection, depth } of flattenTree(buildTree(library.collections))) {
      const n = library.items.filter(i => i.collectionId === collection.id).length;
      outline.push({ name: collection.name, depth, count: n });
    }
    const loose = library.items.filter(i => !i.collectionId).length;
    if (loose) outline.push({ name: 'Unsorted', depth: 0, count: loose });
  }
  return {
    label,
    quickLinks: count('quick_link'),
    bookmarks: count('bookmark'),
    articles: count('article'),
    designReferences: library.items.filter(i => i.design).length,
    outline
  };
}

