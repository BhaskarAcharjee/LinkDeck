import type {
  AccountProfile,
  Article,
  Bookmark,
  Collection,
  Project,
  ProjectStage,
  QuickSite,
  QuickSiteCategory,
  ReadingStatus
} from '../../core/types';
import { detectService } from '../routing/serviceRegistry';

export interface ParsedBookmarkItem {
  title: string;
  url: string;
  domain: string;
  folderPath: string[];
  addDate?: number;
  icon?: string;
  suggestedType: 'quick_site' | 'bookmark' | 'article';
  serviceId?: string;
  category?: QuickSiteCategory;
  collectionName?: string;
  projectName?: string;
  projectStage?: ProjectStage;
  readingStatus?: ReadingStatus;
  estimatedReadingTime?: number;
  googleAuthUser?: number;
  linkDeckAccount?: string;
  isPinned?: boolean;
  shortLabel?: string;
}

export class NetscapeParser {
  /**
   * Helper to clean up empty titles and classify link destinations
   */
  static classifyItem(url: string, rawTitle: string, folderPath: string[]): {
    title: string;
    domain: string;
    suggestedType: 'quick_site' | 'bookmark' | 'article';
    serviceId?: string;
    category?: QuickSiteCategory;
  } {
    let domain = '';
    let pathname = '';
    try {
      const parsed = new URL(url.startsWith('http') ? url : `https://${url}`);
      domain = parsed.hostname.toLowerCase().replace(/^www\./, '');
      pathname = parsed.pathname.toLowerCase();
    } catch {
      domain = url;
    }

    const service = detectService(url);
    const serviceId = service?.id;

    // 1. Resolve Title
    let title = rawTitle ? rawTitle.trim() : '';
    if (!title || title === url || title.startsWith('http://') || title.startsWith('https://')) {
      if (service) {
        title = service.name;
      } else if (domain) {
        const parts = domain.split('.');
        const brand = parts.length > 1 ? parts[0] : domain;
        title = brand.charAt(0).toUpperCase() + brand.slice(1);
      } else {
        title = 'Untitled Bookmark';
      }
    }

    // 2. Classify Link Type
    let suggestedType: 'quick_site' | 'bookmark' | 'article' = 'bookmark';
    let category: QuickSiteCategory | undefined;

    const isArticleDomain = [
      'medium.com',
      'betterprogramming.pub',
      'pushing-pixels.org',
      'dev.to',
      'hashnode.dev',
      'freecodecamp.org',
      'data-flair.training',
      'towardsdatascience.com',
      'arxiv.org',
      'ieeexplore.ieee.org',
      'hackernoon.com',
      'substack.com'
    ].some(d => domain === d || domain.endsWith('.' + d));

    const isArticlePath =
      pathname.includes('/blog/') ||
      pathname.includes('/blogs/') ||
      pathname.includes('/article/') ||
      pathname.includes('/news/') ||
      pathname.includes('/tutorial/') ||
      pathname.includes('/guide/') ||
      pathname.includes('/users-guide') ||
      pathname.includes('/posts/') ||
      /\/\d{4}\/\d{2}\//.test(pathname);

    const isDeepProjectOrAppLink =
      pathname.includes('/project/') ||
      pathname.includes('/projects/') ||
      pathname.includes('/developers/app/') ||
      pathname.includes('/design/') ||
      pathname.includes('/billing/') ||
      pathname.includes('/apis/');

    const isBookmarksBar = folderPath.some(f => f.toLowerCase().includes('bar'));
    const isLikelyHomepageOrServiceRoot =
      pathname === '/' ||
      pathname === '' ||
      pathname === '/webhp' ||
      pathname === '/feed/' ||
      pathname === '/feed' ||
      pathname === '/overview' ||
      pathname.startsWith('/chats') ||
      pathname.startsWith('/chat') ||
      pathname.startsWith('/app') ||
      pathname.startsWith('/login') ||
      pathname.startsWith('/home') ||
      pathname.startsWith('/u/') && pathname.split('/').filter(Boolean).length <= 3;

    if (isArticleDomain && (pathname.length > 1 || isArticlePath)) {
      suggestedType = 'article';
    } else if (isArticlePath) {
      suggestedType = 'article';
    } else if (
      service &&
      !isDeepProjectOrAppLink &&
      (isLikelyHomepageOrServiceRoot || isBookmarksBar)
    ) {
      suggestedType = 'quick_site';
      if (service.category === 'ai') category = 'ai';
      else if (
        service.category === 'developer' ||
        service.category === 'cloud' ||
        service.category === 'analytics' ||
        service.category === 'monetization'
      ) {
        category = 'development';
      } else if (service.category === 'social') category = 'social';
      else if (service.category === 'design') category = 'design';
      else if (service.category === 'media') category = 'google';
      else if (service.category === 'shopping' || service.category === 'finance') category = 'shopping';
      else if (service.domains.some(d => d.includes('google'))) category = 'google';
      else category = 'utilities';
    } else if (isBookmarksBar && (pathname === '/' || pathname === '')) {
      suggestedType = 'quick_site';
      category = 'utilities';
    }

    return { title, domain, suggestedType, serviceId, category };
  }

