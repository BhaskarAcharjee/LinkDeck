import type {
  Collection,
  DesignPlatform,
  ItemType,
  LibraryItem,
  Project,
  ProjectItem,
  ProjectPurpose
} from '../../core/types';
import { detectDesign, titleFromDesignUrl } from '../design/platforms';
import { NetscapeParser } from '../import-export/netscapeParser';
import { detectService } from '../routing/serviceRegistry';
import { UrlNormalizer } from '../routing/urlNormalizer';
import type { LearnedRules } from './learnedRules';

export interface Suggestion {
  type: ItemType;
  title: string;
  design?: { platform: DesignPlatform };
  collectionId?: string;
  collectionReason?: string;
  projects: { projectId: string; purpose: ProjectPurpose; reason: string }[];
  tags: string[];
  /** Low means nothing pointed anywhere: the item goes to Unsorted. */
  confidence: 'high' | 'medium' | 'low';
}

export interface SuggestionContext {
  projects: Project[];
  collections: Collection[];
  items?: LibraryItem[];
  projectItems?: ProjectItem[];
  learnedRules?: LearnedRules;
}

/** Words that appear in most addresses and titles and so say nothing about the topic. */
const STOP_WORDS = new Set(
  ('the and for with from app apps mobile web site website design designs ui ux uiux kit best free online page home http https www com ' +
    'shots gallery file files your you how what why new case study project projects dashboard index html source search').split(' ')
);

function words(text: string): string[] {
  let decoded = text;
  try {
    decoded = decodeURIComponent(text);
  } catch {
    // Not encoded
  }
  return [...new Set(decoded.toLowerCase().match(/[a-z][a-z0-9]{2,}/g) || [])].filter(w => !STOP_WORDS.has(w));
}

export function inferPurpose(url: string, title = ''): ProjectPurpose {
  const text = `${url} ${title}`.toLowerCase();
  const has = (...needles: string[]) => needles.some(n => text.includes(n));
  if (has('crashlytics', 'analytics.google', 'clarity.microsoft', 'search-console')) return 'analytics';
  if (has('admob', 'revenuecat', 'razorpay', 'payment')) return 'monetization';
  if (has('play.google.com/console', 'seller.samsungapps', 'appstoreconnect')) return 'publishing';
  if (has('firebase', 'supabase', 'cloud.mongodb', 'console.cloud.google', 'render.com', 'railway.app', 'vercel.com', 'sanity.io')) {
    return 'backend';
  }
  if (detectDesign(url) || has('canva.com')) return 'design';
  if (has('github.com', 'gitlab.com')) return 'development';
  if (has('docs', 'privacy', 'guide', 'support.google')) return 'documentation';
  return 'other';
}

/** Matches a project name as a whole word, so "Bus" does not match "business". */
function mentions(text: string, project: Project): boolean {
  const compact = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '');
  const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const names = new Set([project.name.toLowerCase(), project.slug.toLowerCase(), compact(project.name)]);
  return [...names].some(
    n => compact(n).length >= 3 && new RegExp(`(^|[^a-z0-9])${escape(n)}([^a-z0-9]|$)`).test(text)
  );
}

function collectionFor(keywords: string[], collections: Collection[]): Collection | undefined {
  for (const k of keywords) {
    const match = collections.find(c => new RegExp(`\\b${k}`, 'i').test(c.name));
    if (match) return match;
  }
  return undefined;
}

const SERVICE_FOLDERS: Record<string, string[]> = {
  ai: ['ai\\b', 'machine learning', 'assistant'],
  design: ['design', 'assets?\\b'],
  developer: ['development', 'code\\b', 'dev\\b'],
  cloud: ['cloud', 'console', 'backend'],
  analytics: ['analytics', 'growth', 'cloud'],
  monetization: ['monetization', 'ads\\b', 'cloud'],
  finance: ['finance', 'crypto'],
  shopping: ['shopping'],
  social: ['social'],
  media: ['media', 'entertainment', 'google'],
  productivity: ['google', 'productivity']
};

/**
 * Proposes where a new link belongs, from its address, its title, and how
 * similar items are already organized. Every part is only a suggestion.
 */
