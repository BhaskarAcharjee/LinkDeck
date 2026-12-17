import type { QuickSiteCategory } from './types';

export interface LaunchpadCategoryMeta {
  id: QuickSiteCategory;
  label: string;
  shortLabel: string;
  description: string;
  accentColor: string;
}

/**
 * Canonical launchpad categories for Quick Links.
 * Merges closely related categories when displayed on the homepage
 * so there are no awkward 1-2 item orphan sections.
 */
export const LAUNCHPAD_CATEGORIES: LaunchpadCategoryMeta[] = [
  {
    id: 'ai',
    label: 'AI & Assistants',
    shortLabel: 'AI',
    description: 'ChatGPT, Gemini, Claude, AI Studio & LLM tools',
    accentColor: '#10A37F'
  },
  {
    id: 'google',
    label: 'Google Workspace',
    shortLabel: 'Google',
    description: 'Gmail, Drive, Photos, Calendar, Sheets, YouTube & Docs',
    accentColor: '#4285F4'
  },
  {
    id: 'development',
    label: 'Development',
    shortLabel: 'Dev',
    description: 'GitHub, Play Console, Firebase, Cloud, Hosting & Practice',
    accentColor: '#06B6D4'
  },
  {
    id: 'design',
    label: 'Design & Creativity',
    shortLabel: 'Design',
    description: 'Canva, Figma, Stitch & Image/UI tools',
    accentColor: '#A855F7'
  },
  {
    id: 'social',
    label: 'Social & Communication',
    shortLabel: 'Social',
    description: 'LinkedIn, Discord, X, Telegram, Reddit & Messaging',
    accentColor: '#3B82F6'
  },
  {
    id: 'shopping',
    label: 'Shopping & Finance',
    shortLabel: 'Finance',
    description: 'Amazon, Flipkart, Crypto & Payments',
    accentColor: '#F59E0B'
  },
  {
    id: 'utilities',
    label: 'Productivity & Utilities',
    shortLabel: 'Utilities',
    description: 'Notion, Research, Travel & Everyday Tools',
    accentColor: '#10B981'
  }
];

/**
 * Maps legacy or granular QuickSiteCategory values into the primary display groups
 * while still allowing exact category assignment when editing.
 */
export function normalizeDisplayCategory(cat: QuickSiteCategory): QuickSiteCategory {
  if (cat === 'media') return 'google';
  if (cat === 'communication') return 'social';
  if (cat === 'finance') return 'shopping';
  if (cat === 'productivity') return 'utilities';
  return cat;
}

export function getCategoryMeta(cat: QuickSiteCategory): LaunchpadCategoryMeta {
  const normalized = normalizeDisplayCategory(cat);
  return (
    LAUNCHPAD_CATEGORIES.find(c => c.id === normalized) ||
    LAUNCHPAD_CATEGORIES[LAUNCHPAD_CATEGORIES.length - 1]
  );
}
