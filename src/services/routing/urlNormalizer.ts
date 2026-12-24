const TRACKING_PARAMS = new Set([
  'utm_source',
  'utm_medium',
  'utm_campaign',
  'utm_term',
  'utm_content',
  'utm_id',
  'fbclid',
  'gclid',
  'dclid',
  'msclkid',
  'ref_src',
  'ref',
  'igshid',
  '_hsenc',
  '_hsmi',
  'mc_eid',
  'si',
  '_ga',
  '_gl',
  'pli',
  'hl',
  'sac',
  'itm_source',
  'itm_medium',
  'itm_campaign',
  'pageid'
]);

function designKey(host: string, pathname: string, params: URLSearchParams): string | undefined {
  if (host === 'dribbble.com') {
    const shot = pathname.match(/^\/shots\/(\d+)/);
    if (shot) return `dribbble.com/shots/${shot[1]}`;
  }
  if (host === 'behance.net') {
    const project = pathname.match(/^\/gallery\/(\d+)/);
    if (project) return `behance.net/gallery/${project[1]}`;
  }
  if (host === 'figma.com') {
    const community = pathname.match(/^\/community\/(file|plugin|widget)\/(\d+)/);
    if (community) return `figma.com/community/${community[1]}/${community[2]}`;
    const file = pathname.match(/^\/(?:file|design)\/([A-Za-z0-9]+)(?:\/branch\/([A-Za-z0-9]+))?/);
    if (file) {
      // A link to one frame is a different destination from the whole file.
      const node = params.get('node-id')?.replace(':', '-');
      return `figma.com/design/${file[2] || file[1]}${node ? `?node-id=${node}` : ''}`;
    }
  }
  return undefined;
}

export class UrlNormalizer {
  /**
   * Normalizes a URL by cleaning tracking parameters while preserving functional/application state
   */
  static clean(rawUrl: string): string {
    if (!rawUrl || typeof rawUrl !== 'string') return '';
    let trimmed = rawUrl.trim();

    if (!trimmed.startsWith('http://') && !trimmed.startsWith('https://')) {
      trimmed = 'https://' + trimmed;
    }

    try {
      const url = new URL(trimmed);

      // Remove tracking parameters (preserve authuser, project, resource_id, etc.)
      const paramsToDelete: string[] = [];
      url.searchParams.forEach((_, key) => {
        const lowerKey = key.toLowerCase();
        if (
          TRACKING_PARAMS.has(lowerKey) ||
          lowerKey.startsWith('utm_') ||
          lowerKey.startsWith('_ga_')
        ) {
          paramsToDelete.push(key);
        }
      });
      paramsToDelete.forEach(p => url.searchParams.delete(p));

      // Normalize hostname (lowercase)
      url.hostname = url.hostname.toLowerCase();

      // Normalize pathname trailing slash (remove trailing slash except for root)
      if (url.pathname.length > 1 && url.pathname.endsWith('/')) {
        url.pathname = url.pathname.slice(0, -1);
      }

      return url.toString();
    } catch {
      return rawUrl;
    }
  }

  /**
   * Canonical URL key for reliable idempotent duplicate detection across imports.
   * Strips tracking noise & protocol/www differences while preserving project IDs,
   * meaningful query parameters, and account-routing segments (/u/1/, authuser=1).
   */
  static canonicalKey(rawUrl: string): string {
    if (!rawUrl || typeof rawUrl !== 'string') return '';
    let trimmed = rawUrl.trim();
    if (!trimmed.startsWith('http://') && !trimmed.startsWith('https://')) {
      trimmed = 'https://' + trimmed;
    }

    try {
      const url = new URL(trimmed);
      let host = url.hostname.toLowerCase().replace(/^www\./, '');
      let pathname = url.pathname;

      // Domain-specific normalization
      if (host === 'youtu.be') {
        const videoId = pathname.replace(/^\//, '').split('/')[0];
        if (videoId) {
          host = 'youtube.com';
          pathname = '/watch';
          url.searchParams.set('v', videoId);
        }
      } else if (host === 'github.com') {
        // GitHub owner/repo paths are case-insensitive
        const parts = pathname.split('/').filter(Boolean);
        if (parts.length >= 2) {
          parts[0] = parts[0].toLowerCase();
          parts[1] = parts[1].toLowerCase();
          pathname = '/' + parts.join('/');
        }
      } else if (host === 'medium.com' || host.endsWith('.medium.com')) {
        pathname = pathname.replace(/%40/gi, '@');
      } else {
        // Dribbble, Behance and Figma address a design by id. The title slug and
        // the search/share params around it vary between copies of the same link.
        const design = designKey(host, pathname, url.searchParams);
        if (design) return design;
      }

      // Clean volatile tracking params & sort remaining params deterministically
      const keptParams: [string, string][] = [];
      url.searchParams.forEach((value, key) => {
        const lowerKey = key.toLowerCase();
        if (
          TRACKING_PARAMS.has(lowerKey) ||
          lowerKey.startsWith('utm_') ||
          lowerKey.startsWith('_ga_')
        ) {
          return;
        }
        keptParams.push([key, value]);
      });
      keptParams.sort((a, b) => a[0].localeCompare(b[0]) || a[1].localeCompare(b[1]));

      if (pathname.length > 1 && pathname.endsWith('/')) {
        pathname = pathname.slice(0, -1);
      }
      if (!pathname) pathname = '/';

      const queryStr = keptParams.length > 0
        ? '?' + keptParams.map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`).join('&')
        : '';

      const hash = url.hash && url.hash !== '#' && url.hash !== '#/' ? url.hash : '';

      return `${host}${pathname}${queryStr}${hash}`;
    } catch {
      return trimmed.toLowerCase();
    }
  }

  /**
   * Extracts clean domain name for display
   */
  static getDomain(rawUrl: string): string {
    try {
      const formatted = rawUrl.startsWith('http') ? rawUrl : `https://${rawUrl}`;
      const url = new URL(formatted);
      return url.hostname.replace(/^www\./, '');
    } catch {
      return '';
    }
  }

  /**
   * Generates a high-quality favicon URL (Google Favicon API with fallbacks)
   */
  static getFaviconUrl(rawUrl: string, size = 64): string {
    const domain = this.getDomain(rawUrl);
    if (!domain) return '';
    return `https://www.google.com/s2/favicons?domain=${encodeURIComponent(domain)}&sz=${size}`;
  }
}