  /**
   * Parses standard Netscape Bookmark HTML file format (Chrome, Edge, Firefox, Brave)
   * Works both with DOMParser (in browser) and with regex tokenizer fallback (in Node.js / worker).
   */
  static parse(htmlContent: string): ParsedBookmarkItem[] {
    if (typeof DOMParser !== 'undefined') {
      try {
        const parser = new DOMParser();
        const doc = parser.parseFromString(htmlContent, 'text/html');
        const results: ParsedBookmarkItem[] = [];

        function traverse(node: Element, folderHierarchy: string[]) {
          for (let i = 0; i < node.children.length; i++) {
            const child = node.children[i];
            const tagName = child.tagName.toUpperCase();

            if (tagName === 'DT') {
              const h3 = child.querySelector(':scope > h3');
              const dl = child.querySelector(':scope > dl');
              const a = child.querySelector(':scope > a');

              if (h3) {
                const folderName = h3.textContent?.trim() || 'Imported';
                const nextHierarchy = [...folderHierarchy, folderName];
                if (dl) {
                  traverse(dl, nextHierarchy);
                }
              } else if (a) {
                const href = a.getAttribute('href');
                if (href && (href.startsWith('http://') || href.startsWith('https://'))) {
                  const rawTitle = a.textContent?.trim() || '';
                  const addDate = a.getAttribute('add_date') ? parseInt(a.getAttribute('add_date')!, 10) * 1000 : undefined;
                  const icon = a.getAttribute('icon') || undefined;

                  const classification = NetscapeParser.classifyItem(href, rawTitle, folderHierarchy);

                  const linkdeckType = (a.getAttribute('data-linkdeck-type') as any) || classification.suggestedType;
                  const explicitCategory = a.getAttribute('data-linkdeck-category') as QuickSiteCategory | null;
                  const collectionName = a.getAttribute('data-linkdeck-collection') || (folderHierarchy[folderHierarchy.length - 1] || undefined);
                  const projectName = a.getAttribute('data-linkdeck-project') || undefined;
                  const projectStage = (a.getAttribute('data-linkdeck-stage') as any) || undefined;
                  const readingStatus =
                    (a.getAttribute('data-linkdeck-read-state') as any) ||
                    (a.getAttribute('data-linkdeck-status') as any) ||
                    (linkdeckType === 'article' ? 'unread' : undefined);
                  const estimatedReadingTime = a.getAttribute('data-linkdeck-read-time') ? parseInt(a.getAttribute('data-linkdeck-read-time')!, 10) : undefined;
                  const googleAuthUser = a.getAttribute('data-linkdeck-authuser') ? parseInt(a.getAttribute('data-linkdeck-authuser')!, 10) : undefined;
                  const linkDeckAccount = a.getAttribute('data-linkdeck-account') || undefined;
                  const isPinned = a.getAttribute('data-linkdeck-pinned') === 'true';
                  const shortLabel = a.getAttribute('data-linkdeck-short-label') || undefined;

                  results.push({
                    title: classification.title,
                    url: href,
                    domain: classification.domain,
                    folderPath: [...folderHierarchy],
                    addDate,
                    icon,
                    suggestedType: linkdeckType,
                    serviceId: classification.serviceId,
                    category: explicitCategory || classification.category,
                    collectionName,
                    projectName,
                    projectStage,
                    readingStatus,
                    estimatedReadingTime,
                    googleAuthUser,
                    linkDeckAccount,
                    isPinned,
                    shortLabel
                  });
                }
              }
            } else if (tagName === 'DL') {
              traverse(child, folderHierarchy);
            } else if (child.children.length > 0) {
              traverse(child, folderHierarchy);
            }
          }
        }

        const body = doc.body;
        if (body) {
          traverse(body, []);
        }

        if (results.length > 0) {
          return results;
        }
      } catch {
        // Fall back to regex parser
      }
    }

    function decodeHtmlEntities(text: string): string {
      return text
        .replace(/&amp;/g, '&')
        .replace(/&lt;/g, '<')
        .replace(/&gt;/g, '>')
        .replace(/&quot;/g, '"')
        .replace(/&#39;/g, "'");
    }

    // Robust Regex parser for Netscape HTML format
    const results: ParsedBookmarkItem[] = [];
    const lines = htmlContent.split(/\r?\n/);
    const folderStack: string[] = [];

    for (const line of lines) {
      const trimmed = line.trim();

      const h3Match = trimmed.match(/<H3[^>]*>(.*?)<\/H3>/i);
      if (h3Match) {
        const folderName = decodeHtmlEntities(h3Match[1].replace(/<[^>]*>/g, '').trim());
        folderStack.push(folderName);
        continue;
      }

      if (trimmed.toUpperCase().includes('</DL>')) {
        folderStack.pop();
        continue;
      }

      const aMatch = trimmed.match(/<A\s+([^>]*HREF=["']([^"']+)["'][^>]*)>(.*?)<\/A>/i);
      if (aMatch) {
        const attrs = aMatch[1];
        const href = decodeHtmlEntities(aMatch[2]);
        const rawTitle = decodeHtmlEntities(aMatch[3].replace(/<[^>]*>/g, '').trim());

        if (href.startsWith('http://') || href.startsWith('https://')) {
          const classification = NetscapeParser.classifyItem(href, rawTitle, folderStack);

          const typeMatch = attrs.match(/data-linkdeck-type=["']([^"']+)["']/i);
          const linkdeckType = (typeMatch ? typeMatch[1] : classification.suggestedType) as any;

          const catMatch = attrs.match(/data-linkdeck-category=["']([^"']+)["']/i);
          const explicitCategory = catMatch ? (catMatch[1] as QuickSiteCategory) : undefined;

          const colMatch = attrs.match(/data-linkdeck-collection=["']([^"']+)["']/i);
          const collectionName = colMatch ? decodeHtmlEntities(colMatch[1]) : (folderStack[folderStack.length - 1] || undefined);

          const projMatch = attrs.match(/data-linkdeck-project=["']([^"']+)["']/i);
          const projectName = projMatch ? decodeHtmlEntities(projMatch[1]) : undefined;

          const stageMatch = attrs.match(/data-linkdeck-stage=["']([^"']+)["']/i);
          const projectStage = stageMatch ? (stageMatch[1] as any) : undefined;

          const readMatch =
            attrs.match(/data-linkdeck-read-state=["']([^"']+)["']/i) ||
            attrs.match(/data-linkdeck-status=["']([^"']+)["']/i);
          const readingStatus = readMatch ? (readMatch[1] as any) : (linkdeckType === 'article' ? 'unread' : undefined);

          const timeMatch = attrs.match(/data-linkdeck-read-time=["']([^"']+)["']/i);
          const estimatedReadingTime = timeMatch ? parseInt(timeMatch[1], 10) : undefined;

          const authMatch = attrs.match(/data-linkdeck-authuser=["']([^"']+)["']/i);
          const googleAuthUser = authMatch ? parseInt(authMatch[1], 10) : undefined;

          const accMatch = attrs.match(/data-linkdeck-account=["']([^"']+)["']/i);
          const linkDeckAccount = accMatch ? accMatch[1] : undefined;

          const pinMatch = attrs.match(/data-linkdeck-pinned=["']([^"']+)["']/i);
          const isPinned = pinMatch ? pinMatch[1] === 'true' : false;

          const shortLabelMatch = attrs.match(/data-linkdeck-short-label=["']([^"']+)["']/i);
          const shortLabel = shortLabelMatch ? decodeHtmlEntities(shortLabelMatch[1]) : undefined;

          const dateMatch = attrs.match(/ADD_DATE=["'](\d+)["']/i);
          const addDate = dateMatch ? parseInt(dateMatch[1], 10) * 1000 : undefined;

          const iconMatch = attrs.match(/ICON=["']([^"']+)["']/i);
          const icon = iconMatch ? iconMatch[1] : undefined;

          results.push({
            title: classification.title,
            url: href,
            domain: classification.domain,
            folderPath: [...folderStack],
            addDate,
            icon,
            suggestedType: linkdeckType,
            serviceId: classification.serviceId,
            category: explicitCategory || classification.category,
            collectionName,
            projectName,
            projectStage,
            readingStatus,
            estimatedReadingTime,
            googleAuthUser,
            linkDeckAccount,
            isPinned,
            shortLabel
          });
        }
      }
    }

    return results;
  }

  /**
   * Generates Chrome-compatible Netscape Bookmark HTML file content.
   * Preserves LinkDeck metadata via DATA-LINKDECK-* attributes when QuickSites/Articles/Projects are provided.
   */
  static exportToNetscapeHtml(
    bookmarks: Bookmark[],
    collections: Collection[],
    options?: {
      quickSites?: QuickSite[];
      articles?: Article[];
      projects?: Project[];
      accounts?: AccountProfile[];
    }
  ): string {
    const colMap = new Map(collections.map(c => [c.id, c.name]));
    const projMap = new Map((options?.projects || []).map(p => [p.id, p.name]));
    const accMap = new Map((options?.accounts || []).map(a => [a.id, a]));
    const nowSec = Math.floor(Date.now() / 1000);

    let html = `<!DOCTYPE NETSCAPE-Bookmark-file-1>
<!-- This is an automatically generated file.
     It will be read and overwritten.
     DO NOT EDIT! -->
<META HTTP-EQUIV="Content-Type" CONTENT="text/html; charset=UTF-8">
<TITLE>LinkDeck Bookmarks</TITLE>
<H1>Bookmarks</H1>
<DL><p>
`;

    // 1. Quick Links Folder (if provided)
    if (options?.quickSites && options.quickSites.length > 0) {
      html += `    <DT><H3 ADD_DATE="${nowSec}" LAST_MODIFIED="${nowSec}">Quick Links</H3>\n    <DL><p>\n`;
      for (const qs of options.quickSites) {
        const itemSec = Math.floor((qs.createdAt || Date.now()) / 1000);
        const acc = qs.accountProfileId ? accMap.get(qs.accountProfileId) : undefined;
        let attrs = `HREF="${this.escapeHtml(qs.url)}" ADD_DATE="${itemSec}"`;
        if (qs.icon) attrs += ` ICON="${this.escapeHtml(qs.icon)}"`;
        attrs += ` DATA-LINKDECK-TYPE="quick_site" DATA-LINKDECK-CATEGORY="${this.escapeHtml(qs.category)}"`;
        if (qs.isPinned) attrs += ` DATA-LINKDECK-PINNED="true"`;
        if (qs.shortLabel) attrs += ` DATA-LINKDECK-SHORT-LABEL="${this.escapeHtml(qs.shortLabel)}"`;
        if (acc) attrs += ` DATA-LINKDECK-AUTHUSER="${acc.googleAuthUserIndex}" DATA-LINKDECK-ACCOUNT="${this.escapeHtml(acc.id)}"`;
        html += `        <DT><A ${attrs}>${this.escapeHtml(qs.title)}</A>\n`;
      }
      html += `    </DL><p>\n`;
    }

    // 2. Articles Folder (if provided)
    if (options?.articles && options.articles.length > 0) {
      html += `    <DT><H3 ADD_DATE="${nowSec}" LAST_MODIFIED="${nowSec}">Articles &amp; Read Later</H3>\n    <DL><p>\n`;
      for (const art of options.articles) {
        const itemSec = Math.floor((art.savedAt || Date.now()) / 1000);
        let attrs = `HREF="${this.escapeHtml(art.url)}" ADD_DATE="${itemSec}"`;
        if (art.favicon) attrs += ` ICON="${this.escapeHtml(art.favicon)}"`;
        attrs += ` DATA-LINKDECK-TYPE="article" DATA-LINKDECK-READ-STATE="${this.escapeHtml(art.readingStatus)}"`;
        if (art.estimatedReadingTime) attrs += ` DATA-LINKDECK-READ-TIME="${art.estimatedReadingTime}"`;
        html += `        <DT><A ${attrs}>${this.escapeHtml(art.title)}</A>\n`;
      }
      html += `    </DL><p>\n`;
    }

    // 3. Group Bookmarks by Project or Collection
    const grouped = new Map<string, Bookmark[]>();
    grouped.set('Bookmarks Bar', []);

    for (const b of bookmarks) {
      const projName = b.projectId ? projMap.get(b.projectId) : undefined;
      const folderName = projName
        ? `Project · ${projName}`
        : b.collectionId
        ? colMap.get(b.collectionId) || 'Uncategorized'
        : 'Bookmarks Bar';
      if (!grouped.has(folderName)) {
        grouped.set(folderName, []);
      }
      grouped.get(folderName)!.push(b);
    }

    for (const [folderName, items] of grouped.entries()) {
      if (items.length === 0) continue;
      html += `    <DT><H3 ADD_DATE="${nowSec}" LAST_MODIFIED="${nowSec}">${this.escapeHtml(folderName)}</H3>\n    <DL><p>\n`;
      for (const item of items) {
        const itemSec = Math.floor((item.createdAt || Date.now()) / 1000);
        const acc = item.accountProfileId ? accMap.get(item.accountProfileId) : undefined;
        const projName = item.projectId ? projMap.get(item.projectId) : undefined;
        const colName = item.collectionId ? colMap.get(item.collectionId) : undefined;

        let attrs = `HREF="${this.escapeHtml(item.url)}" ADD_DATE="${itemSec}"`;
        if (item.favicon) attrs += ` ICON="${this.escapeHtml(item.favicon)}"`;
        if (options?.quickSites || options?.articles || projName || colName || acc) {
          attrs += ` DATA-LINKDECK-TYPE="bookmark"`;
          if (colName) attrs += ` DATA-LINKDECK-COLLECTION="${this.escapeHtml(colName)}"`;
          if (projName) attrs += ` DATA-LINKDECK-PROJECT="${this.escapeHtml(projName)}"`;
          if (item.projectStage) attrs += ` DATA-LINKDECK-STAGE="${this.escapeHtml(item.projectStage)}"`;
          if (acc) attrs += ` DATA-LINKDECK-AUTHUSER="${acc.googleAuthUserIndex}" DATA-LINKDECK-ACCOUNT="${this.escapeHtml(acc.id)}"`;
        }

        html += `        <DT><A ${attrs}>${this.escapeHtml(item.title)}</A>\n`;
      }
      html += `    </DL><p>\n`;
    }

    html += `</DL><p>\n`;
    return html;
  }

  private static escapeHtml(str: string): string {
    return str
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }
}
