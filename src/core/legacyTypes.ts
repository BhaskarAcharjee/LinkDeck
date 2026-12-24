/**
 * Pre-v4 record shapes. These only describe what older databases and JSON
 * backups contain, so the migration can read them. App code uses ../types.
 */
import type { ProjectPurpose, ProjectStage, QuickSiteCategory, ReadingStatus } from './types';

export interface LegacyBookmark {
  id: string;
  title: string;
  url: string;
  cleanUrl: string;
  domain: string;
  favicon?: string;
  description?: string;
  projectId?: string;
  projectStage?: ProjectStage;
  collectionId?: string;
  accountProfileId?: string; // ID of AccountProfile, or 'default', or 'ask'
  tags: string[];
  notes?: string;
  isFavorite: boolean;
  isPinned: boolean;
  isArchived: boolean;
  openCount: number;
  lastOpenedAt?: number;
  createdAt: number;
  updatedAt: number;
  sortOrder: number;
  linkHealth?: 'healthy' | 'redirected' | 'unknown' | 'error';
}

export interface LegacyQuickSite {
  id: string;
  serviceId?: string;
  title: string;
  shortLabel?: string;
  url: string;
  cleanUrl: string;
  domain: string;
  icon?: string;
  customIcon?: string;
  category: QuickSiteCategory;
  accountProfileId?: string; // ID of AccountProfile, or 'default', or 'ask'
  isPinned: boolean;
  isHidden: boolean;
  openCount: number;
  lastOpenedAt?: number;
  customColor?: string;
  sortOrder: number;
  createdAt: number;
  updatedAt: number;
}

export interface LegacyArticle {
  id: string;
  title: string;
  url: string;
  cleanUrl: string;
  domain: string;
  source?: string;
  favicon?: string;
  thumbnail?: string;
  excerpt?: string;
  collectionId?: string;
  tags: string[];
  readingStatus: ReadingStatus;
  isFavorite: boolean;
  estimatedReadingTime?: number; // in minutes
  savedAt: number;
  updatedAt: number;
  readAt?: number;
}

export interface LegacyProjectResource {
  id: string;
  bookmarkId: string;
  projectId: string;
  purpose: ProjectPurpose;
  customGroup?: string;
  isPinned?: boolean;
  sortOrder: number;
  createdAt: number;
}
