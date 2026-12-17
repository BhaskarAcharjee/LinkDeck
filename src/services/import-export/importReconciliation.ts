import { db } from '../../core/db/database';
import type {
  Article,
  Bookmark,
  Collection,
  Project,
  ProjectPurpose,
  ProjectResourceLink,
  QuickSite
} from '../../core/types';
import { CollectionRepository } from '../../core/repositories/CollectionRepository';
import { ProjectRepository } from '../../core/repositories/ProjectRepository';
import { ProjectResourceRepository, normalizeProjectPurpose } from '../../core/repositories/ProjectResourceRepository';
import { ArticleRepository } from '../../core/repositories/ArticleRepository';
import { UrlNormalizer } from '../routing/urlNormalizer';
import type { ParsedBookmarkItem } from './netscapeParser';

export type DuplicateReconcileMode = 'skip' | 'update' | 'keep';

export interface ImportReconcileOptions {
  duplicateMode: DuplicateReconcileMode;
  overwriteUserEdits?: boolean;
  includeQuickSites?: boolean;
  includeBookmarks?: boolean;
  includeArticles?: boolean;
  includeProjects?: boolean;
  includeCollections?: boolean;
}

export interface ImportReconcileSummary {
  newEntries: number;
  updatedEntries: number;
  skippedDuplicates: number;
  errors: number;
  errorMessages: string[];
  createdCollections: number;
  createdProjects: number;
}

const ROOT_CHROME_FOLDERS = new Set(['bookmarks bar', 'other bookmarks', 'mobile bookmarks', 'imported', 'unsorted']);

/**
 * Normalizes a parsed item's folder path into clean collection hierarchy segments.
 */
export function resolveCollectionPathSegments(item: ParsedBookmarkItem): string[] {
  if (item.collectionName && item.collectionName.includes(' / ')) {
    return item.collectionName
      .split(' / ')
      .map(s => s.trim())
      .filter(s => s && !ROOT_CHROME_FOLDERS.has(s.toLowerCase()));
  }

  const cleanedFolders = (item.folderPath || []).filter(
    f => f && !ROOT_CHROME_FOLDERS.has(f.toLowerCase()) && !f.toLowerCase().startsWith('project · ')
  );

  if (cleanedFolders.length > 0) {
    return cleanedFolders;
  }

  if (
    item.collectionName &&
    !ROOT_CHROME_FOLDERS.has(item.collectionName.toLowerCase()) &&
    !item.collectionName.toLowerCase().startsWith('project · ')
  ) {
    return [item.collectionName];
  }

  return [];
}

/**
 * Pure reconciliation planner for testing & deterministic previews without requiring IndexedDB.
 */
