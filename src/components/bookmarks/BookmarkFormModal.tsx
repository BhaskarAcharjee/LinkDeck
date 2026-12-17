import React, { useState, useEffect, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  X,
  AlertCircle,
  Layers,
  User,
  Star,
  Pin,
  Check,
  Globe,
  Bookmark as BookmarkIcon,
  BookOpen,
  Sparkles,
  FolderPlus,
  Plus,
  ListPlus,
  FolderTree,
  Rocket
} from 'lucide-react';
import type {
  Bookmark,
  Project,
  Collection,
  AccountProfile,
  ProjectPurpose,
  ProjectResourceLink,
  LinkType,
  QuickSiteCategory
} from '../../core/types';
import { UrlNormalizer } from '../../services/routing/urlNormalizer';
import { detectService } from '../../services/routing/serviceRegistry';
import {
  DuplicateDetector,
  type CrossEntityDuplicateMatch
} from '../../services/routing/duplicateDetector';
import {
  SmartClassifier,
  type SmartSuggestion
} from '../../services/organization/smartClassifier';
import { ServiceIcon } from '../common/ServiceIcon';
import { QuickSiteRepository } from '../../core/repositories/QuickSiteRepository';
import { ArticleRepository } from '../../core/repositories/ArticleRepository';
import { BookmarkRepository } from '../../core/repositories/BookmarkRepository';
import { CollectionRepository } from '../../core/repositories/CollectionRepository';
import { ProjectRepository } from '../../core/repositories/ProjectRepository';
import {
  ProjectResourceRepository,
  normalizeProjectPurpose
} from '../../core/repositories/ProjectResourceRepository';
import { LAUNCHPAD_CATEGORIES } from '../../core/categories';

type FormItemMode = LinkType | 'project_resource';

const PURPOSE_OPTIONS: { id: ProjectPurpose; label: string }[] = [
  { id: 'development', label: 'Development (GitHub, GitLab)' },
  { id: 'backend', label: 'Backend & Cloud (Firebase, GCP, Cloud)' },
  { id: 'publishing', label: 'Publishing & Store (Play Console)' },
  { id: 'analytics', label: 'Analytics & Growth (Clarity, GA, Search)' },
  { id: 'monetization', label: 'Monetization (AdMob, RevenueCat)' },
  { id: 'design', label: 'Design (Figma, Canva, Assets)' },
  { id: 'website', label: 'Website & Landing Page' },
  { id: 'documentation', label: 'Documentation & Policy' },
  { id: 'other', label: 'Other Resource' }
];

interface BookmarkFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (bookmarkData: Partial<Bookmark>) => Promise<void>;
  initialData?: Bookmark | null;
  projects: Project[];
  collections: Collection[];
  accounts: AccountProfile[];
  projectResources?: ProjectResourceLink[];
  initialUrl?: string;
  initialType?: LinkType;
  initialCategory?: QuickSiteCategory;
  initialProjectId?: string;
  initialPurpose?: ProjectPurpose;
  initialCollectionId?: string;
}