export function suggest(url: string, title: string, context: SuggestionContext): Suggestion {
  const { projects, collections, items = [], projectItems = [] } = context;
  const parsed = NetscapeParser.classifyItem(url, title, []);
  const design = detectDesign(url);
  const domain = UrlNormalizer.getDomain(url).toLowerCase();
  const service = detectService(url);
  const learned = context.learnedRules?.[domain];
  const text = `${url} ${title}`.toLowerCase();
  const isReference = !!design?.isReference;

  const type: ItemType = isReference ? 'bookmark' : (learned?.type ?? parsed.suggestedType);

  // Items in the library about the same thing: shared topic words, weighted by rarity.
  const topic = new Set(words(text));
  topic.delete(domain.split('.')[0]);
  const vocabulary = new Map<string, number>();
  const itemWords = items.map(i => {
    const set = new Set(words(`${i.title} ${i.tags.join(' ')}`));
    set.forEach(w => vocabulary.set(w, (vocabulary.get(w) || 0) + 1));
    return set;
  });
  const similar = items
    .map((item, i) => {
      const shared = [...itemWords[i]].filter(w => topic.has(w));
      const score = shared.reduce((n, w) => n + 1 / Math.log2(2 + vocabulary.get(w)!), 0);
      return { item, shared, score: shared.length >= 2 ? score : 0 };
    })
    .filter(s => s.score > 0 && (!isReference || s.item.design))
    .sort((a, b) => b.score - a.score)
    .slice(0, 6);

  // Projects: named outright first, then projects that hold similar items.
  const suggested = new Map<string, Suggestion['projects'][number]>();
  const purpose = isReference ? 'design' : inferPurpose(url, title);
  for (const p of projects) {
    if (mentions(text, p)) suggested.set(p.id, { projectId: p.id, purpose, reason: 'Named in the link' });
  }
  const named = suggested.size > 0;
  if (!named) {
    for (const s of similar) {
      for (const l of projectItems) {
        if (l.itemId !== s.item.id || suggested.has(l.projectId) || suggested.size >= 3) continue;
        suggested.set(l.projectId, { projectId: l.projectId, purpose, reason: `Similar to "${s.item.title}"` });
      }
    }
  }

  // Collection: the user's own habit, then the topic, then where similar items live.
  let collectionId: string | undefined;
  let collectionReason: string | undefined;
  const choose = (id: string | undefined, reason: string) => {
    if (collectionId || !id || !collections.some(c => c.id === id)) return;
    collectionId = id;
    collectionReason = reason;
  };
  const mostCommon = (ids: (string | undefined)[]) => {
    const counts = new Map<string, number>();
    for (const id of ids) if (id) counts.set(id, (counts.get(id) || 0) + 1);
    return [...counts].sort((a, b) => b[1] - a[1])[0]?.[0];
  };
  choose(learned?.collectionId, `Where you last saved ${domain}`);
  if (isReference) {
    choose(mostCommon(items.filter(i => i.design).map(i => i.collectionId)), 'Where your design references live');
    choose(collectionFor(['inspiration', 'design ref', 'design', 'ui\\b'], collections)?.id, 'Design reference');
  }
  if (type !== 'quick_link' || !service) {
    const sameSite = items.filter(i => i.domain.toLowerCase() === domain && !/google\.com$/.test(domain));
    choose(mostCommon(sameSite.map(i => i.collectionId)), `Where your other ${domain} links are`);
  }
  if (!isReference && similar[0]?.score > 0.8) choose(similar[0].item.collectionId, `Similar to "${similar[0].item.title}"`);
  if (service) {
    const folders = SERVICE_FOLDERS[service.category] ?? (domain.endsWith('google.com') ? ['google'] : []);
    choose(collectionFor(folders, collections)?.id, `Matches ${service.name}`);
  }
  if (/compose|android|kotlin|mvnrepository/.test(text)) {
    choose(collectionFor(['android', 'app dev', 'mobile', 'development'], collections)?.id, 'Android topic');
  }
  if (/stackoverflow|developer\.|\/docs?\//.test(text)) {
    choose(collectionFor(['development', 'code\\b', 'dev\\b'], collections)?.id, 'Development topic');
  }
  if (/\b(icons?|svg|colou?rs?|fonts?|css|figma|mockups?)\b/.test(text)) {
    choose(collectionFor(['design', 'icons?\\b', 'assets?\\b'], collections)?.id, 'Design topic');
  }
  if (type === 'article') choose(collectionFor(['learning', 'reading', 'tutorial', 'research'], collections)?.id, 'Reading');

  // Tags already in use that the link itself mentions.
  const known = new Set(items.flatMap(i => i.tags));
  const slug = ` ${text.replace(/[^a-z0-9]+/g, ' ')} `;
  const tags = [...known].filter(t => t.length > 2 && slug.includes(` ${t.toLowerCase().replace(/[-_]+/g, ' ')} `)).slice(0, 5);

  return {
    type,
    title: title.trim() ? parsed.title : (titleFromDesignUrl(url) ?? parsed.title),
    design: isReference ? { platform: design!.platform } : undefined,
    collectionId,
    collectionReason,
    projects: [...suggested.values()],
    tags,
    confidence: named || isReference || (service && collectionId) ? 'high' : collectionId || type === 'article' ? 'medium' : 'low'
  };
}