export function reconcileBookmarkBatchPure(
  incomingItems: ParsedBookmarkItem[],
  existingBookmarks: Bookmark[],
  existingQuickSites: QuickSite[],
  existingArticles: Article[],
  options: ImportReconcileOptions
): {
  toInsertBookmarks: ParsedBookmarkItem[];
  toUpdateBookmarks: { existing: Bookmark; patch: Partial<Bookmark> }[];
  toInsertQuickSites: ParsedBookmarkItem[];
  toUpdateQuickSites: { existing: QuickSite; patch: Partial<QuickSite> }[];
  toInsertArticles: ParsedBookmarkItem[];
  toUpdateArticles: { existing: Article; patch: Partial<Article> }[];
  skippedDuplicates: number;
} {
  const bmByCanonical = new Map<string, Bookmark>();
  for (const bm of existingBookmarks) {
    const key = UrlNormalizer.canonicalKey(bm.url);
    if (!bmByCanonical.has(key)) bmByCanonical.set(key, bm);
  }

  const qsByCanonical = new Map<string, QuickSite>();
  for (const qs of existingQuickSites) {
    const key = UrlNormalizer.canonicalKey(qs.url);
    if (!qsByCanonical.has(key)) qsByCanonical.set(key, qs);
  }

  const artByCanonical = new Map<string, Article>();
  for (const art of existingArticles) {
    const key = UrlNormalizer.canonicalKey(art.url);
    if (!artByCanonical.has(key)) artByCanonical.set(key, art);
  }

  const toInsertBookmarks: ParsedBookmarkItem[] = [];
  const toUpdateBookmarks: { existing: Bookmark; patch: Partial<Bookmark> }[] = [];
  const toInsertQuickSites: ParsedBookmarkItem[] = [];
  const toUpdateQuickSites: { existing: QuickSite; patch: Partial<QuickSite> }[] = [];
  const toInsertArticles: ParsedBookmarkItem[] = [];
  const toUpdateArticles: { existing: Article; patch: Partial<Article> }[] = [];
  let skippedDuplicates = 0;

  const seenInBatch = new Set<string>();

  for (const item of incomingItems) {
    const key = UrlNormalizer.canonicalKey(item.url);
    if (!key) continue;

    // Deduplicate within the same import batch unless intentionally keeping duplicates
    if (options.duplicateMode !== 'keep' && seenInBatch.has(key)) {
      skippedDuplicates++;
      continue;
    }
    seenInBatch.add(key);

    const existingBm = bmByCanonical.get(key);
    const existingQs = qsByCanonical.get(key);
    const existingArt = artByCanonical.get(key);
    const existsAnywhere = existingBm || existingQs || existingArt;

    if (existsAnywhere && options.duplicateMode === 'skip') {
      skippedDuplicates++;
      continue;
    }

    if (existsAnywhere && options.duplicateMode === 'update') {
      if (existingBm) {
        const patch: Partial<Bookmark> = {};
        if (!existingBm.favicon && item.icon) patch.favicon = item.icon;
        if (options.overwriteUserEdits && item.title) patch.title = item.title;
        if (Object.keys(patch).length > 0) {
          toUpdateBookmarks.push({ existing: existingBm, patch });
        } else {
          skippedDuplicates++;
        }
      } else if (existingQs) {
        const patch: Partial<QuickSite> = {};
        if (!existingQs.icon && item.icon) patch.icon = item.icon;
        if (!existingQs.serviceId && item.serviceId) patch.serviceId = item.serviceId;
        if (options.overwriteUserEdits && item.title) patch.title = item.title;
        if (Object.keys(patch).length > 0) {
          toUpdateQuickSites.push({ existing: existingQs, patch });
        } else {
          skippedDuplicates++;
        }
      } else if (existingArt) {
        const patch: Partial<Article> = {};
        if (!existingArt.favicon && item.icon) patch.favicon = item.icon;
        if (options.overwriteUserEdits && item.title) patch.title = item.title;
        if (Object.keys(patch).length > 0) {
          toUpdateArticles.push({ existing: existingArt, patch });
        } else {
          skippedDuplicates++;
        }
      }
      continue;
    }

    // New entry (or intentional keep duplicate)
    if (item.suggestedType === 'quick_site') {
      if (options.includeQuickSites !== false) toInsertQuickSites.push(item);
    } else if (item.suggestedType === 'article') {
      if (options.includeArticles !== false) toInsertArticles.push(item);
    } else {
      if (options.includeBookmarks !== false) toInsertBookmarks.push(item);
    }
  }

  return {
    toInsertBookmarks,
    toUpdateBookmarks,
    toInsertQuickSites,
    toUpdateQuickSites,
    toInsertArticles,
    toUpdateArticles,
    skippedDuplicates
  };
}

