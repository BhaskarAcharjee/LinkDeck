import { useState, useEffect } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import confetti from 'canvas-confetti';
import { db, seedInitialDataIfNeeded } from './core/db/database';
import type {
  Bookmark,
  Project,
  AccountProfile,
  ProjectStage,
  QuickSite,
  QuickSiteCategory,
  Article,
  LinkType
} from './core/types';
import { BookmarkRepository } from './core/repositories/BookmarkRepository';
import { ProjectRepository } from './core/repositories/ProjectRepository';
import {
  ProjectResourceRepository,
  normalizeProjectPurpose
} from './core/repositories/ProjectResourceRepository';
import { AccountRepository } from './core/repositories/AccountRepository';
import { SettingsRepository } from './core/repositories/SettingsRepository';
import { QuickSiteRepository } from './core/repositories/QuickSiteRepository';
import { ArticleRepository } from './core/repositories/ArticleRepository';
import { GoogleAccountRouter } from './services/routing/GoogleAccountRouter';
import type { ExportScopeRequest } from './services/import-export/exportService';

// UI Components
import { AppSidebar, type AppView } from './components/layout/AppSidebar';
import { AppHeader } from './components/layout/AppHeader';
import { LaunchpadHome } from './components/dashboard/LaunchpadHome';
import { QuickLinksView } from './components/quick-links/QuickLinksView';
import { QuickSiteEditPopover } from './components/quick-links/QuickSiteEditPopover';
import { BookmarksView } from './components/bookmarks/BookmarksView';
import { ProjectsView } from './components/projects/ProjectsView';
import { ProjectDetailView } from './components/projects/ProjectDetailView';
import { CollectionsView } from './components/collections/CollectionsView';
import { ArticlesView } from './components/articles/ArticlesView';
import { SettingsView } from './components/settings/SettingsView';
import { CommandPalette } from './components/palette/CommandPalette';
import { BookmarkFormModal } from './components/bookmarks/BookmarkFormModal';
import { ProjectFormModal } from './components/projects/ProjectFormModal';
import { AccountProfilesModal } from './components/accounts/AccountProfilesModal';
import { AccountRoutingLab } from './components/accounts/AccountRoutingLab';
import { ImportExportModal } from './components/import-export/ImportExportModal';
import { AccountPickerModal } from './components/bookmarks/AccountPickerModal';
import { PasteHandler } from './components/bookmarks/PasteHandler';
import { StarterPackPrompt } from './components/starter/StarterPackPrompt';
import { ConfirmDeleteModal } from './components/common/ConfirmDeleteModal';
import { ItemContextMenu, type ContextMenuItem } from './components/common/ItemContextMenu';
import { DropConvertModal } from './components/common/DropConvertModal';
import { BulkActionBar } from './components/bookmarks/BulkActionBar';
import { UndoToast } from './components/common/UndoToast';
import { UndoManager } from './services/undo/undoManager';
import { ConversionService } from './services/conversion/conversionService';

