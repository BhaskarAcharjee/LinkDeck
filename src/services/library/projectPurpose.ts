import type { ProjectItem, ProjectPurpose, ProjectStage } from '../../core/types';

export const PURPOSE_LABELS: Record<ProjectPurpose, string> = {
  development: 'Development',
  backend: 'Backend',
  analytics: 'Analytics',
  monetization: 'Monetization',
  publishing: 'Publishing',
  design: 'Design',
  website: 'Website',
  documentation: 'Documentation',
  other: 'Other'
};

export const PURPOSES = Object.keys(PURPOSE_LABELS) as ProjectPurpose[];

export function normalizeProjectPurpose(stage?: ProjectStage): ProjectPurpose {
  if (!stage) return 'other';
  if (stage === 'distribution') return 'publishing';
  if (stage === 'web') return 'website';
  return stage in PURPOSE_LABELS ? stage : 'other';
}

/** The heading an association is listed under inside its project. */
export function groupLabel(link: Pick<ProjectItem, 'purpose' | 'customGroup'>): string {
  return link.customGroup?.trim() || PURPOSE_LABELS[link.purpose] || PURPOSE_LABELS.other;
}
