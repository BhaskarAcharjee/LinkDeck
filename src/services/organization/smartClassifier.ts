import type {
  Collection,
  LinkType,
  Project,
  ProjectPurpose,
  QuickSiteCategory
} from '../../core/types';
import { detectService } from '../routing/serviceRegistry';
import { UrlNormalizer } from '../routing/urlNormalizer';
import { NetscapeParser } from '../import-export/netscapeParser';

export interface SmartSuggestion {
  title: string;
  domain: string;
  faviconUrl: string;
  serviceId?: string;
  serviceName?: string;
  suggestedType: LinkType | 'project_resource';
  suggestedCategory: QuickSiteCategory;
  suggestedCollectionId?: string;
  suggestedCollectionReason?: string;
  suggestedProjectId?: string;
  suggestedProjectPurpose?: ProjectPurpose;
  suggestedProjectReason?: string;
  confidence: 'high' | 'medium' | 'unsorted';
}

interface LearnedRule {
  domain: string;
  type: LinkType | 'project_resource';
  category?: QuickSiteCategory;
  collectionId?: string;
  projectId?: string;
  purpose?: ProjectPurpose;
  updatedAt: number;
}

const LEARNED_RULES_KEY = 'linkdeck_learned_rules_v1';

export class SmartClassifier {
  static getLearnedRules(): Record<string, LearnedRule> {
    try {
      if (typeof localStorage === 'undefined') return {};
      const raw = localStorage.getItem(LEARNED_RULES_KEY);
      return raw ? JSON.parse(raw) : {};
    } catch {
      return {};
    }
  }

  /**
   * Remembers manual corrections by domain so future adds suggest the user's preferred destination.
   */
  static recordCorrection(url: string, choice: {
    type: LinkType | 'project_resource';
    category?: QuickSiteCategory;
    collectionId?: string;
    projectId?: string;
    purpose?: ProjectPurpose;
  }): void {
    const domain = UrlNormalizer.getDomain(url).toLowerCase();
    if (!domain) return;
    try {
      if (typeof localStorage === 'undefined') return;
      const rules = this.getLearnedRules();
      rules[domain] = {
        domain,
        ...choice,
        updatedAt: Date.now()
      };
      localStorage.setItem(LEARNED_RULES_KEY, JSON.stringify(rules));
    } catch {
      // Ignore storage errors
    }
  }

  static inferProjectPurpose(url: string, title = ''): ProjectPurpose {
    const lower = `${url} ${title}`.toLowerCase();
    if (lower.includes('crashlytics') || lower.includes('analytics.google') || lower.includes('clarity.microsoft') || lower.includes('search-console')) {
      return 'analytics';
    }
    if (lower.includes('admob') || lower.includes('revenuecat') || lower.includes('razorpay') || lower.includes('payment')) {
      return 'monetization';
    }
    if (lower.includes('play.google.com/console') || lower.includes('seller.samsungapps') || lower.includes('formatter')) {
      return 'publishing';
    }
    if (lower.includes('firebase') || lower.includes('supabase') || lower.includes('cloud.mongodb') || lower.includes('console.cloud.google') || lower.includes('render.com') || lower.includes('railway.app') || lower.includes('vercel.com') || lower.includes('sanity.io')) {
      return 'backend';
    }
    if (lower.includes('figma.com') || lower.includes('canva.com')) {
      return 'design';
    }
    if (lower.includes('github.com') || lower.includes('gitlab.com')) {
      return 'development';
    }
    if (lower.includes('docs') || lower.includes('privacy') || lower.includes('guide') || lower.includes('support.google')) {
      return 'documentation';
    }
    if (lower.includes('blogspot') || lower.includes('.xyz') || lower.includes('corvas.in')) {
      return 'website';
    }
    return 'other';
  }

