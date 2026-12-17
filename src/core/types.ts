export type RoutingStrategy =
  | 'DIRECT'
  | 'GOOGLE_AUTHUSER'
  | 'GOOGLE_U_PATH'
  | 'GOOGLE_ACCOUNT_CHOOSER'
  | 'CUSTOM_TRANSFORM';

export type ProjectPurpose =
  | 'development'
  | 'backend'
  | 'analytics'
  | 'monetization'
  | 'publishing'
  | 'design'
  | 'website'
  | 'documentation'
  | 'other';

export type ProjectStage =
  | ProjectPurpose
  | 'distribution'
  | 'web';

export interface ProjectResourceLink {
  id: string;
  bookmarkId: string;
  projectId: string;
  purpose: ProjectPurpose;
  customGroup?: string;
  isPinned?: boolean;
  sortOrder: number;
  createdAt: number;
}

export interface AccountProfile {
  id: string;
  name: string;
  email?: string;
  googleAuthUserIndex: number; // 0, 1, 2, etc. (order of account login)
  avatarColor: string;
  avatarLetter: string;
  provider: 'google' | 'custom';
  isDefault?: boolean;
  notes?: string;
  sortOrder?: number;
  createdAt: number;
}

export interface Bookmark {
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

export interface Project {
  id: string;
  name: string;
  slug: string;
  description?: string;
  color: string;
  icon?: string;
  defaultAccountProfileId?: string;
  customGroups?: string[];
  tags: string[];
  sortOrder: number;
  createdAt: number;
  updatedAt: number;
}

export interface Collection {
  id: string;
  name: string;
  slug: string;
  icon?: string;
  color?: string;
  description?: string;
  parentId?: string;
  isSystem?: boolean;
  sortOrder: number;
  createdAt: number;
}

export type QuickSiteCategory =
  | 'for_you'
  | 'ai'
  | 'development'
  | 'communication'
  | 'google'
  | 'social'
  | 'design'
  | 'media'
  | 'shopping'
  | 'finance'
  | 'productivity'
  | 'utilities';

export interface QuickSite {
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

export type ReadingStatus = 'unread' | 'reading' | 'read' | 'archived';

export interface Article {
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

export type LinkType = 'quick_site' | 'bookmark' | 'article';

export interface ServiceDefinition {
  id: string;
  name: string;
  domains: string[];
  pathPatterns?: RegExp[];
  defaultStrategy: RoutingStrategy;
  iconName: string;
  brandColor: string;
  authuserParamName?: string;
  category: 'developer' | 'cloud' | 'analytics' | 'productivity' | 'design' | 'monetization' | 'ai' | 'social' | 'media' | 'shopping' | 'finance' | 'general';
  docsUrl?: string;
  consoleUrlTemplate?: string;
  svgIcon?: string;
  shortLabel?: string;
}

export interface AppSettings {
  id: string; // 'current'
  theme: 'dark' | 'light' | 'system';
  defaultGoogleAccountProfileId?: string;
  defaultOpenInNewTab: boolean;
  showHealthBadges: boolean;
  compactView: boolean;
  searchIncludeNotes: boolean;
  keyboardShortcutsEnabled: boolean;
  starterPackLoaded: boolean;
  quickAccessLimit?: number;
}

export interface ResolvedLaunchResult {
  targetUrl: string;
  resolvedUrl: string;
  service?: ServiceDefinition;
  account?: AccountProfile;
  strategyApplied: RoutingStrategy;
  routingExplanation: string;
  confidence: 'high' | 'fallback' | 'direct';
}

export interface DuplicateCheckResult {
  isDuplicate: boolean;
  matchType?: 'exact_url' | 'normalized_url' | 'domain_title';
  existingBookmark?: Bookmark;
  similarityScore?: number;
}

export interface UndoAction {
  id: string;
  description: string;
  executeUndo: () => Promise<void>;
  timestamp: number;
}

