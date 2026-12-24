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

export type ReadingStatus = 'unread' | 'reading' | 'read' | 'archived';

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

export interface ResolvedLaunchResult {
  targetUrl: string;
  resolvedUrl: string;
  service?: ServiceDefinition;
  account?: AccountProfile;
  strategyApplied: RoutingStrategy;
  routingExplanation: string;
  confidence: 'high' | 'fallback' | 'direct';
}

export interface UndoAction {
  id: string;
  description: string;
  executeUndo: () => Promise<void>;
  timestamp: number;
}


// ---------------------------------------------------------------------------
// Library model (v4)
//
//   Collection 1 ── * LibraryItem * ── * Project   (through ProjectItem)
//
// Collections say where an item lives. Projects say what it relates to.
// A design reference is a bookmark with `design` metadata, not a fourth type.
// ---------------------------------------------------------------------------

export type ItemType = 'quick_link' | 'bookmark' | 'article';

export type DesignPlatform = 'dribbble' | 'behance' | 'figma' | 'other';

export interface DesignReferenceMeta {
  platform: DesignPlatform;
  creator?: string;
  /** Remote image address. The cached copy lives in the previews table. */
  previewUrl?: string;
  /** Last extraction result. Absent means it was never attempted. */
  previewStatus?: 'ok' | 'failed' | 'manual';
  previewError?: string;
  previewCheckedAt?: number;
  lastViewedAt?: number;
}

export interface LibraryItem {
  id: string;
  type: ItemType;
  title: string;
  url: string;
  cleanUrl: string;
  /** Canonical form of the URL, indexed for duplicate checks. */
  urlKey: string;
  domain: string;
  favicon?: string;
  shortLabel?: string;
  description?: string;
  notes?: string;
  /** The one primary collection. Undefined means Unsorted. */
  collectionId?: string;
  tags: string[];
  accountProfileId?: string; // AccountProfile id, or 'default', or 'ask'
  isPinned: boolean;
  isFavorite: boolean;
  isArchived: boolean;
  /** Quick Links only: kept in the library but left off the launcher. */
  isHidden: boolean;
  openCount: number;
  lastOpenedAt?: number;
  sortOrder: number;
  createdAt: number;
  updatedAt: number;
  linkHealth?: 'healthy' | 'redirected' | 'unknown' | 'error';

  // Quick Link details
  serviceId?: string;
  launcherCategory?: QuickSiteCategory;
  customIcon?: string;
  customColor?: string;

  // Article details
  readingStatus?: ReadingStatus;
  estimatedReadingTime?: number;
  readAt?: number;
  source?: string;
  thumbnail?: string;

  // Design reference details (bookmarks)
  design?: DesignReferenceMeta;

  /** Fields from an older record that have no place in this model. */
  legacy?: Record<string, unknown>;
}

export interface ProjectItem {
  id: string;
  projectId: string;
  itemId: string;
  purpose: ProjectPurpose;
  customGroup?: string;
  /** Notes about this item that only matter inside this project. */
  notes?: string;
  isPinned?: boolean;
  sortOrder: number;
  createdAt: number;
}

export interface Project {
  id: string;
  name: string;
  slug: string;
  description?: string;
  color: string;
  icon?: string;
  /** Data URL or https address. */
  coverImage?: string;
  notes?: string;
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

export interface ItemPreview {
  id: string; // the LibraryItem id
  dataUrl: string;
  width?: number;
  height?: number;
  sourceUrl?: string;
  updatedAt: number;
}

export interface LibrarySnapshot {
  id: string;
  reason: string;
  createdAt: number;
  counts: { items: number; collections: number; projects: number };
  json: string;
}

export type SortKey = 'manual' | 'recent' | 'opened' | 'title' | 'most_used' | 'domain';

export interface ViewPreference {
  sort?: SortKey;
  layout?: string;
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
  viewPrefs?: Record<string, ViewPreference>;
  /** Where icons for unknown sites come from. 'google' sends each site's domain to Google. */
  siteIcons?: 'site' | 'google' | 'off';
}

/** Everything a complete backup carries. */
export interface LibraryData {
  items: LibraryItem[];
  collections: Collection[];
  projects: Project[];
  projectItems: ProjectItem[];
  accountProfiles: AccountProfile[];
  previews: ItemPreview[];
  settings?: AppSettings;
}