export class ImportReconciliationService {
  /**
   * Executes an idempotent import into Dexie IndexedDB with hierarchical collection
   * and multi-project resource reconciliation.
   */
  static async importParsedItems(
    items: (ParsedBookmarkItem & { selectedType?: 'quick_site' | 'bookmark' | 'article' | 'skip' })[],
    options: ImportReconcileOptions
  ): Promise<ImportReconcileSummary> {
    const summary: ImportReconcileSummary = {
      newEntries: 0,
      updatedEntries: 0,
      skippedDuplicates: 0,
      errors: 0,
      errorMessages: [],
      createdCollections: 0,
      createdProjects: 0
    };

    const [existingBookmarks, existingQuickSites, existingArticles, existingCollections, existingProjects] =
      await Promise.all([
        db.bookmarks.toArray(),
        db.quickSites.toArray(),
        db.articles.toArray(),
        CollectionRepository.getAll(),
        ProjectRepository.getAll()
      ]);

    const normalizedItems: ParsedBookmarkItem[] = items
      .filter(i => i.selectedType !== 'skip')
      .map(i => ({
        ...i,
        suggestedType: (i.selectedType && i.selectedType !== 'skip' ? i.selectedType : i.suggestedType) as 'quick_site' | 'bookmark' | 'article'
      }));

    const plan = reconcileBookmarkBatchPure(
      normalizedItems,
      existingBookmarks,
      existingQuickSites,
      existingArticles,
      options
    );
    summary.skippedDuplicates = plan.skippedDuplicates;

    const initialColCount = existingCollections.length;
    const projectMap = new Map<string, Project>(
      existingProjects.map(p => [p.name.toLowerCase(), p])
    );

    const resolveProject = async (projectName?: string): Promise<Project | undefined> => {
      if (!projectName || options.includeProjects === false) return undefined;
      const cleanName = projectName.replace(/^Project\s*·\s*/i, '').trim();
      if (!cleanName) return undefined;
      const key = cleanName.toLowerCase();
      if (projectMap.has(key)) return projectMap.get(key);

      const created = await ProjectRepository.create({
        name: cleanName,
        slug: cleanName.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
        color: '#06B6D4',
        tags: [cleanName.toLowerCase()],
        sortOrder: projectMap.size + 1
      });
      projectMap.set(key, created);
      summary.createdProjects++;
      return created;
    };

    const resolveCollection = async (item: ParsedBookmarkItem): Promise<string | undefined> => {
      if (options.includeCollections === false) return undefined;
      const segments = resolveCollectionPathSegments(item);
      if (segments.length === 0) return undefined;
      const col = await CollectionRepository.findOrCreatePath(segments);
      return col?.id;
    };

    const now = Date.now();

    // 1. Insert new Bookmarks & Project Links
    for (let i = 0; i < plan.toInsertBookmarks.length; i++) {
      const item = plan.toInsertBookmarks[i];
      try {
        const colId = await resolveCollection(item);
        const proj = await resolveProject(item.projectName);
        const bmId = 'bm_imp_' + Math.random().toString(36).substring(2, 9) + '_' + (now + i);
        const clean = UrlNormalizer.clean(item.url);
        const domain = item.domain || UrlNormalizer.getDomain(item.url);
        const purpose: ProjectPurpose | undefined = item.projectStage
          ? normalizeProjectPurpose(item.projectStage)
          : undefined;

        const bm: Bookmark = {
          id: bmId,
          title: item.title,
          url: item.url,
          cleanUrl: clean,
          domain,
          favicon: item.icon,
          collectionId: colId,
          projectId: proj?.id,
          projectStage: purpose,
          accountProfileId:
            item.linkDeckAccount ||
            (item.googleAuthUser !== undefined
              ? item.googleAuthUser === 1
                ? 'acc_dev'
                : item.googleAuthUser === 2
                ? 'acc_work'
                : 'acc_personal'
              : undefined),
          tags: item.folderPath.map(f => f.toLowerCase().replace(/\s+/g, '-')).filter(Boolean),
          isFavorite: false,
          isPinned: !!item.isPinned,
          isArchived: false,
          openCount: 0,
          createdAt: item.addDate || now,
          updatedAt: now,
          sortOrder: existingBookmarks.length + i + 1,
          linkHealth: 'healthy'
        };

        await db.bookmarks.add(bm);

        if (proj) {
          await ProjectResourceRepository.linkBookmark({
            bookmarkId: bm.id,
            projectId: proj.id,
            purpose: purpose || 'other'
          });
        }
        summary.newEntries++;
      } catch (err) {
        summary.errors++;
        summary.errorMessages.push(`Failed "${item.title}": ${(err as Error).message}`);
      }
    }

    // 2. Update existing Bookmarks (non-destructive metadata enrichment)
    for (const { existing, patch } of plan.toUpdateBookmarks) {
      try {
        await db.bookmarks.update(existing.id, { ...patch, updatedAt: now });
        summary.updatedEntries++;
      } catch (err) {
        summary.errors++;
        summary.errorMessages.push(`Update failed "${existing.title}": ${(err as Error).message}`);
      }
    }

    // 3. Insert new Quick Sites
    for (let i = 0; i < plan.toInsertQuickSites.length; i++) {
      const item = plan.toInsertQuickSites[i];
      try {
        const clean = UrlNormalizer.clean(item.url);
        const domain = item.domain || UrlNormalizer.getDomain(item.url);
        await db.quickSites.add({
          id: 'qs_imp_' + Math.random().toString(36).substring(2, 9) + '_' + (now + i),
          serviceId: item.serviceId,
          title: item.title,
          shortLabel: item.shortLabel,
          url: item.url,
          cleanUrl: clean,
          domain,
          icon: item.icon,
          category: item.category || 'utilities',
          accountProfileId:
            item.linkDeckAccount ||
            (item.googleAuthUser !== undefined
              ? item.googleAuthUser === 1
                ? 'acc_dev'
                : item.googleAuthUser === 2
                ? 'acc_work'
                : 'acc_personal'
              : undefined),
          isPinned: !!item.isPinned,
          isHidden: false,
          openCount: 0,
          sortOrder: existingQuickSites.length + i + 1,
          createdAt: item.addDate || now,
          updatedAt: now
        });
        summary.newEntries++;
      } catch (err) {
        summary.errors++;
        summary.errorMessages.push(`Failed Quick Link "${item.title}": ${(err as Error).message}`);
      }
    }

    for (const { existing, patch } of plan.toUpdateQuickSites) {
      await db.quickSites.update(existing.id, { ...patch, updatedAt: now });
      summary.updatedEntries++;
    }

    // 4. Insert new Articles
    for (let i = 0; i < plan.toInsertArticles.length; i++) {
      const item = plan.toInsertArticles[i];
      try {
        const colId = await resolveCollection(item);
        const clean = UrlNormalizer.clean(item.url);
        const domain = item.domain || UrlNormalizer.getDomain(item.url);
        await db.articles.add({
          id: 'art_imp_' + Math.random().toString(36).substring(2, 9) + '_' + (now + i),
          title: item.title,
          url: item.url,
          cleanUrl: clean,
          domain,
          source: domain,
          favicon: item.icon,
          collectionId: colId,
          tags: item.folderPath.map(f => f.toLowerCase().replace(/\s+/g, '-')).filter(Boolean),
          readingStatus: item.readingStatus || 'unread',
          isFavorite: false,
          estimatedReadingTime: item.estimatedReadingTime || ArticleRepository.estimateReadingTime(item.title),
          savedAt: item.addDate || now,
          updatedAt: now
        });
        summary.newEntries++;
      } catch (err) {
        summary.errors++;
        summary.errorMessages.push(`Failed Article "${item.title}": ${(err as Error).message}`);
      }
    }

    for (const { existing, patch } of plan.toUpdateArticles) {
      await db.articles.update(existing.id, { ...patch, updatedAt: now });
      summary.updatedEntries++;
    }

    const finalCols = await db.collections.count();
    summary.createdCollections = Math.max(0, finalCols - initialColCount);

    return summary;
  }

