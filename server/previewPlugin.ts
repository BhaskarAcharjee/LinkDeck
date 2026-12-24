import { lookup } from 'node:dns';
import type { IncomingMessage, ServerResponse } from 'node:http';
import http from 'node:http';
import https from 'node:https';
import { BlockList, isIP } from 'node:net';
import type { Plugin } from 'vite';

/**
 * Local helper for `npm run dev` and `npm run preview`. Browsers cannot read
 * another site's HTML, so this reads the public page metadata on your own
 * machine. It is not part of the deployed site and uses no third party.
 *
 * It identifies itself honestly, follows robots.txt, spaces out requests, and
 * takes no for an answer: a refusal is reported, never worked around.
 */
const USER_AGENT = 'LinkDeckPreview/1.0 (personal bookmark manager; link preview)';
const TIMEOUT_MS = 10_000;
const HTML_LIMIT = 3_000_000;
const IMAGE_LIMIT = 12_000_000;
const HOST_INTERVAL_MS = 1_000;

export class PreviewError extends Error {}

// The helper must never be a way to reach this machine or the local network.
const blocked = new BlockList();
for (const [net, bits] of [
  ['0.0.0.0', 8], ['10.0.0.0', 8], ['100.64.0.0', 10], ['127.0.0.0', 8], ['169.254.0.0', 16], ['172.16.0.0', 12],
  ['192.0.0.0', 24], ['192.168.0.0', 16], ['198.18.0.0', 15], ['224.0.0.0', 4], ['240.0.0.0', 4]
] as const) blocked.addSubnet(net, bits, 'ipv4');
for (const [net, bits] of [['::', 127], ['fc00::', 7], ['fe80::', 10], ['ff00::', 8], ['64:ff9b::', 96]] as const) {
  blocked.addSubnet(net, bits, 'ipv6');
}

export function isPublicAddress(address: string): boolean {
  const mapped = address.toLowerCase().match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/);
  const ip = mapped ? mapped[1] : address;
  const family = isIP(ip);
  if (!family) return false;
  // Any other IPv4-mapped spelling is not something a real site publishes.
  if (family === 6 && ip.toLowerCase().startsWith('::ffff:')) return false;
  return !blocked.check(ip, family === 6 ? 'ipv6' : 'ipv4');
}

export function checkUrl(raw: string): URL {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new PreviewError('That is not a valid address.');
  }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') throw new PreviewError('Only web addresses can be previewed.');
  if (url.username || url.password) throw new PreviewError('Addresses with sign-in details are not fetched.');
  if (url.port && url.port !== '80' && url.port !== '443') throw new PreviewError('Only standard web ports are fetched.');
  const host = url.hostname.replace(/^\[|\]$/g, '');
  if (isIP(host) && !isPublicAddress(host)) throw new PreviewError('Local addresses are not fetched.');
  return url;
}

interface Fetched {
  status: number;
  type: string;
  body: Buffer;
  url: URL;
}

function request(url: URL, accept: string, limit: number): Promise<Fetched & { location?: string }> {
  return new Promise((resolve, reject) => {
    const client = url.protocol === 'https:' ? https : http;
    const req = client.get(
      url,
      {
        headers: { 'user-agent': USER_AGENT, accept },
        timeout: TIMEOUT_MS,
        // Checked at connection time, so a name cannot resolve to something else later.
        lookup: (hostname, options, callback) =>
          lookup(hostname, { ...options, all: true }, (err, addresses) => {
            if (err) return callback(err, '', 0);
            const safe = addresses.filter(a => isPublicAddress(a.address));
            if (safe.length === 0) return callback(new PreviewError('Local addresses are not fetched.'), '', 0);
            if (options.all) return callback(null, safe as never, 0);
            callback(null, safe[0].address, safe[0].family);
          })
      },
      res => {
        const chunks: Buffer[] = [];
        let size = 0;
        res.on('data', (chunk: Buffer) => {
          size += chunk.length;
          if (size > limit) {
            req.destroy(new PreviewError('The response was too large.'));
            return;
          }
          chunks.push(chunk);
        });
        res.on('end', () =>
          resolve({
            status: res.statusCode ?? 0,
            type: res.headers['content-type'] ?? '',
            location: res.headers.location,
            body: Buffer.concat(chunks),
            url
          })
        );
        res.on('error', reject);
      }
    );
    req.on('timeout', () => req.destroy(new PreviewError('The site took too long to answer.')));
    req.on('error', reject);
  });
}

async function fetchPublic(start: URL, accept: string, limit: number): Promise<Fetched> {
  let url = start;
  for (let hop = 0; hop < 5; hop++) {
    const res = await request(url, accept, limit);
    if (res.status < 300 || res.status >= 400 || !res.location) return res;
    url = checkUrl(new URL(res.location, url).href);
  }
  throw new PreviewError('Too many redirects.');
}

