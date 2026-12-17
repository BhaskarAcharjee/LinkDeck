import type {
  AccountProfile,
  Article,
  Bookmark,
  Collection,
  Project,
  ProjectResourceLink,
  QuickSite
} from '../../core/types';
import { CollectionRepository, type CollectionTreeNode } from '../../core/repositories/CollectionRepository';

export type ExportScopeType =
  | 'all'
  | 'selected'
  | 'collection'
  | 'project'
  | 'articles'
  | 'filtered';

export interface ExportScopeRequest {
  type: ExportScopeType;
  selectedBookmarkIds?: string[];
  selectedArticleIds?: string[];
  collectionId?: string; // 'unsorted' or collection id
  projectId?: string;
  filteredBookmarks?: Bookmark[];
  label?: string;
}

export interface ExportDataset {
  bookmarks: Bookmark[];
  collections: Collection[];
  projects: Project[];
  projectResources: ProjectResourceLink[];
  quickSites: QuickSite[];
  articles: Article[];
  accounts: AccountProfile[];
}

export interface ExportPreview {
  scopeLabel: string;
  totalItems: number;
  bookmarksCount: number;
  articlesCount: number;
  quickSitesCount: number;
  foldersCount: number;
  structurePreview: string[];
}

function escapeHtml(str: string): string {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export class ExportService {
  /**
   * Resolves ONLY the subset of data belonging to the user's chosen export scope.
   * Never silently falls back to exporting the entire database.
   */
  static resolveScopedData(scope: ExportScopeRequest, dataset: ExportDataset): {
    scopeLabel: string;
    bookmarks: Bookmark[];
    collections: Collection[];
    projects: Project[];
    projectResources: ProjectResourceLink[];
    quickSites: QuickSite[];
    articles: Article[];
    rootCollectionId?: string;
  } {
    if (scope.type === 'selected') {
      const idSet = new Set(scope.selectedBookmarkIds || []);
      const bms = dataset.bookmarks.filter(b => idSet.has(b.id));
      const usedColIds = new Set(bms.map(b => b.collectionId).filter(Boolean) as string[]);
      // Include ancestor collections so folder hierarchy stays intact
      const cols = this.includeAncestors(dataset.collections, usedColIds);
      return {
        scopeLabel: scope.label || `Selected Bookmarks (${bms.length})`,
        bookmarks: bms,
        collections: cols,
        projects: [],
        projectResources: [],
        quickSites: [],
        articles: []
      };
    }

    if (scope.type === 'filtered') {
      const bms = scope.filteredBookmarks || [];
      const usedColIds = new Set(bms.map(b => b.collectionId).filter(Boolean) as string[]);
      const cols = this.includeAncestors(dataset.collections, usedColIds);
      return {
        scopeLabel: scope.label || `Filtered Bookmarks (${bms.length})`,
        bookmarks: bms,
        collections: cols,
        projects: [],
        projectResources: [],
        quickSites: [],
        articles: []
      };
    }

    if (scope.type === 'collection') {
      if (scope.collectionId === 'unsorted' || !scope.collectionId) {
        const bms = dataset.bookmarks.filter(b => !b.collectionId && !b.isArchived);
        const arts = dataset.articles.filter(a => !a.collectionId);
        return {
          scopeLabel: 'Unsorted Collection',
          bookmarks: bms,
          collections: [],
          projects: [],
          projectResources: [],
          quickSites: [],
          articles: arts
        };
      }

      const targetCol = dataset.collections.find(c => c.id === scope.collectionId);
      if (!targetCol) {
        return {
          scopeLabel: 'Empty Collection',
          bookmarks: [],
          collections: [],
          projects: [],
          projectResources: [],
          quickSites: [],
          articles: []
        };
      }

      const descendantIds = CollectionRepository.getDescendantIds(dataset.collections, targetCol.id);
      const allowedIds = new Set([targetCol.id, ...descendantIds]);
      const cols = dataset.collections.filter(c => allowedIds.has(c.id));
      const bms = dataset.bookmarks.filter(b => b.collectionId && allowedIds.has(b.collectionId) && !b.isArchived);
      const arts = dataset.articles.filter(a => a.collectionId && allowedIds.has(a.collectionId));

      return {
        scopeLabel: `Collection: ${targetCol.name}`,
        bookmarks: bms,
        collections: cols,
        projects: [],
        projectResources: [],
        quickSites: [],
        articles: arts,
        rootCollectionId: targetCol.id
      };
    }

    if (scope.type === 'project') {
      const proj = dataset.projects.find(p => p.id === scope.projectId);
      if (!proj) {
        return {
          scopeLabel: 'Empty Project',
          bookmarks: [],
          collections: [],
          projects: [],
          projectResources: [],
          quickSites: [],
          articles: []
        };
      }

      const links = dataset.projectResources.filter(pr => pr.projectId === proj.id);
      const linkedBmIds = new Set(links.map(l => l.bookmarkId));
      const bms = dataset.bookmarks.filter(
        b => !b.isArchived && (linkedBmIds.has(b.id) || b.projectId === proj.id)
      );

      return {
        scopeLabel: `Project: ${proj.name}`,
        bookmarks: bms,
        collections: [],
        projects: [proj],
        projectResources: links,
        quickSites: [],
        articles: []
      };
    }

    if (scope.type === 'articles') {
      const selectedIds = scope.selectedArticleIds;
      const arts =
        selectedIds && selectedIds.length > 0
          ? dataset.articles.filter(a => selectedIds.includes(a.id))
          : dataset.articles;
      return {
        scopeLabel: selectedIds && selectedIds.length > 0 ? `Selected Articles (${arts.length})` : `All Articles (${arts.length})`,
        bookmarks: [],
        collections: [],
        projects: [],
        projectResources: [],
        quickSites: [],
        articles: arts
      };
    }

    // Default: 'all'
    return {
      scopeLabel: 'Entire LinkDeck Library',
      bookmarks: dataset.bookmarks,
      collections: dataset.collections,
      projects: dataset.projects,
      projectResources: dataset.projectResources,
      quickSites: dataset.quickSites,
      articles: dataset.articles
    };
  }

  private static includeAncestors(allCollections: Collection[], seedIds: Set<string>): Collection[] {
    const byId = new Map(allCollections.map(c => [c.id, c]));
    const resultIds = new Set<string>(seedIds);
    for (const id of seedIds) {
      let curr = byId.get(id);
      const visited = new Set<string>();
      while (curr?.parentId && !visited.has(curr.parentId)) {
        visited.add(curr.parentId);
        resultIds.add(curr.parentId);
        curr = byId.get(curr.parentId);
      }
    }
    return allCollections.filter(c => resultIds.has(c.id));
  }

  static buildPreview(scope: ExportScopeRequest, dataset: ExportDataset): ExportPreview {
    const resolved = this.resolveScopedData(scope, dataset);
    const structurePreview: string[] = [];

    if (resolved.quickSites.length > 0) {
      structurePreview.push(`Quick Links (${resolved.quickSites.length})`);
    }

    if (scope.type === 'project' && resolved.projects[0]) {
      const proj = resolved.projects[0];
      const byPurpose = new Map<string, number>();
      const linkMap = new Map(resolved.projectResources.map(l => [l.bookmarkId, l.purpose]));
      for (const bm of resolved.bookmarks) {
        const purpose = linkMap.get(bm.id) || bm.projectStage || 'other';
        byPurpose.set(purpose, (byPurpose.get(purpose) || 0) + 1);
      }
      structurePreview.push(`Project: ${proj.name} (${resolved.bookmarks.length})`);
      for (const [purpose, cnt] of byPurpose.entries()) {
        structurePreview.push(`  ├── ${purpose} (${cnt})`);
      }
    } else if (resolved.collections.length > 0) {
      const scopedCols = scope.type === 'collection' && resolved.rootCollectionId
        ? this.buildSubtree(resolved.collections, resolved.rootCollectionId)
        : CollectionRepository.buildTree(resolved.collections);

      const walk = (nodes: CollectionTreeNode[], indent: string) => {
        for (const node of nodes) {
          const directBm = resolved.bookmarks.filter(b => b.collectionId === node.collection.id).length;
          const directArt = resolved.articles.filter(a => a.collectionId === node.collection.id).length;
          structurePreview.push(`${indent}${node.collection.name} (${directBm + directArt})`);
          walk(node.children, indent + '  ');
        }
      };
      walk(scopedCols, '');
    }

    const unsortedCount = resolved.bookmarks.filter(b => !b.collectionId && !b.projectId).length;
    if (unsortedCount > 0 && scope.type !== 'project') {
      structurePreview.push(`Unsorted (${unsortedCount})`);
    }

    if (resolved.articles.length > 0 && scope.type !== 'collection') {
      structurePreview.push(`Articles & Read Later (${resolved.articles.length})`);
    }

    return {
      scopeLabel: resolved.scopeLabel,
      totalItems: resolved.bookmarks.length + resolved.articles.length + resolved.quickSites.length,
      bookmarksCount: resolved.bookmarks.length,
      articlesCount: resolved.articles.length,
      quickSitesCount: resolved.quickSites.length,
      foldersCount: resolved.collections.length + resolved.projects.length,
      structurePreview: structurePreview.slice(0, 18)
    };
  }

  private static buildSubtree(collections: Collection[], rootId: string): CollectionTreeNode[] {
    const root = collections.find(c => c.id === rootId);
    if (!root) return [];
    const buildChildren = (parentId: string, depth: number): CollectionTreeNode[] => {
      return collections
        .filter(c => c.parentId === parentId)
        .sort((a, b) => (a.sortOrder || 0) - (b.sortOrder || 0) || a.name.localeCompare(b.name))
        .map(c => ({
          collection: c,
          depth,
          children: buildChildren(c.id, depth + 1)
        }));
    };
    return [
      {
        collection: root,
        depth: 0,
        children: buildChildren(root.id, 1)
      }
    ];
  }

  /**
   * Generates valid, hierarchical Chrome-compatible Netscape Bookmark HTML for ONLY the selected scope.
   */
  static exportHtml(scope: ExportScopeRequest, dataset: ExportDataset): string {
    const resolved = this.resolveScopedData(scope, dataset);
    const accMap = new Map(dataset.accounts.map(a => [a.id, a]));
    const colMap = new Map(dataset.collections.map(c => [c.id, c]));
    const nowSec = Math.floor(Date.now() / 1000);

    let html = `<!DOCTYPE NETSCAPE-Bookmark-file-1>
<!-- This is an automatically generated LinkDeck bookmark export.
     Scope: ${escapeHtml(resolved.scopeLabel)} -->
<META HTTP-EQUIV="Content-Type" CONTENT="text/html; charset=UTF-8">
<TITLE>${escapeHtml(resolved.scopeLabel)}</TITLE>
<H1>Bookmarks</H1>
<DL><p>
`;

    const renderBookmarkTag = (bm: Bookmark, indent: string, pathOverride?: string, projName?: string, purpose?: string) => {
      const itemSec = Math.floor((bm.createdAt || Date.now()) / 1000);
      const acc = bm.accountProfileId ? accMap.get(bm.accountProfileId) : undefined;
      const colPath = pathOverride || (bm.collectionId ? CollectionRepository.getFullPathName(dataset.collections, bm.collectionId) : undefined);

      let attrs = `HREF="${escapeHtml(bm.url)}" ADD_DATE="${itemSec}"`;
      if (bm.favicon) attrs += ` ICON="${escapeHtml(bm.favicon)}"`;
      attrs += ` DATA-LINKDECK-TYPE="bookmark"`;
      if (colPath) attrs += ` DATA-LINKDECK-COLLECTION="${escapeHtml(colPath)}"`;
      if (projName) attrs += ` DATA-LINKDECK-PROJECT="${escapeHtml(projName)}"`;
      if (purpose) attrs += ` DATA-LINKDECK-STAGE="${escapeHtml(purpose)}"`;
      if (acc) attrs += ` DATA-LINKDECK-AUTHUSER="${acc.googleAuthUserIndex}" DATA-LINKDECK-ACCOUNT="${escapeHtml(acc.id)}"`;
      return `${indent}<DT><A ${attrs}>${escapeHtml(bm.title)}</A>\n`;
    };

    const renderArticleTag = (art: Article, indent: string) => {
      const itemSec = Math.floor((art.savedAt || Date.now()) / 1000);
      let attrs = `HREF="${escapeHtml(art.url)}" ADD_DATE="${itemSec}"`;
      if (art.favicon) attrs += ` ICON="${escapeHtml(art.favicon)}"`;
      attrs += ` DATA-LINKDECK-TYPE="article" DATA-LINKDECK-READ-STATE="${escapeHtml(art.readingStatus)}"`;
      if (art.estimatedReadingTime) attrs += ` DATA-LINKDECK-READ-TIME="${art.estimatedReadingTime}"`;
      if (art.collectionId && colMap.has(art.collectionId)) {
        const colPath = CollectionRepository.getFullPathName(dataset.collections, art.collectionId);
        if (colPath) attrs += ` DATA-LINKDECK-COLLECTION="${escapeHtml(colPath)}"`;
      }
      return `${indent}<DT><A ${attrs}>${escapeHtml(art.title)}</A>\n`;
    };

    // 1. Quick Links (only if included in scope)
    if (resolved.quickSites.length > 0) {
      html += `    <DT><H3 ADD_DATE="${nowSec}" LAST_MODIFIED="${nowSec}">Quick Links</H3>\n    <DL><p>\n`;
      for (const qs of resolved.quickSites) {
        const itemSec = Math.floor((qs.createdAt || Date.now()) / 1000);
        const acc = qs.accountProfileId ? accMap.get(qs.accountProfileId) : undefined;
        let attrs = `HREF="${escapeHtml(qs.url)}" ADD_DATE="${itemSec}"`;
        if (qs.icon) attrs += ` ICON="${escapeHtml(qs.icon)}"`;
        attrs += ` DATA-LINKDECK-TYPE="quick_site" DATA-LINKDECK-CATEGORY="${escapeHtml(qs.category)}"`;
        if (qs.isPinned) attrs += ` DATA-LINKDECK-PINNED="true"`;
        if (qs.shortLabel) attrs += ` DATA-LINKDECK-SHORT-LABEL="${escapeHtml(qs.shortLabel)}"`;
        if (acc) attrs += ` DATA-LINKDECK-AUTHUSER="${acc.googleAuthUserIndex}" DATA-LINKDECK-ACCOUNT="${escapeHtml(acc.id)}"`;
        html += `        <DT><A ${attrs}>${escapeHtml(qs.title)}</A>\n`;
      }
      html += `    </DL><p>\n`;
    }

    // 2. Project Export Scope (grouped by purpose inside Project folder)
    if (scope.type === 'project' && resolved.projects.length > 0) {
      for (const proj of resolved.projects) {
        html += `    <DT><H3 ADD_DATE="${nowSec}" LAST_MODIFIED="${nowSec}">${escapeHtml(proj.name)}</H3>\n    <DL><p>\n`;
        const linkMap = new Map(resolved.projectResources.map(l => [l.bookmarkId, l.purpose]));
        const byPurpose = new Map<string, Bookmark[]>();

        for (const bm of resolved.bookmarks) {
          const purpose = linkMap.get(bm.id) || bm.projectStage || 'other';
          if (!byPurpose.has(purpose)) byPurpose.set(purpose, []);
          byPurpose.get(purpose)!.push(bm);
        }

        for (const [purpose, items] of byPurpose.entries()) {
          const label = purpose.charAt(0).toUpperCase() + purpose.slice(1);
          html += `        <DT><H3 ADD_DATE="${nowSec}" LAST_MODIFIED="${nowSec}">${escapeHtml(label)}</H3>\n        <DL><p>\n`;
          for (const bm of items) {
            html += renderBookmarkTag(bm, '            ', undefined, proj.name, purpose);
          }
          html += `        </DL><p>\n`;
        }
        html += `    </DL><p>\n`;
      }
    } else if (resolved.collections.length > 0) {
      // 3. Hierarchical Collections Tree
      const tree =
        scope.type === 'collection' && resolved.rootCollectionId
          ? this.buildSubtree(resolved.collections, resolved.rootCollectionId)
          : CollectionRepository.buildTree(resolved.collections);

      const renderCollectionNode = (node: CollectionTreeNode, indentLevel: number) => {
        const indent = '    '.repeat(indentLevel);
        const childIndent = '    '.repeat(indentLevel + 1);
        html += `${indent}<DT><H3 ADD_DATE="${nowSec}" LAST_MODIFIED="${nowSec}">${escapeHtml(node.collection.name)}</H3>\n${indent}<DL><p>\n`;

        const colPath = CollectionRepository.getFullPathName(dataset.collections, node.collection.id);
        const directBookmarks = resolved.bookmarks.filter(b => b.collectionId === node.collection.id);
        for (const bm of directBookmarks) {
          html += renderBookmarkTag(bm, childIndent, colPath);
        }

        const directArticles = resolved.articles.filter(a => a.collectionId === node.collection.id);
        for (const art of directArticles) {
          html += renderArticleTag(art, childIndent);
        }

        for (const child of node.children) {
          renderCollectionNode(child, indentLevel + 1);
        }

        html += `${indent}</DL><p>\n`;
      };

      for (const rootNode of tree) {
        renderCollectionNode(rootNode, 1);
      }
    }

    // 4. Unsorted / Unassigned Bookmarks in scope
    const unsortedBookmarks = resolved.bookmarks.filter(
      b =>
        scope.type !== 'project' &&
        (!b.collectionId || !resolved.collections.some(c => c.id === b.collectionId))
    );
    if (unsortedBookmarks.length > 0) {
      html += `    <DT><H3 ADD_DATE="${nowSec}" LAST_MODIFIED="${nowSec}">Unsorted</H3>\n    <DL><p>\n`;
      for (const bm of unsortedBookmarks) {
        html += renderBookmarkTag(bm, '        ');
      }
      html += `    </DL><p>\n`;
    }

    // 5. Projects in 'all' scope
    if (scope.type === 'all' && resolved.projects.length > 0) {
      for (const proj of resolved.projects) {
        const links = resolved.projectResources.filter(pr => pr.projectId === proj.id);
        const linkedIds = new Set(links.map(l => l.bookmarkId));
        const projBms = resolved.bookmarks.filter(
          b => linkedIds.has(b.id) || b.projectId === proj.id
        );
        if (projBms.length === 0) continue;

        html += `    <DT><H3 ADD_DATE="${nowSec}" LAST_MODIFIED="${nowSec}">Project · ${escapeHtml(proj.name)}</H3>\n    <DL><p>\n`;
        for (const bm of projBms) {
          const link = links.find(l => l.bookmarkId === bm.id);
          html += renderBookmarkTag(bm, '        ', undefined, proj.name, link?.purpose || bm.projectStage);
        }
        html += `    </DL><p>\n`;
      }
    }

    // 6. Articles not already placed inside a collection folder
    const standaloneArticles = resolved.articles.filter(
      a => !a.collectionId || !resolved.collections.some(c => c.id === a.collectionId)
    );
    if (standaloneArticles.length > 0) {
      html += `    <DT><H3 ADD_DATE="${nowSec}" LAST_MODIFIED="${nowSec}">Articles &amp; Read Later</H3>\n    <DL><p>\n`;
      for (const art of standaloneArticles) {
        html += renderArticleTag(art, '        ');
      }
      html += `    </DL><p>\n`;
    }

    html += `</DL><p>\n`;
    return html;
  }

  /**
   * Generates a scoped LinkDeck JSON backup containing ONLY the selected scope's items.
   */
  static exportJson(scope: ExportScopeRequest, dataset: ExportDataset): string {
    const resolved = this.resolveScopedData(scope, dataset);
    const payload = {
      version: 3,
      scope: scope.type,
      scopeLabel: resolved.scopeLabel,
      exportedAt: new Date().toISOString(),
      bookmarks: resolved.bookmarks,
      collections: resolved.collections,
      projects: resolved.projects,
      projectResources: resolved.projectResources,
      quickSites: resolved.quickSites,
      articles: resolved.articles,
      accountProfiles: scope.type === 'all' ? dataset.accounts : []
    };
    return JSON.stringify(payload, null, 2);
  }
}
