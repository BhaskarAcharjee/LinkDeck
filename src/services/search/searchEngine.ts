import type { Bookmark, Project, Collection, AccountProfile, QuickSite, Article, QuickSiteCategory } from '../../core/types';
import { LAUNCHPAD_CATEGORIES } from '../../core/categories';

export interface SearchResultItem {
  bookmark: Bookmark;
  score: number; // higher is better match
  matchedFields: string[];
  project?: Project;
  collection?: Collection;
  account?: AccountProfile;
}

export type UniversalResultType = 'quick_site' | 'bookmark' | 'article' | 'project' | 'collection' | 'category';

export interface UniversalSearchResult {
  id: string;
  type: UniversalResultType;
  title: string;
  url?: string;
  cleanUrl?: string;
  domain?: string;
  score: number;
  badge: string;
  subtext?: string;
  iconName?: string;
  serviceId?: string;
  customColor?: string;
  account?: AccountProfile;
  categoryId?: QuickSiteCategory;
  item: Bookmark | QuickSite | Article | Project | Collection | { id: QuickSiteCategory; label: string };
}

const SEARCH_ALIASES: Record<string, string[]> = {
  yt: ['youtube'],
  gh: ['github'],
  fb: ['firebase'],
  gpt: ['chatgpt'],
  gcal: ['calendar'],
  gdrive: ['drive'],
  gdocs: ['docs'],
  gsheets: ['sheets'],
  wa: ['whatsapp'],
  play: ['play console', 'google play'],
  gcp: ['google cloud'],
  ga: ['analytics'],
  rc: ['revenuecat'],
  lc: ['leetcode'],
  gfg: ['geeksforgeeks']
};

function expandQueryTokens(tokens: string[]): string[] {
  return tokens.map(t => (SEARCH_ALIASES[t] ? SEARCH_ALIASES[t][0] : t));
}

