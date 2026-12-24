import type { ItemType, LibraryItem, QuickSiteCategory } from '../../core/types';
import { detectService } from '../routing/serviceRegistry';
import { UrlNormalizer } from '../routing/urlNormalizer';

export function newId(prefix: string): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 9)}_${Date.now().toString(36)}`;
}

export function slugify(name: string): string {
  return name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'untitled';
}

export function estimateReadingTime(title: string, text?: string): number {
  const words = `${title} ${text || ''}`.trim().split(/\s+/).filter(Boolean).length;
  // Too little text to count: assume a typical online article.
  if (words < 100) return 4;
  return Math.max(1, Math.round(words / 200));
}

export function detectLauncherCategory(url: string): QuickSiteCategory {
  const service = detectService(url);
  switch (service?.category) {
    case 'ai':
      return 'ai';
    case 'developer':
    case 'cloud':
    case 'analytics':
    case 'monetization':
      return 'development';
    case 'social':
      return 'social';
    case 'design':
      return 'design';
    case 'media':
      return 'google';
    case 'shopping':
    case 'finance':
      return 'shopping';
  }
  return service?.domains.some(d => d.includes('google')) ? 'google' : 'utilities';
}

/** The url-derived fields. Recompute them together whenever the address changes. */
export function urlFields(url: string): Pick<LibraryItem, 'url' | 'cleanUrl' | 'urlKey' | 'domain'> {
  return {
    url,
    cleanUrl: UrlNormalizer.clean(url),
    urlKey: UrlNormalizer.canonicalKey(url),
    domain: UrlNormalizer.getDomain(url)
  };
}

/** Fields an item gains when it becomes `type`. Nothing already set is replaced. */
export function typeDefaults(item: LibraryItem, type: ItemType): Partial<LibraryItem> {
  if (type === 'article') {
    return {
      readingStatus: item.readingStatus ?? 'unread',
      estimatedReadingTime:
        item.estimatedReadingTime ??
        estimateReadingTime(item.title, `${item.notes || ''} ${item.description || ''}`),
      source: item.source ?? item.domain
    };
  }
  if (type === 'quick_link') {
    return {
      serviceId: item.serviceId ?? detectService(item.url)?.id,
      launcherCategory: item.launcherCategory ?? detectLauncherCategory(item.url)
    };
  }
  return {};
}

/** Changing type keeps the id and every other field, so all relationships survive. */
export function convertItem(item: LibraryItem, type: ItemType): LibraryItem {
  if (item.type === type) return item;
  return { ...item, ...typeDefaults(item, type), type, updatedAt: Date.now() };
}

export type NewItemInput = Pick<LibraryItem, 'url' | 'title' | 'type'> & Partial<LibraryItem>;

export function buildItem(input: NewItemInput): LibraryItem {
  const now = Date.now();
  const prefix = input.type === 'quick_link' ? 'qs' : input.type === 'article' ? 'art' : 'bm';
  const item: LibraryItem = {
    tags: [],
    isPinned: false,
    isFavorite: false,
    isArchived: false,
    isHidden: false,
    openCount: 0,
    sortOrder: now,
    createdAt: now,
    ...input,
    id: input.id ?? newId(prefix),
    ...urlFields(input.url),
    updatedAt: now
  };
  return { ...item, ...typeDefaults(item, item.type) };
}