export const BookmarkFormModal: React.FC<BookmarkFormModalProps> = ({
  isOpen,
  onClose,
  onSave,
  initialData,
  projects,
  collections,
  accounts,
  projectResources = [],
  initialUrl = '',
  initialType = 'bookmark',
  initialCategory,
  initialProjectId,
  initialPurpose,
  initialCollectionId
}) => {
  const [entryTab, setEntryTab] = useState<'single' | 'bulk'>('single');
  const [mode, setMode] = useState<FormItemMode>(
    initialProjectId ? 'project_resource' : initialType
  );
  const [quickCategory, setQuickCategory] = useState<QuickSiteCategory>(
    initialCategory || 'utilities'
  );
  const [url, setUrl] = useState('');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');

  // Organization state
  const [collectionId, setCollectionId] = useState<string>('');
  const [projectLinks, setProjectLinks] = useState<
    Array<{ projectId: string; purpose: ProjectPurpose }>
  >([]);
  const [pickerProjectId, setPickerProjectId] = useState('');
  const [pickerPurpose, setPickerPurpose] = useState<ProjectPurpose>('development');

  // Inline create Folder / Project
  const [showNewFolder, setShowNewFolder] = useState(false);
  const [newFolderName, setNewFolderName] = useState('');
  const [newFolderParentId, setNewFolderParentId] = useState('');
  const [showNewProject, setShowNewProject] = useState(false);
  const [newProjectName, setNewProjectName] = useState('');

  // Advanced / optional metadata
  const [showDetails, setShowDetails] = useState(false);
  const [accountProfileId, setAccountProfileId] = useState<string>('');
  const [tagInput, setTagInput] = useState('');
  const [tags, setTags] = useState<string[]>([]);
  const [notes, setNotes] = useState('');
  const [isFavorite, setIsFavorite] = useState(false);
  const [isPinned, setIsPinned] = useState(false);

  // Smart suggestion & duplicate detection
  const [suggestion, setSuggestion] = useState<SmartSuggestion | null>(null);
  const [userCustomizedFields, setUserCustomizedFields] = useState(false);
  const [dupMatch, setDupMatch] = useState<CrossEntityDuplicateMatch>({ isDuplicate: false });
  const [dupResolution, setDupResolution] = useState<'ask' | 'update' | 'keep'>('ask');
  const [loading, setLoading] = useState(false);

  // Bulk mode state
  const [bulkText, setBulkText] = useState('');
  const [bulkProgress, setBulkProgress] = useState<{ saved: number; skipped: number } | null>(
    null
  );

  const sortedCollections = useMemo(() => {
    return [...collections]
      .map(c => ({
        col: c,
        pathLabel: CollectionRepository.getFullPathName(collections, c.id)
      }))
      .sort((a, b) => a.pathLabel.localeCompare(b.pathLabel));
  }, [collections]);

  // Reset modal on open
  useEffect(() => {
    if (!isOpen) return;
    setBulkProgress(null);
    setBulkText('');
    setShowNewFolder(false);
    setShowNewProject(false);
    setDupResolution('ask');

    if (initialData) {
      setEntryTab('single');
      setMode('bookmark');
      setUrl(initialData.url);
      setTitle(initialData.title);
      setDescription(initialData.description || '');
      setCollectionId(initialData.collectionId || '');
      setAccountProfileId(initialData.accountProfileId || '');
      setTags(initialData.tags || []);
      setNotes(initialData.notes || '');
      setIsFavorite(initialData.isFavorite || false);
      setIsPinned(initialData.isPinned || false);
      setShowDetails(Boolean(initialData.description || initialData.notes || initialData.tags?.length));
      setUserCustomizedFields(true);

      const existingLinks = projectResources
        .filter(pr => pr.bookmarkId === initialData.id)
        .map(pr => ({
          projectId: pr.projectId,
          purpose: normalizeProjectPurpose(pr.purpose)
        }));
      if (existingLinks.length === 0 && initialData.projectId) {
        existingLinks.push({
          projectId: initialData.projectId,
          purpose: normalizeProjectPurpose(initialData.projectStage)
        });
      }
      setProjectLinks(existingLinks);
    } else {
      setEntryTab('single');
      setMode(initialProjectId ? 'project_resource' : initialType);
      setQuickCategory(initialCategory || 'utilities');
      setUrl(initialUrl || '');
      setTitle('');
      setDescription('');
      setCollectionId(initialCollectionId || '');
      setProjectLinks(
        initialProjectId
          ? [{ projectId: initialProjectId, purpose: initialPurpose || 'development' }]
          : []
      );
      setPickerProjectId(projects[0]?.id || '');
      setPickerPurpose(initialPurpose || 'development');
      setAccountProfileId('');
      setTags([]);
      setNotes('');
      setIsFavorite(false);
      setIsPinned(false);
      setShowDetails(false);
      setUserCustomizedFields(false);
      setSuggestion(null);
    }
  }, [
    initialData,
    initialUrl,
    initialType,
    initialCategory,
    initialProjectId,
    initialPurpose,
    initialCollectionId,
    isOpen
  ]);

  // Run SmartClassifier + Cross-Entity Duplicate Check whenever URL changes
  useEffect(() => {
    if (!isOpen) return;
    if (!url || !url.includes('.')) {
      setSuggestion(null);
      setDupMatch({ isDuplicate: false });
      return;
    }

    const s = SmartClassifier.suggest(url, projects, collections, title || undefined);
    setSuggestion(s);

    // Apply suggestions smoothly for newly pasted URLs if user hasn't manually overridden them
    if (!initialData && !userCustomizedFields) {
      if (!title && s.title) setTitle(s.title);
      if (!initialCategory && s.suggestedCategory) setQuickCategory(s.suggestedCategory);
      if (!initialType || initialType === 'bookmark') {
        if (!initialProjectId && s.suggestedType !== 'bookmark') {
          setMode(s.suggestedType);
        } else if (!initialProjectId) {
          setMode('bookmark');
        }
      }
      if (!initialCollectionId) {
        setCollectionId(s.suggestedCollectionId || '');
      }
      if (!initialProjectId && s.suggestedProjectId) {
        setProjectLinks([
          {
            projectId: s.suggestedProjectId,
            purpose: s.suggestedProjectPurpose || 'other'
          }
        ]);
      }
    }

    const detected = detectService(url);
    if (!initialData && !accountProfileId && detected && detected.defaultStrategy !== 'DIRECT') {
      const def = accounts.find(a => a.isDefault) || accounts[0];
      if (def) setAccountProfileId(def.id);
    }

    const timer = setTimeout(async () => {
      const res = await DuplicateDetector.checkAcrossAll(url, initialData?.id);
      setDupMatch(res);
    }, 220);

    return () => clearTimeout(timer);
  }, [url, isOpen]);

  const handleAddProjectLink = () => {
    if (!pickerProjectId) return;
    if (projectLinks.some(pl => pl.projectId === pickerProjectId)) return;
    setUserCustomizedFields(true);
    setProjectLinks([...projectLinks, { projectId: pickerProjectId, purpose: pickerPurpose }]);
  };

  const handleCreateInlineFolder = async () => {
    if (!newFolderName.trim()) return;
    const col = await CollectionRepository.create({
      name: newFolderName.trim(),
      slug: newFolderName.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-'),
      color: '#6366F1',
      parentId: newFolderParentId || undefined,
      sortOrder: collections.length + 1
    });
    setCollectionId(col.id);
    setUserCustomizedFields(true);
    setNewFolderName('');
    setNewFolderParentId('');
    setShowNewFolder(false);
  };

  const handleCreateInlineProject = async () => {
    if (!newProjectName.trim()) return;
    const proj = await ProjectRepository.create({
      name: newProjectName.trim(),
      slug: newProjectName.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-'),
      color: '#8B5CF6',
      tags: [],
      sortOrder: projects.length + 1
    });
    setProjectLinks([
      ...projectLinks,
      { projectId: proj.id, purpose: suggestion?.suggestedProjectPurpose || 'development' }
    ]);
    setPickerProjectId(proj.id);
    setUserCustomizedFields(true);
    setNewProjectName('');
    setShowNewProject(false);
  };

  const handleAddTag = () => {
    const trimmed = tagInput.trim().toLowerCase().replace(/^#/, '');
    if (trimmed && !tags.includes(trimmed)) {
      setTags([...tags, trimmed]);
      setTagInput('');
    }
  };

  const syncProjectResourceLinks = async (bookmarkId: string) => {
    const existing = await ProjectResourceRepository.getByBookmark(bookmarkId);
    const desiredIds = new Set(projectLinks.map(pl => pl.projectId));

    for (const ex of existing) {
      if (!desiredIds.has(ex.projectId)) {
        await ProjectResourceRepository.unlinkBookmark(ex.projectId, bookmarkId);
      }
    }

    for (const pl of projectLinks) {
      await ProjectResourceRepository.linkBookmark({
        bookmarkId,
        projectId: pl.projectId,
        purpose: pl.purpose,
        isPinned
      });
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!url.trim()) return;

    let normalizedUrl = url.trim();
    if (!/^https?:\/\//i.test(normalizedUrl)) {
      normalizedUrl = 'https://' + normalizedUrl;
    }

    const cleanUrl = UrlNormalizer.clean(normalizedUrl);
    const domain = UrlNormalizer.getDomain(normalizedUrl);
    const finalTitle = title.trim() || suggestion?.title || domain || normalizedUrl;

    setLoading(true);
    try {
      // Handle existing duplicate update when requested
      if (!initialData && dupMatch.isDuplicate && dupResolution === 'update' && dupMatch.existingBookmark) {
        await BookmarkRepository.update(dupMatch.existingBookmark.id, {
          title: finalTitle,
          description: description.trim() || dupMatch.existingBookmark.description,
          collectionId: collectionId || dupMatch.existingBookmark.collectionId,
          projectId: projectLinks[0]?.projectId || dupMatch.existingBookmark.projectId,
          projectStage: projectLinks[0]?.purpose || dupMatch.existingBookmark.projectStage,
          accountProfileId: accountProfileId || dupMatch.existingBookmark.accountProfileId,
          tags: tags.length > 0 ? tags : dupMatch.existingBookmark.tags
        });
        await syncProjectResourceLinks(dupMatch.existingBookmark.id);
        onClose();
        return;
      }

      if (!initialData) {
        // Record manual organization pattern for future suggestions
        SmartClassifier.recordCorrection(normalizedUrl, {
          type: mode,
          category: quickCategory,
          collectionId: collectionId || undefined,
          projectId: projectLinks[0]?.projectId,
          purpose: projectLinks[0]?.purpose
        });
      }

      if (!initialData && mode === 'quick_site') {
        await QuickSiteRepository.create({
          title: finalTitle,
          serviceId: detectedService?.id,
          url: normalizedUrl,
          cleanUrl,
          domain,
          category: quickCategory,
          accountProfileId: accountProfileId || undefined,
          isPinned: true,
          isHidden: false,
          sortOrder: Date.now()
        });
        onClose();
        return;
      }

      if (!initialData && mode === 'article') {
        await ArticleRepository.create({
          url: normalizedUrl,
          cleanUrl,
          domain,
          title: finalTitle,
          source: detectedService?.name || domain,
          collectionId: collectionId || undefined,
          readingStatus: 'unread',
          isFavorite,
          tags,
          excerpt: notes.trim() || undefined
        });
        onClose();
        return;
      }

      if (initialData) {
        await onSave({
          url: normalizedUrl,
          cleanUrl,
          domain,
          title: finalTitle,
          description: description.trim() || undefined,
          projectId: projectLinks[0]?.projectId,
          projectStage: projectLinks[0]?.purpose || 'development',
          collectionId: collectionId || undefined,
          accountProfileId: accountProfileId || undefined,
          tags,
          notes: notes.trim() || undefined,
          isFavorite,
          isPinned
        });
        await syncProjectResourceLinks(initialData.id);
        onClose();
        return;
      }

      // Create new Bookmark (+ any ProjectResourceLinks)
      const created = await BookmarkRepository.create({
        url: normalizedUrl,
        cleanUrl,
        domain,
        title: finalTitle,
        description: description.trim() || undefined,
        projectId: projectLinks[0]?.projectId,
        projectStage: projectLinks[0]?.purpose,
        collectionId: collectionId || undefined,
        accountProfileId: accountProfileId || undefined,
        tags,
        notes: notes.trim() || undefined,
        isFavorite,
        isPinned,
        isArchived: false,
        sortOrder: Date.now(),
        linkHealth: 'healthy'
      });

      await syncProjectResourceLinks(created.id);
      onClose();
    } finally {
      setLoading(false);
    }
  };

  // Bulk parsed URLs
  const bulkCandidates = useMemo(() => {
    const rawTokens = bulkText
      .split(/\r?\n|\s+/)
      .map(t => t.trim())
      .filter(t => /^https?:\/\/.+/i.test(t) || /^[a-z0-9-]+\.[a-z]{2,}(\/\S*)?$/i.test(t));

    const unique = new Map<string, { url: string; suggestion: SmartSuggestion }>();
    for (const token of rawTokens) {
      const normalized = /^https?:\/\//i.test(token) ? token : `https://${token}`;
      const key = UrlNormalizer.canonicalKey(normalized);
      if (!unique.has(key)) {
        unique.set(key, {
          url: normalized,
          suggestion: SmartClassifier.suggest(normalized, projects, collections)
        });
      }
    }
    return Array.from(unique.values());
  }, [bulkText, projects, collections]);

  const handleBulkSave = async () => {
    if (bulkCandidates.length === 0) return;
    setLoading(true);
    let saved = 0;
    let skipped = 0;

    try {
      for (const item of bulkCandidates) {
        const dup = await DuplicateDetector.checkAcrossAll(item.url);
        if (dup.isDuplicate) {
          skipped++;
          continue;
        }

        const { suggestion: s } = item;
        const cleanUrl = UrlNormalizer.clean(item.url);

        if (s.suggestedType === 'quick_site') {
          await QuickSiteRepository.create({
            title: s.title,
            serviceId: s.serviceId,
            url: item.url,
            cleanUrl,
            domain: s.domain,
            category: s.suggestedCategory,
            isPinned: true,
            isHidden: false,
            sortOrder: Date.now() + saved
          });
          saved++;
        } else if (s.suggestedType === 'article') {
          await ArticleRepository.create({
            url: item.url,
            cleanUrl,
            domain: s.domain,
            title: s.title,
            source: s.serviceName || s.domain,
            collectionId: s.suggestedCollectionId,
            readingStatus: 'unread',
            isFavorite: false,
            tags: []
          });
          saved++;
        } else {
          const created = await BookmarkRepository.create({
            url: item.url,
            cleanUrl,
            domain: s.domain,
            title: s.title,
            projectId: s.suggestedProjectId,
            projectStage: s.suggestedProjectPurpose,
            collectionId: s.suggestedCollectionId,
            tags: [],
            isFavorite: false,
            isPinned: false,
            isArchived: false,
            sortOrder: Date.now() + saved,
            linkHealth: 'healthy'
          });

          if (s.suggestedProjectId) {
            await ProjectResourceRepository.linkBookmark({
              bookmarkId: created.id,
              projectId: s.suggestedProjectId,
              purpose: s.suggestedProjectPurpose || 'other'
            });
          }
          saved++;
        }
      }
      setBulkProgress({ saved, skipped });
    } finally {
      setLoading(false);
    }
  };

  if (!isOpen) return null;

  const detectedService = url ? detectService(url) : null;

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm overflow-y-auto">
        <motion.div
          initial={{ opacity: 0, scale: 0.96, y: 12 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.96, y: 12 }}
          className="w-full max-w-xl bg-deck-card border border-deck-border rounded-2xl shadow-2xl overflow-hidden my-6"
        >
          {/* Header */}
          <div className="flex items-center justify-between px-5 py-4 border-b border-deck-border bg-deck-elevated/60">
            <div className="flex items-center gap-3">
              {url ? (
                <div className="w-9 h-9 rounded-xl bg-deck-card border border-deck-border flex items-center justify-center">
                  <ServiceIcon url={url} size={20} />
                </div>
              ) : (
                <div className="w-9 h-9 rounded-xl bg-deck-accent/15 border border-deck-accent/30 flex items-center justify-center text-deck-accent">
                  <Sparkles size={18} />
                </div>
              )}
              <div>
                <h3 className="text-sm font-bold text-deck-text">
                  {initialData ? 'Edit Bookmark' : 'Smart Add Site'}
                </h3>
                <p className="text-[11px] text-deck-text-muted">
                  Paste URL → review smart classification → 1-click Save
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              {!initialData && (
                <div className="flex items-center bg-deck-card border border-deck-border rounded-lg p-0.5 text-[11px]">
                  <button
                    type="button"
                    onClick={() => setEntryTab('single')}
                    className={`px-2.5 py-1 rounded-md font-medium transition ${
                      entryTab === 'single'
                        ? 'bg-deck-accent text-white'
                        : 'text-deck-text-muted hover:text-deck-text'
                    }`}
                  >
                    Single URL
                  </button>
                  <button
                    type="button"
                    onClick={() => setEntryTab('bulk')}
                    className={`px-2.5 py-1 rounded-md font-medium flex items-center gap-1 transition ${
                      entryTab === 'bulk'
                        ? 'bg-deck-accent text-white'
                        : 'text-deck-text-muted hover:text-deck-text'
                    }`}
                  >
                    <ListPlus size={12} /> Bulk
                  </button>
                </div>
              )}
              <button
                onClick={onClose}
                className="p-1.5 rounded-lg text-deck-text-muted hover:text-deck-text hover:bg-deck-elevated transition"
              >
                <X size={18} />
              </button>
            </div>
          </div>

          {entryTab === 'bulk' && !initialData ? (
            <div className="p-5 space-y-4">
              <div>
                <label className="block text-xs font-medium text-deck-text-secondary mb-1.5">
                  Paste Multiple URLs (one per line)
                </label>
                <textarea
                  rows={6}
                  autoFocus
                  value={bulkText}
                  onChange={e => {
                    setBulkText(e.target.value);
                    setBulkProgress(null);
                  }}
                  placeholder={
                    'https://github.com/myorg/app\nhttps://console.firebase.google.com/u/0/project/my-app\nhttps://developer.android.com/compose'
                  }
                  className="w-full bg-deck-elevated border border-deck-border focus:border-deck-accent rounded-xl px-3.5 py-2.5 text-xs font-mono text-deck-text outline-none resize-none"
                />
              </div>

              {bulkCandidates.length > 0 && (
                <div className="rounded-xl border border-deck-border bg-deck-elevated/40 max-h-48 overflow-y-auto divide-y divide-deck-border">
                  {bulkCandidates.map(c => (
                    <div key={c.url} className="flex items-center justify-between gap-2 px-3 py-2 text-xs">
                      <div className="flex items-center gap-2 min-w-0">
                        <ServiceIcon url={c.url} size={14} />
                        <span className="truncate font-medium text-deck-text">{c.suggestion.title}</span>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0 text-[10px]">
                        <span className="px-1.5 py-0.5 rounded bg-deck-card border border-deck-border text-deck-text-secondary">
                          {c.suggestion.suggestedType === 'project_resource'
                            ? 'Project'
                            : c.suggestion.suggestedType === 'quick_site'
                            ? 'Quick Link'
                            : c.suggestion.suggestedType === 'article'
                            ? 'Article'
                            : 'Bookmark'}
                        </span>
                        {c.suggestion.suggestedProjectId && (
                          <span className="px-1.5 py-0.5 rounded bg-violet-500/15 text-violet-400 border border-violet-500/30">
                            {projects.find(p => p.id === sProjectId(c.suggestion))?.name}
                          </span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {bulkProgress && (
                <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-400 font-medium">
                  Saved {bulkProgress.saved} URL(s) • Skipped {bulkProgress.skipped} existing duplicate(s).
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-deck-border">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 rounded-lg text-xs text-deck-text-muted hover:text-deck-text"
                >
                  Close
                </button>
                <button
                  type="button"
                  disabled={loading || bulkCandidates.length === 0}
                  onClick={handleBulkSave}
                  className="px-5 py-2 rounded-xl text-xs font-semibold bg-deck-accent hover:opacity-90 disabled:opacity-50 text-white shadow-sm"
                >
                  {loading ? 'Processing...' : `Smart Save All (${bulkCandidates.length})`}
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="p-5 space-y-4">
              {/* URL Input */}
              <div>
                <label className="block text-xs font-medium text-deck-text-secondary mb-1">
                  Destination URL <span className="text-deck-accent">*</span>
                </label>
                <input
                  type="text"
                  required
                  autoFocus
                  placeholder="https://console.firebase.google.com/u/2/project/..."
                  value={url}
                  onChange={e => setUrl(e.target.value)}
                  className="w-full bg-deck-elevated border border-deck-border focus:border-deck-accent rounded-xl px-3.5 py-2.5 text-sm text-deck-text font-mono placeholder:text-deck-text-muted outline-none transition"
                />

                {detectedService && (
                  <div className="mt-1.5 flex items-center gap-2 text-[11px] text-deck-accent">
                    <span>✓ Detected {detectedService.name}</span>
                    {detectedService.defaultStrategy !== 'DIRECT' && (
                      <span className="px-1.5 py-0.5 rounded bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 text-[10px]">
                        Google Account Routing
                      </span>
                    )}
                  </div>
                )}
              </div>

              {/* Duplicate Guard Banner */}
              {dupMatch.isDuplicate && (
                <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 space-y-2">
                  <div className="flex items-start gap-2 text-xs text-amber-300">
                    <AlertCircle size={15} className="shrink-0 mt-0.5" />
                    <div className="min-w-0">
                      <span className="font-semibold">
                        Already in {dupMatch.entityType === 'quick_site' ? 'Quick Links' : dupMatch.entityType === 'article' ? 'Articles' : 'Bookmarks'}:
                      </span>{' '}
                      <span className="text-amber-200/90">
                        {dupMatch.existingBookmark?.title ||
                          dupMatch.existingQuickSite?.title ||
                          dupMatch.existingArticle?.title}
                      </span>
                    </div>
                  </div>
                  {!initialData && dupMatch.entityType === 'bookmark' && (
                    <div className="flex items-center gap-2 pl-5">
                      <button
                        type="button"
                        onClick={() => setDupResolution('update')}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-medium border transition ${
                          dupResolution === 'update'
                            ? 'bg-amber-500 text-slate-950 border-amber-400'
                            : 'bg-deck-card border-deck-border text-deck-text-secondary hover:text-deck-text'
                        }`}
                      >
                        Update Existing Metadata
                      </button>
                      <button
                        type="button"
                        onClick={() => setDupResolution('keep')}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-medium border transition ${
                          dupResolution === 'keep'
                            ? 'bg-deck-accent text-white border-deck-accent'
                            : 'bg-deck-card border-deck-border text-deck-text-secondary hover:text-deck-text'
                        }`}
                      >
                        Save Separately Anyway
                      </button>
                    </div>
                  )}
                </div>
              )}

              {/* Smart Suggestion Summary Pill */}
              {suggestion && !initialData && (
                <div className="p-2.5 rounded-xl bg-deck-accent/10 border border-deck-accent/25 flex items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2 min-w-0">
                    <Sparkles size={14} className="text-deck-accent shrink-0" />
                    <span className="text-deck-text truncate">
                      Suggested:{' '}
                      <strong>
                        {suggestion.confidence === 'unsorted'
                          ? 'Unsorted Bookmark'
                          : suggestion.suggestedProjectId
                          ? `${projects.find(p => p.id === suggestion.suggestedProjectId)?.name} (${suggestion.suggestedProjectPurpose})`
                          : suggestion.suggestedCollectionId
                          ? CollectionRepository.getFullPathName(collections, suggestion.suggestedCollectionId)
                          : LAUNCHPAD_CATEGORIES.find(c => c.id === suggestion.suggestedCategory)?.label || suggestion.suggestedCategory}
                      </strong>
                    </span>
                  </div>
                  <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-deck-card border border-deck-border text-deck-text-muted shrink-0">
                    {suggestion.confidence}
                  </span>
                </div>
              )}

              {/* Title + Type */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-deck-text-secondary mb-1">
                    Title
                  </label>
                  <input
                    type="text"
                    placeholder="Auto-filled from URL"
                    value={title}
                    onChange={e => {
                      setUserCustomizedFields(true);
                      setTitle(e.target.value);
                    }}
                    className="w-full bg-deck-elevated border border-deck-border focus:border-deck-accent rounded-xl px-3 py-2 text-xs text-deck-text outline-none"
                  />
                </div>

                {!initialData && (
                  <div>
                    <label className="block text-xs font-medium text-deck-text-secondary mb-1">
                      Save As
                    </label>
                    <div className="grid grid-cols-2 gap-1.5">
                      {[
                        { id: 'bookmark' as FormItemMode, label: 'Bookmark', icon: BookmarkIcon },
                        { id: 'project_resource' as FormItemMode, label: 'Project Link', icon: Rocket },
                        { id: 'quick_site' as FormItemMode, label: 'Quick Link', icon: Globe },
                        { id: 'article' as FormItemMode, label: 'Article', icon: BookOpen }
                      ].map(opt => {
                        const Icon = opt.icon;
                        const active = mode === opt.id;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => {
                              setUserCustomizedFields(true);
                              setMode(opt.id);
                            }}
                            className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-medium border transition ${
                              active
                                ? 'bg-deck-accent/15 border-deck-accent text-deck-accent'
                                : 'bg-deck-elevated border-deck-border text-deck-text-secondary hover:text-deck-text'
                            }`}
                          >
                            <Icon size={12} />
                            <span>{opt.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              {/* Quick Site Category */}
              {!initialData && mode === 'quick_site' && (
                <div>
                  <label className="block text-xs font-medium text-deck-text-secondary mb-1">
                    Launcher Category
                  </label>
                  <select
                    value={quickCategory}
                    onChange={e => {
                      setUserCustomizedFields(true);
                      setQuickCategory(e.target.value as QuickSiteCategory);
                    }}
                    className="w-full bg-deck-elevated border border-deck-border rounded-xl px-3 py-2 text-xs text-deck-text outline-none"
                  >
                    {LAUNCHPAD_CATEGORIES.map(c => (
                      <option key={c.id} value={c.id}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {/* Collection Folder Selector + Inline Create */}
              {mode !== 'quick_site' && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-medium text-deck-text-secondary flex items-center gap-1.5">
                      <FolderTree size={12} />
                      <span>Collection Folder</span>
                    </label>
                    <button
                      type="button"
                      onClick={() => setShowNewFolder(prev => !prev)}
                      className="text-[11px] text-deck-accent hover:underline flex items-center gap-1"
                    >
                      <FolderPlus size={12} /> New Folder
                    </button>
                  </div>

                  <select
                    value={collectionId}
                    onChange={e => {
                      setUserCustomizedFields(true);
                      setCollectionId(e.target.value);
                    }}
                    className="w-full bg-deck-elevated border border-deck-border focus:border-deck-accent rounded-xl px-3 py-2 text-xs text-deck-text outline-none"
                  >
                    <option value="">Unsorted (No Collection)</option>
                    {sortedCollections.map(({ col, pathLabel }) => (
                      <option key={col.id} value={col.id}>
                        {pathLabel}
                      </option>
                    ))}
                  </select>

                  {showNewFolder && (
                    <div className="p-2.5 rounded-xl bg-deck-elevated border border-deck-border flex flex-col sm:flex-row gap-2">
                      <input
                        type="text"
                        placeholder="Folder name..."
                        value={newFolderName}
                        onChange={e => setNewFolderName(e.target.value)}
                        className="flex-1 bg-deck-card border border-deck-border rounded-lg px-2.5 py-1.5 text-xs text-deck-text outline-none"
                      />
                      <select
                        value={newFolderParentId}
                        onChange={e => setNewFolderParentId(e.target.value)}
                        className="bg-deck-card border border-deck-border rounded-lg px-2 py-1.5 text-xs text-deck-text outline-none"
                      >
                        <option value="">Root folder</option>
                        {sortedCollections.map(({ col, pathLabel }) => (
                          <option key={col.id} value={col.id}>
                            Inside: {pathLabel}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        onClick={handleCreateInlineFolder}
                        className="px-3 py-1.5 rounded-lg bg-deck-accent text-white text-xs font-semibold shrink-0"
                      >
                        Create
                      </button>
                    </div>
                  )}
                </div>
              )}

              {/* Project Workspaces (Multi-Project Links without duplicating record) */}
              {(mode === 'bookmark' || mode === 'project_resource') && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-medium text-deck-text-secondary flex items-center gap-1.5">
                      <Layers size={12} />
                      <span>Project Workspace(s)</span>
                    </label>
                    <button
                      type="button"
                      onClick={() => setShowNewProject(prev => !prev)}
                      className="text-[11px] text-deck-accent hover:underline flex items-center gap-1"
                    >
                      <Plus size={12} /> New Project
                    </button>
                  </div>

                  {projectLinks.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {projectLinks.map(pl => {
                        const proj = projects.find(p => p.id === pl.projectId);
                        if (!proj) return null;
                        return (
                          <div
                            key={pl.projectId}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-deck-elevated border border-deck-border text-xs"
                          >
                            <span
                              className="w-2 h-2 rounded-full"
                              style={{ backgroundColor: proj.color }}
                            />
                            <span className="font-medium text-deck-text">{proj.name}</span>
                            <select
                              value={pl.purpose}
                              onChange={e =>
                                setProjectLinks(prev =>
                                  prev.map(item =>
                                    item.projectId === pl.projectId
                                      ? { ...item, purpose: e.target.value as ProjectPurpose }
                                      : item
                                  )
                                )
                              }
                              className="bg-deck-card border border-deck-border rounded px-1.5 py-0.5 text-[10px] text-deck-text-secondary outline-none"
                            >
                              {PURPOSE_OPTIONS.map(opt => (
                                <option key={opt.id} value={opt.id}>
                                  {opt.id}
                                </option>
                              ))}
                            </select>
                            <button
                              type="button"
                              onClick={() =>
                                setProjectLinks(prev =>
                                  prev.filter(item => item.projectId !== pl.projectId)
                                )
                              }
                              className="text-deck-text-muted hover:text-rose-400"
                            >
                              <X size={11} />
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  <div className="flex items-center gap-2">
                    <select
                      value={pickerProjectId}
                      onChange={e => setPickerProjectId(e.target.value)}
                      className="flex-1 bg-deck-elevated border border-deck-border rounded-xl px-3 py-1.5 text-xs text-deck-text outline-none"
                    >
                      <option value="">Attach to a Project...</option>
                      {projects.map(p => (
                        <option key={p.id} value={p.id}>
                          {p.name}
                        </option>
                      ))}
                    </select>
                    <select
                      value={pickerPurpose}
                      onChange={e => setPickerPurpose(e.target.value as ProjectPurpose)}
                      className="bg-deck-elevated border border-deck-border rounded-xl px-2.5 py-1.5 text-xs text-deck-text outline-none"
                    >
                      {PURPOSE_OPTIONS.map(opt => (
                        <option key={opt.id} value={opt.id}>
                          {opt.id}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={handleAddProjectLink}
                      disabled={!pickerProjectId}
                      className="px-3 py-1.5 rounded-xl bg-deck-elevated border border-deck-border hover:border-deck-accent text-xs font-medium text-deck-text disabled:opacity-40"
                    >
                      + Attach
                    </button>
                  </div>

                  {showNewProject && (
                    <div className="p-2.5 rounded-xl bg-deck-elevated border border-deck-border flex gap-2">
                      <input
                        type="text"
                        placeholder="Project / App name..."
                        value={newProjectName}
                        onChange={e => setNewProjectName(e.target.value)}
                        className="flex-1 bg-deck-card border border-deck-border rounded-lg px-2.5 py-1.5 text-xs text-deck-text outline-none"
                      />
                      <button
                        type="button"
                        onClick={handleCreateInlineProject}
                        className="px-3 py-1.5 rounded-lg bg-deck-accent text-white text-xs font-semibold shrink-0"
                      >
                        Create &amp; Link
                      </button>
                    </div>
                  )}
                </div>
              )}

              {/* Google Account Routing & Optional Details Toggle */}
              <div className="flex items-center justify-between pt-1">
                <button
                  type="button"
                  onClick={() => setShowDetails(prev => !prev)}
                  className="text-xs text-deck-text-muted hover:text-deck-accent transition"
                >
                  {showDetails ? '− Hide optional details' : '+ Tags, Notes & Account routing'}
                </button>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setIsFavorite(prev => !prev)}
                    className={`flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] border transition ${
                      isFavorite
                        ? 'bg-amber-500/15 border-amber-500/40 text-amber-400'
                        : 'bg-deck-elevated border-deck-border text-deck-text-muted'
                    }`}
                  >
                    <Star size={11} className={isFavorite ? 'fill-amber-400' : ''} /> Favorite
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsPinned(prev => !prev)}
                    className={`flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] border transition ${
                      isPinned
                        ? 'bg-deck-accent/15 border-deck-accent/40 text-deck-accent'
                        : 'bg-deck-elevated border-deck-border text-deck-text-muted'
                    }`}
                  >
                    <Pin size={11} /> Pin
                  </button>
                </div>
              </div>

              {showDetails && (
                <div className="space-y-3 p-3.5 rounded-xl bg-deck-elevated/50 border border-deck-border">
                  <div>
                    <label className="text-[11px] font-medium text-deck-text-secondary flex items-center gap-1 mb-1">
                      <User size={11} /> Google Account Routing
                    </label>
                    <select
                      value={accountProfileId}
                      onChange={e => setAccountProfileId(e.target.value)}
                      className="w-full bg-deck-card border border-deck-border rounded-lg px-3 py-1.5 text-xs text-deck-text outline-none"
                    >
                      <option value="">Default / Inherit from Project</option>
                      {accounts.map(acc => (
                        <option key={acc.id} value={acc.id}>
                          {acc.name} (authuser={acc.googleAuthUserIndex})
                        </option>
                      ))}
                      <option value="ask">Ask every time</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] font-medium text-deck-text-secondary mb-1">
                      Tags
                    </label>
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        placeholder="Add tag..."
                        value={tagInput}
                        onChange={e => setTagInput(e.target.value)}
                        onKeyDown={e => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            handleAddTag();
                          }
                        }}
                        className="flex-1 bg-deck-card border border-deck-border rounded-lg px-2.5 py-1 text-xs text-deck-text outline-none"
                      />
                      <button
                        type="button"
                        onClick={handleAddTag}
                        className="px-2.5 py-1 rounded-lg bg-deck-card border border-deck-border text-xs text-deck-text-secondary"
                      >
                        Add
                      </button>
                    </div>
                    {tags.length > 0 && (
                      <div className="flex flex-wrap gap-1 mt-1.5">
                        {tags.map(t => (
                          <span
                            key={t}
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-deck-card border border-deck-border text-[10px] font-mono text-deck-text-secondary"
                          >
                            #{t}
                            <button
                              type="button"
                              onClick={() => setTags(tags.filter(item => item !== t))}
                              className="hover:text-rose-400"
                            >
                              <X size={9} />
                            </button>
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  <div>
                    <label className="block text-[11px] font-medium text-deck-text-secondary mb-1">
                      Notes
                    </label>
                    <textarea
                      rows={2}
                      value={notes}
                      onChange={e => setNotes(e.target.value)}
                      placeholder="Optional context or reminders..."
                      className="w-full bg-deck-card border border-deck-border rounded-lg px-2.5 py-1.5 text-xs text-deck-text outline-none resize-none"
                    />
                  </div>
                </div>
              )}

              {/* Footer Actions */}
              <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-deck-border">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 rounded-xl text-xs font-medium text-deck-text-muted hover:text-deck-text"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={loading}
                  className="px-5 py-2 rounded-xl text-xs font-semibold bg-deck-accent hover:opacity-90 text-white shadow-sm flex items-center gap-1.5"
                >
                  <Check size={14} />
                  <span>
                    {loading
                      ? 'Saving...'
                      : dupMatch.isDuplicate && dupResolution === 'update'
                      ? 'Update Existing'
                      : initialData
                      ? 'Save Changes'
                      : 'Save'}
                  </span>
                </button>
              </div>
            </form>
          )}
        </motion.div>
      </div>
    </AnimatePresence>
  );
};

function sProjectId(s: SmartSuggestion): string | undefined {
  return s.suggestedProjectId;
}