export class LocalSearchEngine {
  /**
   * Universal search across Quick Sites, Bookmarks, Articles, Projects, Collections, and Categories
   * Supports power prefixes: @ai, @dev, @google, @design, @social, @article, @project, @collection
   */
  static searchUniversal(
    rawQuery: string,
    bookmarks: Bookmark[],
    quickSites: QuickSite[] = [],
    articles: Article[] = [],
    projects: Project[] = [],
    collectionsMap: Map<string, Collection> = new Map(),
    accountsMap: Map<string, AccountProfile> = new Map(),
    limit = 30
  ): UniversalSearchResult[] {
    const trimmed = rawQuery.trim().toLowerCase();

    let filterCategory: 'ai' | 'dev' | 'google' | 'design' | 'social' | 'article' | 'project' | 'collection' | null = null;
    let queryWithoutPrefix = trimmed;

    if (trimmed.startsWith('@ai')) {
      filterCategory = 'ai';
      queryWithoutPrefix = trimmed.replace(/^@ai\s*/, '');
    } else if (trimmed.startsWith('@dev')) {
      filterCategory = 'dev';
      queryWithoutPrefix = trimmed.replace(/^@dev\s*/, '');
    } else if (trimmed.startsWith('@google')) {
      filterCategory = 'google';
      queryWithoutPrefix = trimmed.replace(/^@google\s*/, '');
    } else if (trimmed.startsWith('@design')) {
      filterCategory = 'design';
      queryWithoutPrefix = trimmed.replace(/^@design\s*/, '');
    } else if (trimmed.startsWith('@article')) {
      filterCategory = 'article';
      queryWithoutPrefix = trimmed.replace(/^@article\s*/, '');
    } else if (trimmed.startsWith('@project')) {
      filterCategory = 'project';
      queryWithoutPrefix = trimmed.replace(/^@project\s*/, '');
    } else if (trimmed.startsWith('@collection')) {
      filterCategory = 'collection';
      queryWithoutPrefix = trimmed.replace(/^@collection\s*/, '');
    } else if (trimmed.startsWith('@social')) {
      filterCategory = 'social';
      queryWithoutPrefix = trimmed.replace(/^@social\s*/, '');
    }

    const rawTokens = queryWithoutPrefix.split(/\s+/).filter(Boolean);
    const tokens = expandQueryTokens(rawTokens);
    const results: UniversalSearchResult[] = [];

    // 1. Search Quick Sites
    if (!filterCategory || ['ai', 'dev', 'google', 'design', 'social'].includes(filterCategory)) {
      for (const qs of quickSites) {
        if (filterCategory === 'ai' && qs.category !== 'ai') continue;
        if (filterCategory === 'dev' && qs.category !== 'development') continue;
        if (filterCategory === 'google' && qs.category !== 'google' && qs.category !== 'media') continue;
        if (filterCategory === 'design' && qs.category !== 'design') continue;
        if (filterCategory === 'social' && qs.category !== 'social') continue;

        let score = 20;
        if (qs.isPinned) score += 10;
        score += Math.min((qs.openCount || 0) * 1.5, 15);

        if (tokens.length > 0) {
          let allMatch = true;
          const text = `${qs.title} ${qs.shortLabel || ''} ${qs.domain} ${qs.category} ${qs.serviceId || ''}`.toLowerCase();
          for (let i = 0; i < tokens.length; i++) {
            const tok = tokens[i];
            const rawTok = rawTokens[i];
            if (text.includes(tok) || text.includes(rawTok)) {
              score += 15;
              if (qs.title.toLowerCase().startsWith(tok) || qs.title.toLowerCase().startsWith(rawTok)) score += 10;
            } else {
              allMatch = false;
              break;
            }
          }
          if (!allMatch) continue;
        }

        results.push({
          id: qs.id,
          type: 'quick_site',
          title: qs.title,
          url: qs.url,
          cleanUrl: qs.cleanUrl,
          domain: qs.domain,
          score,
          badge: `Quick Link · ${qs.category.toUpperCase()}`,
          subtext: qs.domain,
          serviceId: qs.serviceId,
          customColor: qs.customColor,
          account: qs.accountProfileId ? accountsMap.get(qs.accountProfileId) : undefined,
          item: qs
        });
      }
    }

    // 2. Search Articles
    if (!filterCategory || filterCategory === 'article' || filterCategory === 'dev') {
      for (const art of articles) {
        let score = 10;
        if (art.isFavorite) score += 5;
        if (art.readingStatus === 'unread') score += 5;

        if (tokens.length > 0) {
          let allMatch = true;
          const text = `${art.title} ${art.domain} ${art.excerpt || ''} ${(art.tags || []).join(' ')}`.toLowerCase();
          for (const tok of tokens) {
            if (text.includes(tok)) {
              score += 12;
              if (art.title.toLowerCase().startsWith(tok)) score += 8;
            } else {
              allMatch = false;
              break;
            }
          }
          if (!allMatch) continue;
        }

        results.push({
          id: art.id,
          type: 'article',
          title: art.title,
          url: art.url,
          cleanUrl: art.cleanUrl,
          domain: art.domain,
          score,
          badge: `Article · ${art.estimatedReadingTime || 4} min`,
          subtext: `${art.source || art.domain} • ${art.readingStatus}`,
          item: art
        });
      }
    }

    // 3. Search Projects
    if (!filterCategory || filterCategory === 'project' || filterCategory === 'dev') {
      for (const proj of projects) {
        let score = 15;
        if (tokens.length > 0) {
          let allMatch = true;
          const text = `${proj.name} ${proj.slug} ${proj.description || ''} ${(proj.tags || []).join(' ')}`.toLowerCase();
          for (const tok of tokens) {
            if (text.includes(tok)) {
              score += 14;
              if (proj.name.toLowerCase().startsWith(tok)) score += 10;
            } else {
              allMatch = false;
              break;
            }
          }
          if (!allMatch) continue;
        }

        results.push({
          id: proj.id,
          type: 'project',
          title: proj.name,
          score,
          badge: 'Project Workspace',
          subtext: proj.description || proj.tags.join(', ') || 'Developer workspace',
          customColor: proj.color,
          item: proj
        });
      }
    }

    // 4. Search Collections (when query present or @collection)
    if (filterCategory === 'collection' || (!filterCategory && tokens.length > 0)) {
      for (const col of collectionsMap.values()) {
        let score = 12;
        if (tokens.length > 0) {
          const text = `${col.name} ${col.slug} ${col.description || ''}`.toLowerCase();
          const allMatch = tokens.every(tok => text.includes(tok));
          if (!allMatch) continue;
          if (col.name.toLowerCase().startsWith(tokens[0])) score += 8;
        }

        results.push({
          id: col.id,
          type: 'collection',
          title: col.name,
          score,
          badge: 'Collection',
          subtext: col.description || 'Bookmark collection',
          customColor: col.color,
          item: col
        });
      }
    }

    // 5. Search Launchpad Categories (when query present)
    if (!filterCategory && tokens.length > 0) {
      for (const cat of LAUNCHPAD_CATEGORIES) {
        const text = `${cat.label} ${cat.shortLabel} ${cat.description}`.toLowerCase();
        if (tokens.every(tok => text.includes(tok))) {
          results.push({
            id: `cat_${cat.id}`,
            type: 'category',
            title: cat.label,
            score: 14,
            badge: 'Category',
            subtext: cat.description,
            customColor: cat.accentColor,
            categoryId: cat.id,
            item: { id: cat.id, label: cat.label }
          });
        }
      }
    }

    // 6. Search Bookmarks
    if (!filterCategory || filterCategory === 'dev') {
      const legacyResults = LocalSearchEngine.search(
        tokens.join(' '),
        bookmarks,
        new Map(projects.map(p => [p.id, p])),
        collectionsMap,
        accountsMap,
        limit
      );

      for (const res of legacyResults) {
        results.push({
          id: res.bookmark.id,
          type: 'bookmark',
          title: res.bookmark.title,
          url: res.bookmark.url,
          cleanUrl: res.bookmark.cleanUrl,
          domain: res.bookmark.domain,
          score: res.score,
          badge: res.project ? `Bookmark · ${res.project.name}` : 'Bookmark',
          subtext: res.bookmark.domain,
          account: res.account,
          item: res.bookmark
        });
      }
    }

    results.sort((a, b) => b.score - a.score);
    return results.slice(0, limit);
  }

