import { db } from '../../core/db/database';
import type { DesignPlatform, LibraryItem } from '../../core/types';
import { detectDesign, parseDesignTitle } from '../design/platforms';

export interface LinkMetadata {
  title?: string;
  description?: string;
  image?: string;
  creator?: string;
}

const MAX_WIDTH = 960;

async function helper(kind: 'page' | 'image', url: string): Promise<Response | undefined> {
  try {
    const res = await fetch(`/__linkdeck/${kind}?url=${encodeURIComponent(url)}`, { headers: { 'x-linkdeck': '1' } });
    // A static host answers unknown paths with index.html: no helper there.
    const type = res.headers.get('content-type') || '';
    return type.includes('text/html') || res.status === 404 ? undefined : res;
  } catch {
    return undefined;
  }
}

/** Figma publishes oEmbed for any site to read, so it works without the local helper. */
async function figmaMetadata(url: string): Promise<LinkMetadata | undefined> {
  try {
    const res = await fetch(`https://www.figma.com/api/oembed?url=${encodeURIComponent(url)}`, { credentials: 'omit' });
    if (!res.ok) return undefined;
    const data = await res.json();
    return { title: data.title, image: data.thumbnail_url, creator: data.author_name };
  } catch {
    return undefined;
  }
}

/** Reads public metadata for a link. Throws with a readable reason when it cannot. */
export async function fetchMetadata(url: string): Promise<LinkMetadata> {
  const platform = detectDesign(url)?.platform;
  if (platform === 'figma') {
    const figma = await figmaMetadata(url);
    if (figma?.image) return figma;
  }
  const res = await helper('page', url);
  if (!res) throw new Error('Automatic previews need the local app. Use the Save to LinkDeck button, or add an image.');
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'The page could not be read.');
  const { title, creator } = parseDesignTitle(data.title || '', platform);
  return { ...data, title: title || undefined, creator: creator ?? data.creator };
}

export function isRemoteImage(value: string | undefined): value is string {
  return !!value && /^https:\/\//i.test(value);
}

/** Shrinks an image to a size suited to the gallery, so the library stays small. */
export async function compressImage(
  blob: Blob,
  maxWidth = MAX_WIDTH
): Promise<{ dataUrl: string; width: number; height: number }> {
  const bitmap = await createImageBitmap(blob);
  const scale = Math.min(1, maxWidth / bitmap.width);
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale);
  // A full-page screenshot can be very tall. Keep the top of it.
  canvas.height = Math.min(Math.round(bitmap.height * scale), maxWidth * 2);
  const context = canvas.getContext('2d');
  if (!context) throw new Error('This browser cannot process images.');
  context.drawImage(bitmap, 0, 0, canvas.width, Math.round(bitmap.height * scale));
  bitmap.close();
  return { dataUrl: canvas.toDataURL('image/webp', 0.82), width: canvas.width, height: canvas.height };
}

async function downloadImage(url: string): Promise<Blob | undefined> {
  const viaHelper = await helper('image', url);
  if (viaHelper?.ok) return viaHelper.blob();
  try {
    const direct = await fetch(url, { credentials: 'omit', referrerPolicy: 'no-referrer' });
    if (direct.ok && direct.headers.get('content-type')?.startsWith('image/')) return await direct.blob();
  } catch {
    // The site does not share its images with other origins
  }
  return undefined;
}

async function storePreview(id: string, blob: Blob, sourceUrl?: string): Promise<void> {
  const image = await compressImage(blob);
  await db.previews.put({ id, ...image, sourceUrl, updatedAt: Date.now() });
}

async function patchDesign(id: string, changes: Partial<NonNullable<LibraryItem['design']>>): Promise<void> {
  const item = await db.items.get(id);
  if (!item?.design) return;
  await db.items.update(id, { design: { ...item.design, previewCheckedAt: Date.now(), ...changes } });
}

/** Uses an address as the thumbnail, cached locally when the site lets us read it. */
export async function setPreviewFromUrl(id: string, url: string, status: 'ok' | 'manual' = 'manual'): Promise<boolean> {
  if (!isRemoteImage(url)) throw new Error('Enter an https image address.');
  const blob = await downloadImage(url);
  if (blob) await storePreview(id, blob, url);
  else await db.previews.delete(id);
  await patchDesign(id, { previewUrl: url, previewStatus: status, previewError: undefined });
  return !!blob;
}

export async function setPreviewFromFile(id: string, file: Blob): Promise<void> {
  if (!file.type.startsWith('image/')) throw new Error('Choose an image file.');
  await storePreview(id, file);
  await patchDesign(id, { previewUrl: undefined, previewStatus: 'manual', previewError: undefined });
}

/** Fetches metadata and a thumbnail once. The outcome is saved so it is not retried on every visit. */
export async function refreshPreview(id: string): Promise<{ ok: boolean; error?: string }> {
  const item = await db.items.get(id);
  if (!item?.design) return { ok: false };
  try {
    const meta = await fetchMetadata(item.url);
    const latest = await db.items.get(id);
    if (!latest?.design) return { ok: false };
    await db.items.update(id, {
      description: latest.description || meta.description,
      design: { ...latest.design, creator: latest.design.creator || meta.creator }
    });
    if (!isRemoteImage(meta.image)) throw new Error('The page has no preview image.');
    await setPreviewFromUrl(id, meta.image, 'ok');
    return { ok: true };
  } catch (error) {
    const message = error instanceof Error ? error.message : 'The page could not be read.';
    await patchDesign(id, { previewStatus: 'failed', previewError: message });
    return { ok: false, error: message };
  }
}

export interface SavedPage {
  url: string;
  title?: string;
  description?: string;
  image?: string;
  creator?: string;
  platform?: DesignPlatform;
}

/**
 * The "Save to LinkDeck" bookmarklet. It runs in your browser on a page you are
 * already looking at, reads its share tags, and passes them in the URL
 * fragment, which browsers never send to a server.
 */
export function bookmarkletCode(origin: string): string {
  const script = `(()=>{const m=k=>(document.querySelector('meta[property="'+k+'"],meta[name="'+k+'"]')||{}).content||'';const d={url:location.href,title:document.title,description:(m('og:description')||m('description')).slice(0,500),image:m('og:image'),creator:m('author')};window.open(${JSON.stringify(origin)}+'/#save='+encodeURIComponent(JSON.stringify(d)),'_blank')})()`;
  return `javascript:${encodeURIComponent(script)}`;
}

export function readSavedPage(hash: string): SavedPage | undefined {
  const match = hash.match(/^#save=(.+)$/);
  if (!match) return undefined;
  try {
    const data = JSON.parse(decodeURIComponent(match[1]));
    if (typeof data.url !== 'string' || !/^https?:\/\//i.test(data.url)) return undefined;
    const text = (v: unknown, max: number) => (typeof v === 'string' && v.trim() ? v.trim().slice(0, max) : undefined);
    const platform = detectDesign(data.url)?.platform;
    const parsed = parseDesignTitle(text(data.title, 300) ?? '', platform);
    const image = text(data.image, 2000);
    return {
      url: data.url,
      title: parsed.title || undefined,
      creator: parsed.creator ?? text(data.creator, 120),
      description: text(data.description, 500),
      image: isRemoteImage(image) ? image : undefined,
      platform
    };
  } catch {
    return undefined;
  }
}