  /**
   * Analyzes a URL + existing Projects/Collections + learned preferences to produce
   * a compact, accurate suggestion with zero mandatory manual fields.
   */
  static suggest(
    rawUrl: string,
    projects: Project[],
    collections: Collection[],
    rawTitle = ''
  ): SmartSuggestion {
    const domain = UrlNormalizer.getDomain(rawUrl);
    const faviconUrl = UrlNormalizer.getFaviconUrl(rawUrl, 64);
    const service = detectService(rawUrl);
    const parsed = NetscapeParser.classifyItem(rawUrl, rawTitle, []);
    const lowerUrl = rawUrl.toLowerCase();
    const lowerCombined = `${rawUrl} ${rawTitle}`.toLowerCase();

    // 1. Check learned user rule first
    const learned = domain ? this.getLearnedRules()[domain.toLowerCase()] : undefined;

    // 2. Match against existing projects using slug, name, and hyphenated/compact variants
    let matchedProject: Project | undefined;
    let projectReason: string | undefined;

    for (const proj of projects) {
      const nameToken = proj.name.toLowerCase();
      const compactToken = nameToken.replace(/[^a-z0-9]/g, '');
      const slugToken = proj.slug.toLowerCase();

      if (
        lowerCombined.includes(slugToken) ||
        lowerCombined.includes(nameToken) ||
        (compactToken.length >= 4 && lowerCombined.includes(compactToken))
      ) {
        matchedProject = proj;
        projectReason = `Matched project "${proj.name}" in URL`;
        break;
      }
    }

    // 3. Determine suggested type & purpose
    let suggestedType: LinkType | 'project_resource' = parsed.suggestedType;
    let suggestedPurpose: ProjectPurpose | undefined = undefined;

    if (matchedProject) {
      suggestedType = 'project_resource';
      suggestedPurpose = this.inferProjectPurpose(rawUrl, rawTitle);
    } else if (
      lowerUrl.includes('console.firebase.google.com/u/') && lowerUrl.includes('/project/')
    ) {
      suggestedPurpose = 'backend';
      if (lowerUrl.includes('crashlytics')) suggestedPurpose = 'analytics';
    }

    // 4. Match existing collection by domain / service / keyword heuristics (or leave undefined -> Unsorted)
    let matchedCollection: Collection | undefined;
    let collectionReason: string | undefined;

    const findColByKeywords = (keywords: string[]) =>
      collections.find(c => keywords.some(k => c.name.toLowerCase().includes(k) || c.slug.toLowerCase().includes(k)));

    if (suggestedType === 'article') {
      matchedCollection = findColByKeywords(['learning', 'tutorial', 'article', 'paper', 'research']);
      if (matchedCollection) collectionReason = 'Matched reading / learning folder';
    } else if (service) {
      if (service.category === 'ai') {
        matchedCollection = findColByKeywords(['ai', 'machine learning', 'assistant']);
      } else if (service.category === 'design') {
        matchedCollection = findColByKeywords(['design', 'asset', 'ui', 'icon']);
      } else if (service.category === 'developer') {
        matchedCollection = findColByKeywords(['android', 'development', 'code', 'dev']);
      } else if (service.category === 'cloud' || service.category === 'monetization' || service.category === 'analytics') {
        matchedCollection = findColByKeywords(['cloud', 'console', 'backend', 'monetization', 'analytics']);
      } else if (service.category === 'finance') {
        matchedCollection = findColByKeywords(['finance', 'crypto']);
      } else if (service.category === 'shopping') {
        matchedCollection = findColByKeywords(['shopping']);
      }
      if (matchedCollection) {
        collectionReason = `Matched ${service.name} category`;
      }
    } else if (
      lowerUrl.includes('compose') ||
      lowerUrl.includes('android') ||
      lowerUrl.includes('kotlin') ||
      lowerUrl.includes('stackoverflow') ||
      lowerUrl.includes('mvnrepository')
    ) {
      matchedCollection = findColByKeywords(['android', 'development']);
      if (matchedCollection) collectionReason = 'Matched Android / Development topic';
    } else if (
      lowerUrl.includes('icon') ||
      lowerUrl.includes('svg') ||
      lowerUrl.includes('color') ||
      lowerUrl.includes('font') ||
      lowerUrl.includes('css') ||
      lowerUrl.includes('figma') ||
      lowerUrl.includes('design')
    ) {
      matchedCollection = findColByKeywords(['design', 'icon', 'ui', 'asset']);
      if (matchedCollection) collectionReason = 'Matched Design & Assets topic';
    }

    // Apply learned overrides when still valid
    const finalCollectionId =
      learned?.collectionId && collections.some(c => c.id === learned.collectionId)
        ? learned.collectionId
        : matchedCollection?.id;
    const finalProjectId =
      learned?.projectId && projects.some(p => p.id === learned.projectId)
        ? learned.projectId
        : matchedProject?.id;

    if (learned && finalCollectionId === learned.collectionId && finalCollectionId) {
      collectionReason = 'Remembered from your previous choice';
    }
    if (learned && finalProjectId === learned.projectId && finalProjectId) {
      projectReason = 'Remembered from your previous choice';
    }

    const finalType = learned?.type || suggestedType;
    const finalCategory = learned?.category || parsed.category || 'utilities';

    const confidence: SmartSuggestion['confidence'] =
      finalProjectId || service || finalType === 'article' || finalCollectionId
        ? service || finalProjectId
          ? 'high'
          : 'medium'
        : 'unsorted';

    return {
      title: parsed.title,
      domain,
      faviconUrl,
      serviceId: service?.id,
      serviceName: service?.name,
      suggestedType: finalType,
      suggestedCategory: finalCategory,
      suggestedCollectionId: finalCollectionId,
      suggestedCollectionReason: collectionReason,
      suggestedProjectId: finalProjectId,
      suggestedProjectPurpose: finalProjectId ? learned?.purpose || suggestedPurpose || this.inferProjectPurpose(rawUrl, rawTitle) : undefined,
      suggestedProjectReason: projectReason,
      confidence
    };
  }
}
