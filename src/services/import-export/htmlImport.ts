import type {
  AccountProfile,
  Collection,
  DesignPlatform,
  ItemType,
  LibraryData,
  LibraryItem,
  Project,
  ProjectItem
} from '../../core/types';
import { detectDesign } from '../design/platforms';
import { buildItem, newId, slugify } from '../library/itemFactory';
import { normalizeProjectPurpose } from '../library/projectPurpose';
import type { ParsedBookmarkItem } from './netscapeParser';

/** Browser root folders. They say where Chrome kept a link, not what it is about. */
const ROOT_FOLDERS = new Set(['bookmarks bar', 'bookmarks toolbar', 'other bookmarks', 'mobile bookmarks', 'imported', 'unsorted']);
/** Folders older LinkDeck exports used for things that are not collections. */
const EXPORT_FOLDERS = new Set(['quick links', 'articles & read later']);

/** The collection path for a parsed bookmark. Empty means Unsorted. */
export function resolveCollectionPath(item: ParsedBookmarkItem): string[] {
  const isFolder = (name: string) => {
    const lower = name.trim().toLowerCase();
    return !!lower && !ROOT_FOLDERS.has(lower) && !lower.startsWith('project · ');
  };
  if (item.collectionName?.includes(' / ')) {
    return item.collectionName.split(' / ').map(s => s.trim()).filter(isFolder);
  }
  const folders = item.folderPath.filter(isFolder);
  return folders.length === 1 && EXPORT_FOLDERS.has(folders[0].toLowerCase()) ? [] : folders;
}

const PLATFORMS: DesignPlatform[] = ['dribbble', 'behance', 'figma', 'other'];

/** Turns parsed bookmarks into a library, ready to merge. Repeats of one URL become one item. */
export function buildLibraryFromHtml(
  parsed: (ParsedBookmarkItem & { selectedType?: ItemType })[],
  accounts: AccountProfile[] = []
): LibraryData {
  const collections = new Map<string, Collection>();
  const projects = new Map<string, Project>();
  const items = new Map<string, LibraryItem>();
  const links = new Map<string, ProjectItem>();
  const now = Date.now();

  const collectionFor = (path: string[]): string | undefined => {
    let parentId: string | undefined;
    for (const name of path) {
      const key = `${parentId || ''}::${name.toLowerCase()}`;
      let c = collections.get(key);
      if (!c) {
        c = { id: newId('col'), name, slug: slugify(name), parentId, sortOrder: 1000 + collections.size, createdAt: now };
        collections.set(key, c);
      }
      parentId = c.id;
    }
    return parentId;
  };
  const projectFor = (rawName: string): Project => {
    const name = rawName.replace(/^Project\s*·\s*/i, '').trim();
    const key = name.toLowerCase();
    let p = projects.get(key);
    if (!p) {
      p = {
        id: newId('proj'), name, slug: slugify(name), color: '#0F8B8D', tags: [],
        sortOrder: 1000 + projects.size, createdAt: now, updatedAt: now
      };
      projects.set(key, p);
    }
    return p;
  };

  parsed.forEach((p, index) => {
    const type = p.selectedType ?? p.suggestedType;
    const detected = detectDesign(p.url);
    const platform = PLATFORMS.find(x => x === p.designPlatform) ?? (detected?.isReference ? detected.platform : undefined);
    const account =
      accounts.find(a => a.id === p.linkDeckAccount) ??
      (p.googleAuthUser === undefined ? undefined : accounts.find(a => a.googleAuthUserIndex === p.googleAuthUser));
    const built = buildItem({
      url: p.url,
      title: p.title,
      type,
      favicon: p.icon,
      shortLabel: p.shortLabel,
      description: p.description,
      notes: p.notes,
      collectionId: collectionFor(resolveCollectionPath(p)),
      tags: p.tags ?? [],
      isPinned: !!p.isPinned,
      isFavorite: !!p.isFavorite,
      accountProfileId: account?.id,
      createdAt: p.addDate || now,
      sortOrder: index + 1,
      ...(type === 'quick_link' ? { serviceId: p.serviceId, launcherCategory: p.category } : {}),
      ...(type === 'article' ? { readingStatus: p.readingStatus, estimatedReadingTime: p.estimatedReadingTime } : {}),
      ...(platform && type === 'bookmark'
        ? { design: { platform, creator: p.designCreator, previewUrl: p.previewUrl } }
        : {})
    });
    const item = items.get(built.urlKey) ?? built;
    items.set(built.urlKey, item);

    const named = p.projects ?? (p.projectName ? [{ name: p.projectName, purpose: p.projectStage, group: undefined }] : []);
    for (const entry of named) {
      if (!entry.name.trim()) continue;
      const project = projectFor(entry.name);
      const key = `${project.id}::${item.id}`;
      if (links.has(key)) continue;
      links.set(key, {
        id: newId('pi'),
        projectId: project.id,
        itemId: item.id,
        purpose: normalizeProjectPurpose(entry.purpose),
        customGroup: entry.group,
        isPinned: false,
        sortOrder: links.size + 1,
        createdAt: now
      });
    }
  });

  return {
    items: [...items.values()],
    collections: [...collections.values()],
    projects: [...projects.values()],
    projectItems: [...links.values()],
    accountProfiles: [],
    previews: []
  };
}