export function App() {
  // Reactive IndexedDB data
  const bookmarks = useLiveQuery(() => db.bookmarks.orderBy('sortOrder').toArray()) || [];
  const quickSites = useLiveQuery(() => db.quickSites.orderBy('sortOrder').toArray()) || [];
  const articles = useLiveQuery(() => db.articles.orderBy('savedAt').reverse().toArray()) || [];
  const projects = useLiveQuery(() => db.projects.orderBy('sortOrder').toArray()) || [];
  const collections = useLiveQuery(() => db.collections.orderBy('sortOrder').toArray()) || [];
  const projectResources = useLiveQuery(() => db.projectResources.orderBy('sortOrder').toArray()) || [];
  const accounts = useLiveQuery(() => AccountRepository.getAll()) || [];
  const settings = useLiveQuery(() => db.settings.get('current'));

  // Navigation & Sidebar State
  const [currentView, setCurrentView] = useState<AppView>('home');
  const [activeProjectId, setActiveProjectId] = useState<string | null>(null);
  const [quickLinksCategoryFilter, setQuickLinksCategoryFilter] = useState<QuickSiteCategory | 'all'>('all');
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(() => {
    try {
      return localStorage.getItem('linkdeck_sidebar_collapsed') === 'true';
    } catch {
      return false;
    }
  });

  // Context Menu State
  const [contextMenu, setContextMenu] = useState<{
    item: ContextMenuItem;
    x: number;
    y: number;
  } | null>(null);

  // Quick Site lightweight edit popover state
  const [editingQuickSite, setEditingQuickSite] = useState<QuickSite | null>(null);

  // Drop Convert Bookmark State
  const [dropConvertBookmark, setDropConvertBookmark] = useState<Bookmark | null>(null);

  // Multi-Selection State for Bookmarks
  const [selectedBookmarkIds, setSelectedBookmarkIds] = useState<Set<string>>(new Set());

  // Modal states
  const [isPaletteOpen, setIsPaletteOpen] = useState(false);
  const [isBookmarkModalOpen, setIsBookmarkModalOpen] = useState(false);
  const [editingBookmark, setEditingBookmark] = useState<Bookmark | null>(null);
  const [presetUrlForBookmark, setPresetUrlForBookmark] = useState<string>('');
  const [presetLinkType, setPresetLinkType] = useState<LinkType>('bookmark');
  const [presetQuickCategory, setPresetQuickCategory] = useState<QuickSiteCategory | undefined>(undefined);
  const [presetProjectId, setPresetProjectId] = useState<string | undefined>(undefined);
  const [presetStage, setPresetStage] = useState<ProjectStage | undefined>(undefined);
  const [presetCollectionId, setPresetCollectionId] = useState<string | undefined>(undefined);

  const [isProjectModalOpen, setIsProjectModalOpen] = useState(false);
  const [editingProject, setEditingProject] = useState<Project | null>(null);

  const [isRoutingLabOpen, setIsRoutingLabOpen] = useState(false);
  const [isAccountModalOpen, setIsAccountModalOpen] = useState(false);
  const [isImportExportOpen, setIsImportExportOpen] = useState(false);
  const [importExportInitialTab, setImportExportInitialTab] = useState<'import' | 'export'>('import');
  const [importExportScope, setImportExportScope] = useState<ExportScopeRequest | undefined>(undefined);
  const [isConfirmDeleteAllOpen, setIsConfirmDeleteAllOpen] = useState(false);

  const openScopedExport = (scope: ExportScopeRequest) => {
    setImportExportInitialTab('export');
    setImportExportScope(scope);
    setIsImportExportOpen(true);
  };

  // Floating account picker for "Ask Every Time"
  const [pickingAccountForBookmark, setPickingAccountForBookmark] = useState<Bookmark | null>(null);
  const [pickingAccountForQuickSite, setPickingAccountForQuickSite] = useState<QuickSite | null>(null);

  // Initialize database with starter data if empty
  useEffect(() => {
    seedInitialDataIfNeeded();
  }, []);

  // Sync theme with HTML class
  useEffect(() => {
    const theme = settings?.theme || 'dark';
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else if (theme === 'light') {
      root.classList.remove('dark');
    } else {
      const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
      if (prefersDark) root.classList.add('dark');
      else root.classList.remove('dark');
    }
  }, [settings?.theme]);

  // Global Keyboard Shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (
        (e.key === 'k' && (e.ctrlKey || e.metaKey)) ||
        (e.key === '/' && tag !== 'INPUT' && tag !== 'TEXTAREA' && tag !== 'SELECT')
      ) {
        e.preventDefault();
        setIsPaletteOpen(prev => !prev);
      } else if (e.key === 'n' && (e.ctrlKey || e.metaKey) && e.shiftKey) {
        e.preventDefault();
        setEditingProject(null);
        setIsProjectModalOpen(true);
      } else if (e.key === 'n' && (e.ctrlKey || e.metaKey)) {
        e.preventDefault();
        setEditingBookmark(null);
        setPresetUrlForBookmark('');
        setPresetLinkType('bookmark');
        setIsBookmarkModalOpen(true);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const handleToggleSidebar = () => {
    setSidebarCollapsed(prev => {
      const next = !prev;
      try {
        localStorage.setItem('linkdeck_sidebar_collapsed', String(next));
      } catch {
        // Ignore storage error
      }
      return next;
    });
  };

  // Active account resolution
  const activeAccount = accounts.find(a => a.isDefault) || accounts[0];

  // Link Launch Executor
  const handleOpenBookmark = async (bookmark: Bookmark, chosenAccount?: AccountProfile) => {
    let targetAccount = chosenAccount;
    if (!targetAccount) {
      if (bookmark.accountProfileId && bookmark.accountProfileId !== 'default' && bookmark.accountProfileId !== 'ask') {
        targetAccount = accounts.find(a => a.id === bookmark.accountProfileId);
      } else if (activeAccount && bookmark.accountProfileId !== 'default') {
        targetAccount = activeAccount;
      }
    }

    const { resolvedUrl } = GoogleAccountRouter.resolve(bookmark.url, targetAccount);
    await BookmarkRepository.recordOpen(bookmark.id);
    window.open(resolvedUrl, '_blank', 'noopener,noreferrer');
  };

  // Quick Site Launch Executor
  const handleOpenQuickSite = async (site: QuickSite, chosenAccount?: AccountProfile) => {
    if (!chosenAccount && site.accountProfileId === 'ask') {
      setPickingAccountForQuickSite(site);
      return;
    }

    let targetAccount = chosenAccount;
    if (!targetAccount) {
      if (site.accountProfileId && site.accountProfileId !== 'default' && site.accountProfileId !== 'ask') {
        targetAccount = accounts.find(a => a.id === site.accountProfileId);
      } else if (activeAccount && site.accountProfileId !== 'default') {
        targetAccount = activeAccount;
      }
    }

    const { resolvedUrl } = GoogleAccountRouter.resolve(site.url, targetAccount);
    await QuickSiteRepository.recordOpen(site.id);
    window.open(resolvedUrl, '_blank', 'noopener,noreferrer');
  };

  const handleAccountPicked = (account?: AccountProfile) => {
    if (pickingAccountForBookmark) {
      handleOpenBookmark(pickingAccountForBookmark, account);
      setPickingAccountForBookmark(null);
    } else if (pickingAccountForQuickSite) {
      handleOpenQuickSite(pickingAccountForQuickSite, account);
      setPickingAccountForQuickSite(null);
    }
  };

  // Save Bookmark (Create or Update)
  const handleSaveBookmark = async (data: Partial<Bookmark>) => {
    if (editingBookmark) {
      await BookmarkRepository.update(editingBookmark.id, data);
    } else {
      await BookmarkRepository.create({
        url: data.url!,
        cleanUrl: data.cleanUrl!,
        domain: data.domain!,
        title: data.title!,
        description: data.description,
        projectId: presetProjectId || data.projectId,
        projectStage: presetStage || data.projectStage,
        collectionId: presetCollectionId || data.collectionId,
        accountProfileId: data.accountProfileId,
        tags: data.tags || [],
        notes: data.notes,
        isFavorite: !!data.isFavorite,
        isPinned: !!data.isPinned,
        isArchived: false,
        sortOrder: bookmarks.length + 1,
        linkHealth: 'healthy'
      });
    }
    setEditingBookmark(null);
    setPresetUrlForBookmark('');
    setPresetProjectId(undefined);
    setPresetStage(undefined);
    setPresetCollectionId(undefined);
  };

  // Save Project
  const handleSaveProject = async (data: Partial<Project>) => {
    if (editingProject) {
      await ProjectRepository.update(editingProject.id, data);
    } else {
      await ProjectRepository.create({
        name: data.name!,
        slug: data.slug!,
        description: data.description,
        color: data.color!,
        defaultAccountProfileId: data.defaultAccountProfileId,
        tags: data.tags || [],
        customGroups: data.customGroups,
        sortOrder: projects.length + 1
      });
    }
    setEditingProject(null);
  };

  // Article Launch Executor
  const handleOpenArticle = async (article: Article) => {
    if (article.readingStatus === 'unread') {
      await ArticleRepository.setStatus(article.id, 'reading');
    }
    window.open(article.url, '_blank', 'noopener,noreferrer');
  };

  // Delete All
  const handleConfirmDeleteAll = async () => {
    await BookmarkRepository.deleteAll();
    await QuickSiteRepository.deleteAll();
    await ArticleRepository.deleteAll();
  };

  // Toggle Dark/Light Theme
  const handleToggleTheme = async () => {
    const currentTheme = settings?.theme || 'dark';
    const nextTheme = currentTheme === 'dark' ? 'light' : 'dark';
    await SettingsRepository.update({ theme: nextTheme });
  };

  // Load Developer Starter Pack
  const handleLoadStarterPack = async () => {
    await seedInitialDataIfNeeded(true);
    confetti({ particleCount: 90, spread: 75, origin: { y: 0.5 } });
  };

  // Context Menu Trigger Handlers
  const handleOpenContextMenuForBookmark = (e: React.MouseEvent, bookmark: Bookmark) => {
    setContextMenu({
      item: { type: 'bookmark', data: bookmark },
      x: e.clientX,
      y: e.clientY
    });
  };

  const handleOpenContextMenuForQuickSite = (e: React.MouseEvent, site: QuickSite) => {
    setContextMenu({
      item: { type: 'quick_site', data: site },
      x: e.clientX,
      y: e.clientY
    });
  };

  const handleOpenContextMenuForArticle = (e: React.MouseEvent, article: Article) => {
    setContextMenu({
      item: { type: 'article', data: article },
      x: e.clientX,
      y: e.clientY
    });
  };

  const handleContextMenuOpen = (item: ContextMenuItem, inNewTab = false) => {
    if (inNewTab) {
      window.open(item.data.url, '_blank', 'noopener,noreferrer');
      return;
    }
    if (item.type === 'bookmark') {
      handleOpenBookmark(item.data);
    } else if (item.type === 'quick_site') {
      handleOpenQuickSite(item.data);
    } else if (item.type === 'article') {
      handleOpenArticle(item.data);
    }
  };

  const handleContextMenuOpenWithAccount = (item: ContextMenuItem, account: AccountProfile) => {
    if (item.type === 'bookmark') {
      handleOpenBookmark(item.data, account);
    } else if (item.type === 'quick_site') {
      handleOpenQuickSite(item.data, account);
    }
  };

  const handleSetDefaultAccount = async (item: ContextMenuItem, accountId?: string) => {
    if (item.type === 'quick_site') {
      await QuickSiteRepository.update(item.data.id, { accountProfileId: accountId });
    } else if (item.type === 'bookmark') {
      await BookmarkRepository.update(item.data.id, { accountProfileId: accountId });
    }
  };

  const handleConvertItem = async (
    item: ContextMenuItem,
    targetType: 'bookmark' | 'quick_site' | 'article',
    duplicate = false,
    collectionId?: string
  ) => {
    if (item.type === 'bookmark') {
      if (targetType === 'quick_site') {
        const qs = await ConversionService.bookmarkToQuickSite(item.data, { duplicate });
        UndoManager.push(duplicate ? `Duplicated "${item.data.title}" as Quick Link` : `Converted "${item.data.title}" to Quick Link`, async () => {
          if (!duplicate) await ConversionService.quickSiteToBookmark(qs, item.data.collectionId);
          else await QuickSiteRepository.delete(qs.id);
        });
      } else if (targetType === 'article') {
        const art = await ConversionService.bookmarkToArticle(item.data, { duplicate });
        UndoManager.push(duplicate ? `Duplicated "${item.data.title}" as Article` : `Converted "${item.data.title}" to Article`, async () => {
          if (!duplicate) await ConversionService.articleToBookmark(art, item.data.collectionId);
          else await ArticleRepository.delete(art.id);
        });
      }
    } else if (item.type === 'quick_site') {
      if (targetType === 'bookmark') {
        const bm = await ConversionService.quickSiteToBookmark(item.data, collectionId, { duplicate });
        UndoManager.push(duplicate ? `Duplicated "${item.data.title}" as Bookmark` : `Converted "${item.data.title}" to Bookmark`, async () => {
          if (!duplicate) await ConversionService.bookmarkToQuickSite(bm);
          else await BookmarkRepository.delete(bm.id);
        });
      } else if (targetType === 'article') {
        const art = await ConversionService.quickSiteToArticle(item.data, { duplicate });
        UndoManager.push(duplicate ? `Duplicated "${item.data.title}" as Article` : `Converted "${item.data.title}" to Article`, async () => {
          if (!duplicate) await ConversionService.articleToQuickSite(art);
          else await ArticleRepository.delete(art.id);
        });
      }
    } else if (item.type === 'article') {
      if (targetType === 'bookmark') {
        const bm = await ConversionService.articleToBookmark(item.data, collectionId, { duplicate });
        UndoManager.push(duplicate ? `Duplicated "${item.data.title}" as Bookmark` : `Converted "${item.data.title}" to Bookmark`, async () => {
          if (!duplicate) await ConversionService.bookmarkToArticle(bm);
          else await BookmarkRepository.delete(bm.id);
        });
      } else if (targetType === 'quick_site') {
        const qs = await ConversionService.articleToQuickSite(item.data, { duplicate });
        UndoManager.push(duplicate ? `Duplicated "${item.data.title}" as Quick Link` : `Converted "${item.data.title}" to Quick Link`, async () => {
          if (!duplicate) await ConversionService.quickSiteToArticle(qs);
          else await QuickSiteRepository.delete(qs.id);
        });
      }
    }
  };

  const handleDeleteContextMenuItem = async (item: ContextMenuItem) => {
    if (item.type === 'bookmark') {
      const bm = item.data;
      await BookmarkRepository.delete(bm.id);
      UndoManager.push(`Deleted "${bm.title}"`, async () => {
        await BookmarkRepository.create(bm);
      });
    } else if (item.type === 'quick_site') {
      const qs = item.data;
      await QuickSiteRepository.delete(qs.id);
      UndoManager.push(`Deleted "${qs.title}"`, async () => {
        await QuickSiteRepository.create(qs);
      });
    } else if (item.type === 'article') {
      const art = item.data;
      await ArticleRepository.delete(art.id);
      UndoManager.push(`Deleted "${art.title}"`, async () => {
        await ArticleRepository.create(art);
      });
    }
  };

  const handleEditContextMenuItem = (item: ContextMenuItem) => {
    if (item.type === 'bookmark') {
      setEditingBookmark(item.data);
      setIsBookmarkModalOpen(true);
    } else if (item.type === 'quick_site') {
      setEditingQuickSite(item.data);
    } else if (item.type === 'article') {
      setEditingBookmark({
        id: item.data.id,
        title: item.data.title,
        url: item.data.url,
        cleanUrl: item.data.cleanUrl,
        domain: item.data.domain,
        favicon: item.data.favicon,
        notes: item.data.excerpt,
        tags: item.data.tags || [],
        isFavorite: item.data.isFavorite,
        isPinned: false,
        isArchived: item.data.readingStatus === 'archived',
        openCount: 0,
        createdAt: item.data.savedAt,
        updatedAt: item.data.updatedAt,
        sortOrder: 0
      });
      setIsBookmarkModalOpen(true);
    }
  };

  // Drag-and-drop Bookmark -> Quick Site confirmation
  const handleConfirmDropConvert = async () => {
    if (!dropConvertBookmark) return;
    const bm = dropConvertBookmark;
    const qs = await ConversionService.bookmarkToQuickSite(bm, { duplicate: false });
    setDropConvertBookmark(null);
    UndoManager.push(`Converted "${bm.title}" to Quick Link`, async () => {
      await ConversionService.quickSiteToBookmark(qs, bm.collectionId);
    });
  };

  // Bulk actions
  const handleToggleSelectBookmark = (bookmarkId: string) => {
    const next = new Set(selectedBookmarkIds);
    if (next.has(bookmarkId)) next.delete(bookmarkId);
    else next.add(bookmarkId);
    setSelectedBookmarkIds(next);
  };

  const handleBulkMove = async (colId: string) => {
    const normalizedColId = colId || undefined;
    const ids = Array.from(selectedBookmarkIds);
    const targetCol = normalizedColId ? collections.find(c => c.id === normalizedColId) : undefined;
    const previousCols = new Map(bookmarks.filter(b => ids.includes(b.id)).map(b => [b.id, b.collectionId]));

    for (const id of ids) {
      await BookmarkRepository.update(id, { collectionId: normalizedColId });
    }
    setSelectedBookmarkIds(new Set());

    UndoManager.push(`Moved ${ids.length} bookmarks to ${targetCol?.name || 'Unsorted'}`, async () => {
      for (const [bmId, oldColId] of previousCols.entries()) {
        await BookmarkRepository.update(bmId, { collectionId: oldColId });
      }
    });
  };

  const handleBulkConvertToQuickLinks = async () => {
    const ids = Array.from(selectedBookmarkIds);
    const bms = bookmarks.filter(b => ids.includes(b.id));
    for (const bm of bms) {
      await ConversionService.bookmarkToQuickSite(bm, { duplicate: false });
    }
    setSelectedBookmarkIds(new Set());
  };

  const handleBulkConvertToArticles = async () => {
    const ids = Array.from(selectedBookmarkIds);
    const bms = bookmarks.filter(b => ids.includes(b.id));
    for (const bm of bms) {
      await ConversionService.bookmarkToArticle(bm, { duplicate: false });
    }
    setSelectedBookmarkIds(new Set());
  };

  const handleBulkAddTag = async (tag: string) => {
    const ids = Array.from(selectedBookmarkIds);
    for (const id of ids) {
      const bm = bookmarks.find(b => b.id === id);
      if (bm && !bm.tags?.includes(tag)) {
        await BookmarkRepository.update(id, { tags: [...(bm.tags || []), tag] });
      }
    }
    setSelectedBookmarkIds(new Set());
  };

  const handleBulkDelete = async () => {
    const ids = Array.from(selectedBookmarkIds);
    if (confirm(`Delete ${ids.length} selected bookmarks?`)) {
      for (const id of ids) {
        await BookmarkRepository.delete(id);
      }
      setSelectedBookmarkIds(new Set());
    }
  };

  const handleNavigate = (view: AppView) => {
    setCurrentView(view);
    if (view !== 'project') setActiveProjectId(null);
    if (view === 'quick_links') setQuickLinksCategoryFilter('all');
  };

  const openNewLinkModal = (type: LinkType = 'bookmark', category?: QuickSiteCategory) => {
    setEditingBookmark(null);
    setPresetUrlForBookmark('');
    setPresetLinkType(type);
    setPresetQuickCategory(category);
    setIsBookmarkModalOpen(true);
  };

  const selectedProject = projects.find(p => p.id === activeProjectId);
  const isEmptyDatabase = bookmarks.length === 0 && quickSites.length === 0 && articles.length === 0;

  return (
    <div className="min-h-screen bg-deck-bg text-deck-text bg-grid-pattern flex">
      {/* Compact Sidebar Navigation */}
      <AppSidebar
        currentView={currentView}
        onNavigate={handleNavigate}
        collapsed={sidebarCollapsed}
        onToggleCollapse={handleToggleSidebar}
        activeAccount={activeAccount}
        onOpenAccountManager={() => setIsAccountModalOpen(true)}
        theme={settings?.theme || 'dark'}
        onToggleTheme={handleToggleTheme}
        counts={{
          quickLinks: quickSites.filter(s => !s.isHidden).length,
          bookmarks: bookmarks.filter(b => !b.isArchived).length,
          projects: projects.length,
          unreadArticles: articles.filter(a => a.readingStatus === 'unread').length,
          collections: collections.length
        }}
      />

      {/* Main Content Shell */}
      <div className="flex-1 min-w-0 flex flex-col pb-16 md:pb-0">
        <AppHeader
          activeAccount={activeAccount}
          onOpenPalette={() => setIsPaletteOpen(true)}
          onNewBookmark={() => openNewLinkModal('bookmark')}
          onOpenRoutingLab={() => setIsRoutingLabOpen(true)}
          onOpenAccountManager={() => setIsAccountModalOpen(true)}
          onOpenImportExport={() => setIsImportExportOpen(true)}
          currentView={currentView}
          onNavigateView={handleNavigate}
        />

        <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6">
          {isEmptyDatabase && currentView !== 'settings' ? (
            <StarterPackPrompt
              onLoadStarterPack={handleLoadStarterPack}
              onImportBookmarks={() => setIsImportExportOpen(true)}
              onNewBookmark={() => openNewLinkModal('bookmark')}
            />
          ) : currentView === 'quick_links' ? (
            <QuickLinksView
              quickSites={quickSites}
              accounts={accounts}
              initialCategory={quickLinksCategoryFilter}
              onOpenSite={handleOpenQuickSite}
              onAddQuickSite={cat => openNewLinkModal('quick_site', cat)}
              onContextMenu={handleOpenContextMenuForQuickSite}
            />
          ) : currentView === 'bookmarks' ? (
            <BookmarksView
              bookmarks={bookmarks}
              projects={projects}
              projectResources={projectResources}
              collections={collections}
              accounts={accounts}
              selectedBookmarkIds={selectedBookmarkIds}
              onToggleSelectBookmark={handleToggleSelectBookmark}
              onSelectAllBookmarks={ids => setSelectedBookmarkIds(new Set(ids))}
              onNewBookmark={() => openNewLinkModal('bookmark')}
              onExportFiltered={filtered =>
                openScopedExport({
                  type: 'filtered',
                  filteredBookmarks: filtered,
                  label: `Filtered Bookmarks (${filtered.length})`
                })
              }
              onEditBookmark={b => {
                setEditingBookmark(b);
                setIsBookmarkModalOpen(true);
              }}
              onDeleteBookmark={async id => {
                const bm = bookmarks.find(b => b.id === id);
                await BookmarkRepository.delete(id);
                if (bm) {
                  UndoManager.push(`Deleted "${bm.title}"`, async () => {
                    await BookmarkRepository.create(bm);
                  });
                }
              }}
              onOpenBookmark={handleOpenBookmark}
              onRequestAccountPick={bm => setPickingAccountForBookmark(bm)}
              onBookmarkContextMenu={handleOpenContextMenuForBookmark}
            />
          ) : currentView === 'projects' ? (
            <ProjectsView
              projects={projects}
              bookmarks={bookmarks}
              projectResources={projectResources}
              accounts={accounts}
              onSelectProject={proj => {
                setActiveProjectId(proj.id);
                setCurrentView('project');
              }}
              onNewProject={() => {
                setEditingProject(null);
                setIsProjectModalOpen(true);
              }}
              onExportProject={proj =>
                openScopedExport({
                  type: 'project',
                  projectId: proj.id,
                  label: proj.name
                })
              }
              onOpenBookmark={handleOpenBookmark}
              onRequestAccountPick={bm => setPickingAccountForBookmark(bm)}
              onBookmarkContextMenu={handleOpenContextMenuForBookmark}
            />
          ) : currentView === 'project' && selectedProject ? (
            <ProjectDetailView
              project={selectedProject}
              bookmarks={bookmarks}
              projectResources={projectResources}
              accounts={accounts}
              collections={collections}
              onBack={() => {
                setCurrentView('projects');
                setActiveProjectId(null);
              }}
              onEditProject={proj => {
                setEditingProject(proj);
                setIsProjectModalOpen(true);
              }}
              onDeleteProject={async id => {
                await ProjectRepository.delete(id);
                setCurrentView('projects');
              }}
              onExportProject={proj =>
                openScopedExport({
                  type: 'project',
                  projectId: proj.id,
                  label: proj.name
                })
              }
              onNewBookmarkForProject={(projId, stage) => {
                setEditingBookmark(null);
                setPresetProjectId(projId);
                setPresetStage(stage);
                setPresetLinkType('bookmark');
                setIsBookmarkModalOpen(true);
              }}
              onLinkExistingBookmark={async (bookmarkId, projectId, purpose) => {
                await ProjectResourceRepository.linkBookmark({ bookmarkId, projectId, purpose });
              }}
              onUnlinkBookmark={async (projectId, bookmarkId) => {
                await ProjectResourceRepository.unlinkBookmark(projectId, bookmarkId);
              }}
              onTogglePinLink={async linkId => {
                await ProjectResourceRepository.togglePin(linkId);
              }}
              onEditBookmark={b => {
                setEditingBookmark(b);
                setIsBookmarkModalOpen(true);
              }}
              onDeleteBookmark={async id => {
                await BookmarkRepository.delete(id);
              }}
              onRequestAccountPick={bm => setPickingAccountForBookmark(bm)}
              onOpenBookmark={handleOpenBookmark}
              onBookmarkContextMenu={handleOpenContextMenuForBookmark}
            />
          ) : currentView === 'articles' ? (
            <ArticlesView
              articles={articles}
              onOpenArticle={handleOpenArticle}
              onNewArticle={() => openNewLinkModal('article')}
              onBackToDashboard={() => setCurrentView('home')}
              onContextMenu={handleOpenContextMenuForArticle}
            />
          ) : currentView === 'collections' ? (
            <CollectionsView
              collections={collections}
              bookmarks={bookmarks}
              articles={articles}
              projects={projects}
              accounts={accounts}
              onEditBookmark={b => {
                setEditingBookmark(b);
                setIsBookmarkModalOpen(true);
              }}
              onDeleteBookmark={async id => {
                await BookmarkRepository.delete(id);
              }}
              onRequestAccountPick={bm => setPickingAccountForBookmark(bm)}
              onOpenBookmark={handleOpenBookmark}
              onOpenArticle={handleOpenArticle}
              onNewBookmark={colId => {
                setEditingBookmark(null);
                setPresetCollectionId(colId);
                setPresetLinkType('bookmark');
                setIsBookmarkModalOpen(true);
              }}
              onExportCollection={colId =>
                openScopedExport({
                  type: 'collection',
                  collectionId: colId
                })
              }
              onRefresh={() => {}}
              onBookmarkContextMenu={handleOpenContextMenuForBookmark}
            />
          ) : currentView === 'settings' ? (
            <SettingsView
              settings={settings}
              accounts={accounts}
              stats={{
                quickSites: quickSites.length,
                hiddenQuickSites: quickSites.filter(s => s.isHidden).length,
                bookmarks: bookmarks.length,
                articles: articles.length,
                projects: projects.length,
                collections: collections.length
              }}
              onOpenAccountManager={() => setIsAccountModalOpen(true)}
              onOpenRoutingLab={() => setIsRoutingLabOpen(true)}
              onOpenImportExport={() => setIsImportExportOpen(true)}
              onLoadStarterPack={handleLoadStarterPack}
              onDeleteAll={() => setIsConfirmDeleteAllOpen(true)}
            />
          ) : (
            <LaunchpadHome
              quickSites={quickSites}
              bookmarks={bookmarks}
              projects={projects}
              collections={collections}
              accounts={accounts}
              articles={articles}
              quickAccessLimit={settings?.quickAccessLimit || 10}
              onOpenQuickSite={handleOpenQuickSite}
              onOpenBookmark={handleOpenBookmark}
              onRequestAccountPick={bm => setPickingAccountForBookmark(bm)}
              onOpenArticle={handleOpenArticle}
              onSelectProject={proj => {
                setActiveProjectId(proj.id);
                setCurrentView('project');
              }}
              onNavigateView={handleNavigate}
              onOpenQuickLinksCategory={cat => {
                setQuickLinksCategoryFilter(cat);
                setCurrentView('quick_links');
              }}
              onAddQuickSite={cat => openNewLinkModal('quick_site', cat)}
              onNewProject={() => {
                setEditingProject(null);
                setIsProjectModalOpen(true);
              }}
              onDropBookmarkToQuickSite={bmId => {
                const bm = bookmarks.find(b => b.id === bmId);
                if (bm) setDropConvertBookmark(bm);
              }}
              onContextMenuQuickSite={handleOpenContextMenuForQuickSite}
              onContextMenuBookmark={handleOpenContextMenuForBookmark}
              onContextMenuArticle={handleOpenContextMenuForArticle}
              onConvertToQuickSite={async bm => {
                const qs = await ConversionService.bookmarkToQuickSite(bm, { duplicate: false });
                UndoManager.push(`Converted "${bm.title}" to Quick Link`, async () => {
                  await ConversionService.quickSiteToBookmark(qs, bm.collectionId);
                });
              }}
              onConvertToArticle={async bm => {
                const art = await ConversionService.bookmarkToArticle(bm, { duplicate: false });
                UndoManager.push(`Converted "${bm.title}" to Article`, async () => {
                  await ConversionService.articleToBookmark(art, bm.collectionId);
                });
              }}
              onMoveToCollection={async (bm, colId) => {
                const prevColId = bm.collectionId;
                await BookmarkRepository.update(bm.id, { collectionId: colId });
                const colName = collections.find(c => c.id === colId)?.name || 'collection';
                UndoManager.push(`Moved "${bm.title}" to ${colName}`, async () => {
                  await BookmarkRepository.update(bm.id, { collectionId: prevColId });
                });
              }}
            />
          )}
        </main>
      </div>

      {/* Floating Bulk Action Bar */}
      {(currentView === 'bookmarks' || currentView === 'home') && selectedBookmarkIds.size > 0 && (
        <BulkActionBar
          selectedCount={selectedBookmarkIds.size}
          collections={collections}
          onMoveToCollection={handleBulkMove}
          onConvertToQuickLinks={handleBulkConvertToQuickLinks}
          onConvertToArticles={handleBulkConvertToArticles}
          onExportSelected={() =>
            openScopedExport({
              type: 'selected',
              selectedBookmarkIds: Array.from(selectedBookmarkIds),
              label: `${selectedBookmarkIds.size} Selected Bookmarks`
            })
          }
          onAddTag={handleBulkAddTag}
          onDeleteSelected={handleBulkDelete}
          onClearSelection={() => setSelectedBookmarkIds(new Set())}
        />
      )}

      {/* Command Palette (Ctrl+K) */}
      <CommandPalette
        isOpen={isPaletteOpen}
        onClose={() => setIsPaletteOpen(false)}
        bookmarks={bookmarks}
        quickSites={quickSites}
        articles={articles}
        projects={projects}
        collections={collections}
        accounts={accounts}
        onOpenBookmark={handleOpenBookmark}
        onOpenQuickSite={handleOpenQuickSite}
        onOpenArticle={handleOpenArticle}
        onSelectProject={proj => {
          setActiveProjectId(proj.id);
          setCurrentView('project');
        }}
        onSelectCollection={() => {
          setCurrentView('collections');
        }}
        onSelectCategory={cat => {
          setQuickLinksCategoryFilter(cat);
          setCurrentView('quick_links');
        }}
        onNewBookmark={() => openNewLinkModal('bookmark')}
        onNewProject={() => {
          setEditingProject(null);
          setIsProjectModalOpen(true);
        }}
        onOpenRoutingLab={() => setIsRoutingLabOpen(true)}
        onOpenAccountManager={() => setIsAccountModalOpen(true)}
        onOpenImportExport={() => setIsImportExportOpen(true)}
        onToggleTheme={handleToggleTheme}
        onDeleteAllBookmarks={() => setIsConfirmDeleteAllOpen(true)}
      />

      {/* Bookmark / Quick Link / Article Create Modal */}
      <BookmarkFormModal
        isOpen={isBookmarkModalOpen}
        onClose={() => {
          setIsBookmarkModalOpen(false);
          setEditingBookmark(null);
          setPresetUrlForBookmark('');
          setPresetQuickCategory(undefined);
          setPresetProjectId(undefined);
          setPresetStage(undefined);
          setPresetCollectionId(undefined);
        }}
        onSave={handleSaveBookmark}
        initialData={editingBookmark}
        initialUrl={presetUrlForBookmark}
        initialType={presetLinkType}
        initialCategory={presetQuickCategory}
        initialProjectId={presetProjectId}
        initialPurpose={presetStage ? normalizeProjectPurpose(presetStage) : undefined}
        initialCollectionId={presetCollectionId}
        projects={projects}
        projectResources={projectResources}
        collections={collections}
        accounts={accounts}
      />

      {/* Lightweight Quick Link Customize Popover */}
      <QuickSiteEditPopover
        site={editingQuickSite}
        accounts={accounts}
        onClose={() => setEditingQuickSite(null)}
        onSave={async (id, updates) => {
          await QuickSiteRepository.update(id, updates);
        }}
      />

      {/* Project Create/Edit Modal */}
      <ProjectFormModal
        isOpen={isProjectModalOpen}
        onClose={() => {
          setIsProjectModalOpen(false);
          setEditingProject(null);
        }}
        onSave={handleSaveProject}
        initialData={editingProject}
        accounts={accounts}
      />

      {/* Account Routing Lab */}
      <AccountRoutingLab
        isOpen={isRoutingLabOpen}
        onClose={() => setIsRoutingLabOpen(false)}
        accounts={accounts}
      />

      {/* Account Profiles Manager Modal */}
      <AccountProfilesModal
        isOpen={isAccountModalOpen}
        onClose={() => setIsAccountModalOpen(false)}
        accounts={accounts}
        onRefresh={() => {}}
      />

      {/* Browser Import / Export Modal */}
      <ImportExportModal
        isOpen={isImportExportOpen}
        onClose={() => {
          setIsImportExportOpen(false);
          setImportExportScope(undefined);
          setImportExportInitialTab('import');
        }}
        bookmarks={bookmarks}
        collections={collections}
        quickSites={quickSites}
        articles={articles}
        projects={projects}
        projectResources={projectResources}
        accounts={accounts}
        initialTab={importExportInitialTab}
        initialExportScope={importExportScope}
        onRefresh={() => {}}
        onDeleteAllBookmarks={() => setIsConfirmDeleteAllOpen(true)}
      />

      {/* Floating Account Picker for "Ask Every Time" */}
      <AccountPickerModal
        isOpen={!!pickingAccountForBookmark || !!pickingAccountForQuickSite}
        onClose={() => {
          setPickingAccountForBookmark(null);
          setPickingAccountForQuickSite(null);
        }}
        bookmark={
          pickingAccountForBookmark ||
          (pickingAccountForQuickSite
            ? {
                id: pickingAccountForQuickSite.id,
                title: pickingAccountForQuickSite.title,
                url: pickingAccountForQuickSite.url,
                cleanUrl: pickingAccountForQuickSite.cleanUrl,
                domain: pickingAccountForQuickSite.domain,
                tags: [],
                isFavorite: pickingAccountForQuickSite.isPinned,
                isPinned: pickingAccountForQuickSite.isPinned,
                isArchived: false,
                openCount: pickingAccountForQuickSite.openCount,
                createdAt: pickingAccountForQuickSite.createdAt,
                updatedAt: pickingAccountForQuickSite.updatedAt,
                sortOrder: pickingAccountForQuickSite.sortOrder
              }
            : null)
        }
        accounts={accounts}
        onSelectAccount={handleAccountPicked}
      />

      {/* Confirm Delete All Modal */}
      <ConfirmDeleteModal
        isOpen={isConfirmDeleteAllOpen}
        onClose={() => setIsConfirmDeleteAllOpen(false)}
        onConfirm={handleConfirmDeleteAll}
        title="Delete All Local Data"
        description="Are you sure you want to delete all Quick Links, Bookmarks, and Articles? This permanently clears your local database."
        confirmButtonText="Yes, Delete All"
        count={bookmarks.length + quickSites.length + articles.length}
      />

      {/* Global Clipboard Paste Listener */}
      <PasteHandler
        onAddFromPaste={url => {
          setEditingBookmark(null);
          setPresetUrlForBookmark(url);
          setPresetLinkType('bookmark');
          setIsBookmarkModalOpen(true);
        }}
      />

      {/* Universal Context Menu */}
      {contextMenu && (
        <ItemContextMenu
          item={contextMenu.item}
          x={contextMenu.x}
          y={contextMenu.y}
          collections={collections}
          projects={projects}
          accounts={accounts}
          onClose={() => setContextMenu(null)}
          onOpen={handleContextMenuOpen}
          onOpenWithAccount={handleContextMenuOpenWithAccount}
          onSetDefaultAccount={handleSetDefaultAccount}
          onEdit={handleEditContextMenuItem}
          onDelete={handleDeleteContextMenuItem}
          onConvert={handleConvertItem}
          onToggleFavorite={async item => {
            if (item.type === 'bookmark') {
              await BookmarkRepository.toggleFavorite(item.data.id);
            } else if (item.type === 'article') {
              await ArticleRepository.toggleFavorite(item.data.id);
            }
          }}
          onTogglePin={async item => {
            if (item.type === 'bookmark') {
              await BookmarkRepository.togglePin(item.data.id);
            } else if (item.type === 'quick_site') {
              await QuickSiteRepository.togglePin(item.data.id);
            }
          }}
          onMoveToCollection={async (bookmark, colId) => {
            const prevColId = bookmark.collectionId;
            await BookmarkRepository.update(bookmark.id, { collectionId: colId });
            const colName = collections.find(c => c.id === colId)?.name || 'Unsorted';
            UndoManager.push(`Moved "${bookmark.title}" to ${colName}`, async () => {
              await BookmarkRepository.update(bookmark.id, { collectionId: prevColId });
            });
          }}
          onMoveToProject={async (bookmark, projId) => {
            if (!projId) {
              const prevProjId = bookmark.projectId;
              await BookmarkRepository.update(bookmark.id, { projectId: undefined, projectStage: undefined });
              if (prevProjId) {
                await ProjectResourceRepository.unlinkBookmark(prevProjId, bookmark.id);
              }
              return;
            }
            await ProjectResourceRepository.linkBookmark({
              bookmarkId: bookmark.id,
              projectId: projId,
              purpose: bookmark.projectStage || 'other'
            });
            const projName = projects.find(p => p.id === projId)?.name || 'project';
            UndoManager.push(`Linked "${bookmark.title}" to ${projName}`, async () => {
              await ProjectResourceRepository.unlinkBookmark(projId, bookmark.id);
            });
          }}
          onToggleArchive={async bookmark => {
            await BookmarkRepository.update(bookmark.id, { isArchived: !bookmark.isArchived });
          }}
          onToggleHide={async site => {
            await QuickSiteRepository.toggleHide(site.id);
          }}
          onMoveQuickSiteCategory={async (site, category) => {
            const prevCat = site.category;
            await QuickSiteRepository.update(site.id, { category });
            UndoManager.push(`Moved "${site.title}" to ${category}`, async () => {
              await QuickSiteRepository.update(site.id, { category: prevCat });
            });
          }}
          onSetReadingStatus={async (article, status) => {
            await ArticleRepository.setStatus(article.id, status);
          }}
          onNewCollection={() => {
            setCurrentView('collections');
          }}
        />
      )}

      {/* Drag & Drop Convert to Quick Link Confirmation Modal */}
      <DropConvertModal
        isOpen={!!dropConvertBookmark}
        bookmark={dropConvertBookmark}
        onConfirm={handleConfirmDropConvert}
        onCancel={() => setDropConvertBookmark(null)}
      />

      {/* Global Temporary Undo Notification Toast */}
      <UndoToast />
    </div>
  );
}

export default App;
