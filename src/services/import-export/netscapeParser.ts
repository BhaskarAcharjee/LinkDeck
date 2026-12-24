import type { ItemType, ProjectStage, QuickSiteCategory, ReadingStatus } from '../../core/types';
import { detectService } from '../routing/serviceRegistry';

export interface ParsedBookmarkItem {
  title: string;
  url: string;
  domain: string;
  folderPath: string[];
  addDate?: number;
  icon?: string;
  suggestedType: ItemType;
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
  isFavorite?: boolean;
  tags?: string[];
  notes?: string;
  description?: string;
  /** Every project the item belongs to, with its group in each. */
  projects?: { name: string; purpose?: ProjectStage; group?: string }[];
  designPlatform?: string;
  designCreator?: string;
  previewUrl?: string;
}

/** Older exports call Quick Links "quick_site". */
function readType(value: string | null | undefined, fallback: ItemType): ItemType {
  if (value === 'quick_site' || value === 'quick_link') return 'quick_link';
  if (value === 'article' || value === 'bookmark') return value;
  return fallback;
}

/** Attributes shared by both parsers. `get` returns a decoded attribute or undefined. */
function readExtras(get: (name: string) => string | undefined): Partial<ParsedBookmarkItem> {
  const extras: Partial<ParsedBookmarkItem> = {};
  const tags = get('tags');
  if (tags) extras.tags = tags.split(',').map(t => t.trim()).filter(Boolean);
  if (get('data-linkdeck-favorite') === 'true') extras.isFavorite = true;
  extras.notes = get('data-linkdeck-notes');
  extras.description = get('data-linkdeck-description');
  extras.designPlatform = get('data-linkdeck-design');
  extras.designCreator = get('data-linkdeck-creator');
  extras.previewUrl = get('data-linkdeck-preview');
  const projects = get('data-linkdeck-projects');
  if (projects) {
    try {
      const list = JSON.parse(projects);
      if (Array.isArray(list)) extras.projects = list.filter(p => p && typeof p.name === 'string');
    } catch {
      // Not our format
    }
  }
  return Object.fromEntries(Object.entries(extras).filter(([, v]) => v !== undefined));
}

export class NetscapeParser {
  /**
   * Helper to clean up empty titles and classify link destinations
   */
  static classifyItem(url: string, rawTitle: string, folderPath: string[]): {
    title: string;
    domain: string;
    suggestedType: ItemType;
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
    let suggestedType: ItemType = 'bookmark';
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
      suggestedType = 'quick_link';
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
      suggestedType = 'quick_link';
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

                  const linkdeckType = readType(a.getAttribute('data-linkdeck-type'), classification.suggestedType);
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
                    shortLabel,
                    ...readExtras(name => a.getAttribute(name) ?? undefined)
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
        .replace(/&lt;/g, '<')
        .replace(/&gt;/g, '>')
        .replace(/&quot;/g, '"')
        .replace(/&#39;/g, "'")
        .replace(/&amp;/g, '&');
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
          const linkdeckType = readType(typeMatch?.[1], classification.suggestedType);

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
            shortLabel,
            ...readExtras(name => {
              const match = attrs.match(new RegExp(`(?:^|\\s)${name}="([^"]*)"`, 'i'));
              return match ? decodeHtmlEntities(match[1]) : undefined;
            })
          });
        }
      }
    }

    return results;
  }
}
