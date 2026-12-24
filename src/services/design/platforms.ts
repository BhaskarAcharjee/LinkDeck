import type { DesignPlatform } from '../../core/types';

export const PLATFORM_LABELS: Record<DesignPlatform, string> = {
  dribbble: 'Dribbble',
  behance: 'Behance',
  figma: 'Figma',
  other: 'Other'
};

/** Sites whose pages are design inspiration by nature. */
const INSPIRATION_HOSTS = [
  'mobbin.com',
  'refero.design',
  'recent.design',
  'awwwards.com',
  'land-book.com',
  'lapa.ninja',
  'godly.website',
  'screenlane.com',
  'pageflows.com',
  'uisources.com',
  'collectui.com',
  'siteinspire.com',
  'muz.li',
  'httpster.net',
  'savee.it',
  'cosmos.so'
];

export interface DesignDetection {
  platform: DesignPlatform;
  /** True when the URL is a design piece, not the platform's home or account pages. */
  isReference: boolean;
}

/**
 * Recognises design platforms from the address alone. Private Figma files are
 * reported as Figma but not as references: they are usually the user's own work.
 */
export function detectDesign(rawUrl: string): DesignDetection | undefined {
  let url: URL;
  try {
    url = new URL(rawUrl.startsWith('http') ? rawUrl : `https://${rawUrl}`);
  } catch {
    return undefined;
  }
  const host = url.hostname.toLowerCase().replace(/^www\./, '');
  const path = url.pathname;

  if (host === 'dribbble.com' || host === 'drbl.in') {
    return { platform: 'dribbble', isReference: /^\/shots\/\d+/.test(path) };
  }
  if (host === 'behance.net') {
    return { platform: 'behance', isReference: /^\/gallery\/\d+/.test(path) };
  }
  if (host === 'figma.com') {
    const community =
      path.startsWith('/community/file/') ||
      (/^\/(file|design)\//.test(path) &&
        (/community/i.test(path) || url.searchParams.has('is-community-duplicate')));
    return { platform: 'figma', isReference: community };
  }
  if (INSPIRATION_HOSTS.some(h => host === h || host.endsWith('.' + h))) {
    return { platform: 'other', isReference: true };
  }
  return undefined;
}

/** A readable title from an address such as /shots/123-Quiz-App, for pages that cannot be read. */
export function titleFromDesignUrl(rawUrl: string): string | undefined {
  if (!detectDesign(rawUrl)?.isReference) return undefined;
  const { pathname } = new URL(rawUrl.startsWith('http') ? rawUrl : `https://${rawUrl}`);
  const slug = pathname.match(/^\/(?:shots\/\d+-|gallery\/\d+\/|community\/file\/\d+\/)([^/]+)/)?.[1];
  if (!slug) return undefined;
  try {
    return decodeURIComponent(slug).replace(/[-_]+/g, ' ').trim() || undefined;
  } catch {
    return undefined;
  }
}

/** Splits "Title by Creator on Dribbble" and similar page titles. */
export function parseDesignTitle(
  pageTitle: string,
  platform?: DesignPlatform
): { title: string; creator?: string } {
  const raw = pageTitle.trim();
  if (platform === 'dribbble') {
    const match = raw.match(/^(.*) by (.+?) on Dribbble$/s);
    if (match) return { title: match[1].trim(), creator: match[2].trim() };
  }
  if (platform === 'behance') return { title: raw.replace(/\s*(::|on)\s*Behance$/i, '').trim() };
  if (platform === 'figma') return { title: raw.replace(/\s*[–-]\s*Figma$/i, '').trim() };
  return { title: raw };
}