  /**
   * Fast multi-token fuzzy search across bookmarks, projects, collections, and accounts
   */
  static search(
    query: string,
    bookmarks: Bookmark[],
    projectsMap: Map<string, Project>,
    collectionsMap: Map<string, Collection>,
    accountsMap: Map<string, AccountProfile>,
    limit = 30
  ): SearchResultItem[] {
    const rawQuery = query.trim().toLowerCase();
    if (!rawQuery) {
      return bookmarks.slice(0, limit).map(b => ({
        bookmark: b,
        score: b.openCount * 0.1 + (b.isFavorite ? 5 : 0),
        matchedFields: [],
        project: b.projectId ? projectsMap.get(b.projectId) : undefined,
        collection: b.collectionId ? collectionsMap.get(b.collectionId) : undefined,
        account: b.accountProfileId ? accountsMap.get(b.accountProfileId) : undefined
      }));
    }

    const tokens = rawQuery.split(/\s+/).filter(Boolean);
    const results: SearchResultItem[] = [];

    for (const b of bookmarks) {
      if (b.isArchived) continue;

      const project = b.projectId ? projectsMap.get(b.projectId) : undefined;
      const collection = b.collectionId ? collectionsMap.get(b.collectionId) : undefined;
      const account = b.accountProfileId ? accountsMap.get(b.accountProfileId) : undefined;

      const titleLower = b.title.toLowerCase();
      const domainLower = b.domain.toLowerCase();
      const urlLower = b.url.toLowerCase();
      const notesLower = (b.notes || '').toLowerCase();
      const descLower = (b.description || '').toLowerCase();
      const tagsLower = b.tags.map(t => t.toLowerCase());
      const projNameLower = project?.name.toLowerCase() || '';
      const projSlugLower = project?.slug?.toLowerCase() || '';
      const colNameLower = collection?.name.toLowerCase() || '';
      const accNameLower = account?.name.toLowerCase() || '';

      let score = 0;
      const matchedFields: string[] = [];
      let allTokensMatched = true;

      for (const token of tokens) {
        let tokenMatched = false;

        if (titleLower.includes(token)) {
          tokenMatched = true;
          score += 15;
          if (titleLower.startsWith(token)) score += 10;
          if (!matchedFields.includes('title')) matchedFields.push('title');
        }

        if (projNameLower.includes(token) || projSlugLower.includes(token)) {
          tokenMatched = true;
          score += 14;
          if (!matchedFields.includes('project')) matchedFields.push('project');
        }

        if (tagsLower.some(t => t.includes(token))) {
          tokenMatched = true;
          score += 12;
          if (!matchedFields.includes('tags')) matchedFields.push('tags');
        }

        if (domainLower.includes(token)) {
          tokenMatched = true;
          score += 10;
          if (!matchedFields.includes('domain')) matchedFields.push('domain');
        }

        if (colNameLower.includes(token)) {
          tokenMatched = true;
          score += 8;
          if (!matchedFields.includes('collection')) matchedFields.push('collection');
        }

        if (accNameLower.includes(token)) {
          tokenMatched = true;
          score += 8;
          if (!matchedFields.includes('account')) matchedFields.push('account');
        }

        if (urlLower.includes(token)) {
          tokenMatched = true;
          score += 6;
          if (!matchedFields.includes('url')) matchedFields.push('url');
        }

        if (notesLower.includes(token) || descLower.includes(token)) {
          tokenMatched = true;
          score += 4;
          if (!matchedFields.includes('notes')) matchedFields.push('notes');
        }

        if (!tokenMatched) {
          allTokensMatched = false;
          break;
        }
      }

      if (allTokensMatched && score > 0) {
        if (b.isFavorite) score += 3;
        if (b.isPinned) score += 2;
        score += Math.min(b.openCount * 0.5, 10);

        results.push({
          bookmark: b,
          score,
          matchedFields,
          project,
          collection,
          account
        });
      }
    }

    results.sort((a, b) => b.score - a.score);
    return results.slice(0, limit);
  }
}