  /**
   * Reconciles a JSON backup merge idempotently using canonical URLs so importing
   * the same JSON backup twice never duplicates bookmarks, quickSites, or articles.
   */
  static async reconcileJsonBackup(
    data: {
      bookmarks?: Bookmark[];
      quickSites?: QuickSite[];
      articles?: Article[];
      projects?: Project[];
      collections?: Collection[];
      projectResources?: ProjectResourceLink[];
    },
    duplicateMode: DuplicateReconcileMode = 'skip',
    overwriteUserEdits = false
  ): Promise<ImportReconcileSummary> {
    const summary: ImportReconcileSummary = {
      newEntries: 0,
      updatedEntries: 0,
      skippedDuplicates: 0,
      errors: 0,
      errorMessages: [],
      createdCollections: 0,
      createdProjects: 0
    };

    const [exBms, exQs, exArts, exCols, exProjs, exPrLinks] = await Promise.all([
      db.bookmarks.toArray(),
      db.quickSites.toArray(),
      db.articles.toArray(),
      db.collections.toArray(),
      db.projects.toArray(),
      db.projectResources.toArray()
    ]);

    const colIdMap = new Map<string, string>();
    const existingColByKey = new Map(
      exCols.map(c => [`${c.parentId || 'root'}::${c.name.toLowerCase()}`, c])
    );

    if (data.collections?.length) {
      for (const col of data.collections) {
        const byId = exCols.find(c => c.id === col.id);
        const mappedParent = col.parentId ? colIdMap.get(col.parentId) || col.parentId : undefined;
        const key = `${mappedParent || 'root'}::${col.name.toLowerCase()}`;
        const existing = byId || existingColByKey.get(key);
        if (existing) {
          colIdMap.set(col.id, existing.id);
        } else {
          await db.collections.put({ ...col, parentId: mappedParent });
          colIdMap.set(col.id, col.id);
          existingColByKey.set(key, col);
          summary.createdCollections++;
        }
      }
    }

    const projIdMap = new Map<string, string>();
    if (data.projects?.length) {
      for (const proj of data.projects) {
        const existing = exProjs.find(
          p => p.id === proj.id || p.slug.toLowerCase() === proj.slug.toLowerCase()
        );
        if (existing) {
          projIdMap.set(proj.id, existing.id);
        } else {
          await db.projects.put(proj);
          projIdMap.set(proj.id, proj.id);
          summary.createdProjects++;
        }
      }
    }

    const bmByKey = new Map(exBms.map(b => [UrlNormalizer.canonicalKey(b.url), b]));
    const bmIdMap = new Map<string, string>();
    for (const bm of data.bookmarks || []) {
      const key = UrlNormalizer.canonicalKey(bm.url);
      const existing = bmByKey.get(key);
      const mappedColId = bm.collectionId ? colIdMap.get(bm.collectionId) || bm.collectionId : undefined;
      const mappedProjId = bm.projectId ? projIdMap.get(bm.projectId) || bm.projectId : undefined;

      if (existing && duplicateMode === 'skip') {
        bmIdMap.set(bm.id, existing.id);
        summary.skippedDuplicates++;
      } else if (existing && duplicateMode === 'update') {
        bmIdMap.set(bm.id, existing.id);
        const patch: Partial<Bookmark> = {};
        if (!existing.favicon && bm.favicon) patch.favicon = bm.favicon;
        if (!existing.description && bm.description) patch.description = bm.description;
        if (!existing.collectionId && mappedColId) patch.collectionId = mappedColId;
        if (!existing.projectId && mappedProjId) patch.projectId = mappedProjId;
        if (overwriteUserEdits) {
          patch.title = bm.title;
          patch.tags = bm.tags;
        }
        if (Object.keys(patch).length > 0) {
          await db.bookmarks.update(existing.id, { ...patch, updatedAt: Date.now() });
          summary.updatedEntries++;
        } else {
          summary.skippedDuplicates++;
        }
      } else {
        const id = existing ? `${bm.id}_dup_${Date.now()}` : bm.id;
        await db.bookmarks.put({
          ...bm,
          id,
          collectionId: mappedColId,
          projectId: mappedProjId
        });
        bmIdMap.set(bm.id, id);
        if (!existing) bmByKey.set(key, bm);
        summary.newEntries++;
      }
    }

    const qsByKey = new Map(exQs.map(q => [UrlNormalizer.canonicalKey(q.url), q]));
    for (const qs of data.quickSites || []) {
      const key = UrlNormalizer.canonicalKey(qs.url);
      const existing = qsByKey.get(key);
      if (existing && duplicateMode === 'skip') {
        summary.skippedDuplicates++;
      } else if (existing && duplicateMode === 'update') {
        const patch: Partial<QuickSite> = {};
        if (!existing.icon && qs.icon) patch.icon = qs.icon;
        if (!existing.serviceId && qs.serviceId) patch.serviceId = qs.serviceId;
        if (overwriteUserEdits) {
          patch.title = qs.title;
          patch.category = qs.category;
        }
        if (Object.keys(patch).length > 0) {
          await db.quickSites.update(existing.id, { ...patch, updatedAt: Date.now() });
          summary.updatedEntries++;
        } else {
          summary.skippedDuplicates++;
        }
      } else {
        const id = existing ? `${qs.id}_dup_${Date.now()}` : qs.id;
        await db.quickSites.put({ ...qs, id });
        if (!existing) qsByKey.set(key, qs);
        summary.newEntries++;
      }
    }

    const artByKey = new Map(exArts.map(a => [UrlNormalizer.canonicalKey(a.url), a]));
    for (const art of data.articles || []) {
      const key = UrlNormalizer.canonicalKey(art.url);
      const existing = artByKey.get(key);
      const mappedColId = art.collectionId ? colIdMap.get(art.collectionId) || art.collectionId : undefined;
      if (existing && duplicateMode === 'skip') {
        summary.skippedDuplicates++;
      } else if (existing && duplicateMode === 'update') {
        const patch: Partial<Article> = {};
        if (!existing.favicon && art.favicon) patch.favicon = art.favicon;
        if (!existing.collectionId && mappedColId) patch.collectionId = mappedColId;
        if (Object.keys(patch).length > 0) {
          await db.articles.update(existing.id, { ...patch, updatedAt: Date.now() });
          summary.updatedEntries++;
        } else {
          summary.skippedDuplicates++;
        }
      } else {
        const id = existing ? `${art.id}_dup_${Date.now()}` : art.id;
        await db.articles.put({ ...art, id, collectionId: mappedColId });
        if (!existing) artByKey.set(key, art);
        summary.newEntries++;
      }
    }

    // Reconcile ProjectResourceLinks idempotently
    const prKeys = new Set(exPrLinks.map(l => `${l.projectId}::${l.bookmarkId}`));
    for (const link of data.projectResources || []) {
      const mappedProjId = projIdMap.get(link.projectId) || link.projectId;
      const mappedBmId = bmIdMap.get(link.bookmarkId) || link.bookmarkId;
      const pairKey = `${mappedProjId}::${mappedBmId}`;
      if (!prKeys.has(pairKey)) {
        await db.projectResources.put({
          ...link,
          projectId: mappedProjId,
          bookmarkId: mappedBmId
        });
        prKeys.add(pairKey);
      }
    }

    return summary;
  }
}