/** Whether robots.txt lets a general-purpose agent read `path`. The longest rule wins. */
export function robotsAllows(robots: string, path: string): boolean {
  const rules: { allow: boolean; pattern: string }[] = [];
  let applies = false;
  let readingAgents = false;
  for (const raw of robots.split(/\r?\n/)) {
    const line = raw.replace(/#.*/, '').trim();
    const at = line.indexOf(':');
    if (at < 0) continue;
    const key = line.slice(0, at).trim().toLowerCase();
    const value = line.slice(at + 1).trim();
    if (key === 'user-agent') {
      if (!readingAgents) applies = false;
      readingAgents = true;
      const agent = value.toLowerCase();
      if (agent === '*' || agent.startsWith('linkdeckpreview')) applies = true;
    } else if (key === 'allow' || key === 'disallow') {
      readingAgents = false;
      if (applies && value) rules.push({ allow: key === 'allow', pattern: value });
    }
  }
  const matches = (pattern: string) => {
    const anchored = pattern.endsWith('$');
    const source = (anchored ? pattern.slice(0, -1) : pattern)
      .split('*')
      .map(s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
      .join('.*');
    return new RegExp(`^${source}${anchored ? '$' : ''}`).test(path);
  };
  const best = rules
    .filter(r => matches(r.pattern))
    .sort((a, b) => b.pattern.length - a.pattern.length || Number(b.allow) - Number(a.allow))[0];
  return best?.allow ?? true;
}

const robotsCache = new Map<string, Promise<string>>();
const nextSlot = new Map<string, number>();

async function politely(url: URL): Promise<void> {
  const now = Date.now();
  const slot = Math.max(now, nextSlot.get(url.host) ?? 0);
  nextSlot.set(url.host, slot + HOST_INTERVAL_MS);
  if (slot > now) await new Promise(r => setTimeout(r, slot - now));

  let robots = robotsCache.get(url.origin);
  if (!robots) {
    robots = fetchPublic(new URL('/robots.txt', url), 'text/plain', 1_000_000).then(
      r => (r.status === 200 ? r.body.toString('utf8') : ''),
      () => ''
    );
    robotsCache.set(url.origin, robots);
  }
  if (!robotsAllows(await robots, url.pathname + url.search)) {
    throw new PreviewError(`${url.hostname} asks automated tools not to read this page.`);
  }
}

const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };
const decode = (s: string) =>
  s.replace(/&(#x?[0-9a-f]+|\w+);/gi, (whole, code: string) => {
    if (code[0] !== '#') return ENTITIES[code.toLowerCase()] ?? whole;
    const point = code[1].toLowerCase() === 'x' ? parseInt(code.slice(2), 16) : parseInt(code.slice(1), 10);
    return point > 0 && point <= 0x10ffff ? String.fromCodePoint(point) : whole;
  });

export interface PageMetadata {
  title?: string;
  description?: string;
  image?: string;
  creator?: string;
}

export function readMetadata(html: string, base: string): PageMetadata {
  const meta = new Map<string, string>();
  for (const [tag] of html.matchAll(/<meta\s[^>]*>/gi)) {
    const get = (name: string) => tag.match(new RegExp(`\\s${name}\\s*=\\s*("([^"]*)"|'([^']*)')`, 'i'))?.slice(2).find(Boolean);
    const key = (get('property') ?? get('name'))?.toLowerCase();
    const content = get('content');
    if (key && content && !meta.has(key)) meta.set(key, decode(content).trim());
  }
  const first = (...keys: string[]) => keys.map(k => meta.get(k)).find(Boolean);
  const image = first('og:image:secure_url', 'og:image', 'twitter:image', 'twitter:image:src');
  let imageUrl: string | undefined;
  try {
    if (image) imageUrl = new URL(image, base).href;
  } catch {
    // Malformed image address: treat it as missing
  }
  return {
    title: first('og:title', 'twitter:title') ?? decode(html.match(/<title[^>]*>([^<]*)/i)?.[1] ?? '').trim() ?? undefined,
    description: first('og:description', 'description', 'twitter:description')?.slice(0, 500),
    image: imageUrl,
    creator: first('author', 'article:author', 'twitter:creator')
  };
}

async function page(raw: string): Promise<PageMetadata> {
  const url = checkUrl(raw);
  await politely(url);
  const res = await fetchPublic(url, 'text/html', HTML_LIMIT);
  if (res.status === 401 || res.status === 403 || res.status === 429 || (res.status === 202 && res.body.length < 5000)) {
    throw new PreviewError(`${url.hostname} does not allow automated previews.`);
  }
  if (res.status !== 200) throw new PreviewError(`${url.hostname} answered with status ${res.status}.`);
  return readMetadata(res.body.toString('utf8'), res.url.href);
}

async function handle(req: IncomingMessage, res: ServerResponse): Promise<void> {
  const send = (status: number, type: string, body: Buffer | string) => {
    res.writeHead(status, {
      'content-type': type,
      'cache-control': 'no-store',
      'x-content-type-options': 'nosniff',
      'content-security-policy': "default-src 'none'"
    });
    res.end(body);
  };
  const json = (status: number, data: object) => send(status, 'application/json', JSON.stringify(data));

  // Other sites cannot send this header without a CORS preflight, which is never answered.
  if (req.method !== 'GET' || req.headers['x-linkdeck'] !== '1') return json(403, { error: 'Not allowed' });
  const params = new URL(req.url ?? '/', 'http://localhost');
  const target = params.searchParams.get('url') ?? '';
  try {
    if (params.pathname === '/page') return json(200, await page(target));
    if (params.pathname === '/image') {
      const image = await fetchPublic(checkUrl(target), 'image/*', IMAGE_LIMIT);
      if (image.status !== 200 || !/^image\/(png|jpe?g|webp|gif|avif)\b/.test(image.type)) {
        throw new PreviewError('That address is not an image.');
      }
      return send(200, image.type, image.body);
    }
    json(404, { error: 'Not found' });
  } catch (error) {
    json(502, { error: error instanceof PreviewError ? error.message : 'The site could not be reached.' });
  }
}

export function previewPlugin(): Plugin {
  const path = '/__linkdeck';
  return {
    name: 'linkdeck-preview',
    configureServer: server => void server.middlewares.use(path, handle),
    configurePreviewServer: server => void server.middlewares.use(path, handle)
  };
}
