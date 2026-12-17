import { db } from '../../core/db/database';
import type { Article, Bookmark, DuplicateCheckResult, QuickSite } from '../../core/types';
import { UrlNormalizer } from './urlNormalizer';

export interface CrossEntityDuplicateMatch {
  isDuplicate: boolean;
  entityType?: 'bookmark' | 'quick_site' | 'article';
  matchType?: 'exact_url' | 'canonical_url';
  existingBookmark?: Bookmark;
  existingQuickSite?: QuickSite;
  existingArticle?: Article;
}

export class DuplicateDetector {
  /**
   * Checks if an incoming URL matches an existing bookmark in the database
   * using exact and canonical URL matching (never title-only matching).
   */
  static async check(incomingUrl: string, _title?: string, excludeBookmarkId?: string): Promise<DuplicateCheckResult> {
    if (!incomingUrl) {
      return { isDuplicate: false };
    }

    const canonicalIncoming = UrlNormalizer.canonicalKey(incomingUrl);
    const cleanIncoming = UrlNormalizer.clean(incomingUrl);

    const allBookmarks = await db.bookmarks.toArray();
    const filtered = excludeBookmarkId ? allBookmarks.filter(b => b.id !== excludeBookmarkId) : allBookmarks;

    // 1. Exact URL Match
    const exactMatch = filtered.find(b => b.url.trim().toLowerCase() === incomingUrl.trim().toLowerCase());
    if (exactMatch) {
      return {
        isDuplicate: true,
        matchType: 'exact_url',
        existingBookmark: exactMatch,
        similarityScore: 1.0
      };
    }

    // 2. Canonical / Normalized URL Match
    const normMatch = filtered.find(
      b =>
        b.cleanUrl === cleanIncoming ||
        UrlNormalizer.canonicalKey(b.url) === canonicalIncoming
    );
    if (normMatch) {
      return {
        isDuplicate: true,
        matchType: 'normalized_url',
        existingBookmark: normMatch,
        similarityScore: 0.98
      };
    }

    return { isDuplicate: false };
  }

  /**
   * Cross-entity canonical duplicate detection across Bookmarks, Quick Links, and Articles.
   */
  static async checkAcrossAll(incomingUrl: string, excludeId?: string): Promise<CrossEntityDuplicateMatch> {
    if (!incomingUrl) return { isDuplicate: false };
    const canonical = UrlNormalizer.canonicalKey(incomingUrl);
    const lowerRaw = incomingUrl.trim().toLowerCase();

    const [bookmarks, quickSites, articles] = await Promise.all([
      db.bookmarks.toArray(),
      db.quickSites.toArray(),
      db.articles.toArray()
    ]);

    for (const qs of quickSites) {
      if (qs.id === excludeId) continue;
      if (qs.url.trim().toLowerCase() === lowerRaw || UrlNormalizer.canonicalKey(qs.url) === canonical) {
        return {
          isDuplicate: true,
          entityType: 'quick_site',
          matchType: qs.url.trim().toLowerCase() === lowerRaw ? 'exact_url' : 'canonical_url',
          existingQuickSite: qs
        };
      }
    }

    for (const bm of bookmarks) {
      if (bm.id === excludeId) continue;
      if (bm.url.trim().toLowerCase() === lowerRaw || UrlNormalizer.canonicalKey(bm.url) === canonical) {
        return {
          isDuplicate: true,
          entityType: 'bookmark',
          matchType: bm.url.trim().toLowerCase() === lowerRaw ? 'exact_url' : 'canonical_url',
          existingBookmark: bm
        };
      }
    }

    for (const art of articles) {
      if (art.id === excludeId) continue;
      if (art.url.trim().toLowerCase() === lowerRaw || UrlNormalizer.canonicalKey(art.url) === canonical) {
        return {
          isDuplicate: true,
          entityType: 'article',
          matchType: art.url.trim().toLowerCase() === lowerRaw ? 'exact_url' : 'canonical_url',
          existingArticle: art
        };
      }
    }

    return { isDuplicate: false };
  }
}
