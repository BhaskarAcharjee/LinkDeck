import type { ItemType } from '../../core/types';
import { UrlNormalizer } from '../routing/urlNormalizer';

const KEY = 'linkdeck_learned_rules_v2';

export interface LearnedRule {
  type?: ItemType;
  collectionId?: string;
  updatedAt: number;
}

/** The user's last choice per domain. */
export type LearnedRules = Record<string, LearnedRule>;

export function getLearnedRules(): LearnedRules {
  try {
    return JSON.parse(localStorage.getItem(KEY) || '{}');
  } catch {
    return {}; // No storage (tests, private mode) or unreadable data
  }
}

export function saveLearnedRules(rules: LearnedRules): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(rules));
  } catch {
    // Suggestions still work without memory
  }
}

export function rememberChoice(url: string, choice: Omit<LearnedRule, 'updatedAt'>): void {
  const domain = UrlNormalizer.getDomain(url).toLowerCase();
  if (domain) saveLearnedRules({ ...getLearnedRules(), [domain]: { ...choice, updatedAt: Date.now() } });
}
