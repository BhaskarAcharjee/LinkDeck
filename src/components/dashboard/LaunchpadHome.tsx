import React, { useState, useMemo } from 'react';
import {
  Plus,
  ArrowRight,
  Layers,
  Star,
  Clock,
  BookOpen,
  CheckCircle,
  ExternalLink,
  X,
  Sparkles,
  Zap
} from 'lucide-react';
import type {
  QuickSite,
  QuickSiteCategory,
  Bookmark,
  Project,
  Collection,
  AccountProfile,
  Article
} from '../../core/types';
import { LAUNCHPAD_CATEGORIES, normalizeDisplayCategory } from '../../core/categories';
import { QuickSiteRepository } from '../../core/repositories/QuickSiteRepository';
import { ArticleRepository } from '../../core/repositories/ArticleRepository';
import { QuickLauncherTile } from '../quick-links/QuickLauncherTile';
import { ServiceIcon } from '../common/ServiceIcon';
import { AccountBadge } from '../common/AccountBadge';
import { SmartSuggestionsBar } from './SmartSuggestionsBar';
import type { AppView } from '../layout/AppSidebar';

interface LaunchpadHomeProps {
  quickSites: QuickSite[];
  bookmarks: Bookmark[];
  projects: Project[];
  collections: Collection[];
  accounts: AccountProfile[];
  articles: Article[];
  quickAccessLimit?: number;
  onOpenQuickSite: (site: QuickSite, account?: AccountProfile) => void;
  onOpenBookmark: (bookmark: Bookmark, account?: AccountProfile) => void;
  onRequestAccountPick: (bookmark: Bookmark) => void;
  onOpenArticle: (article: Article) => void;
  onSelectProject: (project: Project) => void;
  onNavigateView: (view: AppView) => void;
  onOpenQuickLinksCategory: (category: QuickSiteCategory) => void;
  onAddQuickSite: (category?: QuickSiteCategory) => void;
  onNewProject: () => void;
  onDropBookmarkToQuickSite: (bookmarkId: string) => void;
  onContextMenuQuickSite: (e: React.MouseEvent, site: QuickSite) => void;
  onContextMenuBookmark: (e: React.MouseEvent, bookmark: Bookmark) => void;
  onContextMenuArticle: (e: React.MouseEvent, article: Article) => void;
  onConvertToQuickSite: (bm: Bookmark) => Promise<void>;
  onConvertToArticle: (bm: Bookmark) => Promise<void>;
  onMoveToCollection: (bm: Bookmark, colId: string) => Promise<void>;
}

export const LaunchpadHome: React.FC<LaunchpadHomeProps> = ({
  quickSites,
  bookmarks,
  projects,
  collections,
  accounts,
  articles,
  quickAccessLimit = 10,
  onOpenQuickSite,
  onOpenBookmark,
  onRequestAccountPick,
  onOpenArticle,
  onSelectProject,
  onNavigateView,
  onOpenQuickLinksCategory,
  onAddQuickSite,
  onNewProject,
  onDropBookmarkToQuickSite,
  onContextMenuQuickSite,
  onContextMenuBookmark,
  onContextMenuArticle,
  onConvertToQuickSite,
  onConvertToArticle,
  onMoveToCollection
}) => {
  const [selectedCategoryTab, setSelectedCategoryTab] = useState<QuickSiteCategory | 'all'>('all');
  const [drawerCategory, setDrawerCategory] = useState<QuickSiteCategory | null>(null);
  const [isDragOverQuickAccess, setIsDragOverQuickAccess] = useState(false);
  const [draggingSiteId, setDraggingSiteId] = useState<string | null>(null);

  const accountsMap = useMemo(() => new Map(accounts.map(a => [a.id, a])), [accounts]);
  const visibleQuickSites = useMemo(() => quickSites.filter(s => !s.isHidden), [quickSites]);

  // 1. Quick Access: Top 6–10 pinned or frequently used launchers
  const quickAccessSites = useMemo(() => {
    return QuickSiteRepository.rankSites(visibleQuickSites, 'for_you').slice(0, quickAccessLimit);
  }, [visibleQuickSites, quickAccessLimit]);

  // 2. Populated Categories (avoid 0-item clutter)
  const categorizedGroups = useMemo(() => {
    return LAUNCHPAD_CATEGORIES.map(meta => {
      const items = QuickSiteRepository.rankSites(
        visibleQuickSites.filter(s => normalizeDisplayCategory(s.category) === meta.id),
        'all'
      );
      return { meta, items };
    }).filter(g => g.items.length > 0);
  }, [visibleQuickSites]);

  // 3. Important Bookmarks (favorites/pinned) & Recent Destinations
  const importantBookmarks = useMemo(() => {
    return bookmarks
      .filter(b => !b.isArchived && (b.isFavorite || b.isPinned))
      .sort((a, b) => (b.openCount || 0) - (a.openCount || 0))
      .slice(0, 5);
  }, [bookmarks]);

  const recentBookmarks = useMemo(() => {
    const withOpens = bookmarks
      .filter(b => !b.isArchived && !!b.lastOpenedAt)
      .sort((a, b) => (b.lastOpenedAt || 0) - (a.lastOpenedAt || 0));
    if (withOpens.length > 0) return withOpens.slice(0, 5);
    return bookmarks
      .filter(b => !b.isArchived)
      .sort((a, b) => b.createdAt - a.createdAt)
      .slice(0, 5);
  }, [bookmarks]);

  // 4. Unread / Reading Articles preview
  const unreadArticles = useMemo(() => {
    return articles
      .filter(a => a.readingStatus === 'unread' || a.readingStatus === 'reading')
      .slice(0, 4);
  }, [articles]);

  const handleTogglePin = async (site: QuickSite) => {
    await QuickSiteRepository.togglePin(site.id);
  };

  const handleReorderDrop = async (targetSiteId: string) => {
    if (!draggingSiteId || draggingSiteId === targetSiteId) return;
    const ordered = [...quickAccessSites];
    const fromIdx = ordered.findIndex(s => s.id === draggingSiteId);
    const toIdx = ordered.findIndex(s => s.id === targetSiteId);
    if (fromIdx === -1 || toIdx === -1) return;

    const [moved] = ordered.splice(fromIdx, 1);
    ordered.splice(toIdx, 0, moved);

    // Append remaining sites after the reordered Quick Access list
    const remaining = quickSites.filter(s => !ordered.some(o => o.id === s.id));
    await QuickSiteRepository.reorder([...ordered, ...remaining].map(s => s.id));
    setDraggingSiteId(null);
  };

  const nowTs = Date.now();
  const oneDayMs = 24 * 60 * 60 * 1000;

  const activeDrawerMeta = drawerCategory
    ? LAUNCHPAD_CATEGORIES.find(c => c.id === drawerCategory)
    : null;
  const activeDrawerItems = drawerCategory
    ? QuickSiteRepository.rankSites(
        visibleQuickSites.filter(s => normalizeDisplayCategory(s.category) === drawerCategory),
        'all'
      )
    : [];

  return (
    <div className="space-y-8 pb-8">
      {/* Non-intrusive Smart Suggestions */}
      <SmartSuggestionsBar
        bookmarks={bookmarks}
        quickSites={quickSites}
        collections={collections}
        onConvertToQuickSite={onConvertToQuickSite}
        onConvertToArticle={onConvertToArticle}
        onMoveToCollection={onMoveToCollection}
      />

      {/* 1. QUICK ACCESS (6-10 Top / Pinned Launcher Icons) */}
      <section
        onDragOver={e => {
          if (e.dataTransfer.types.includes('text/plain') && !draggingSiteId) {
            e.preventDefault();
            setIsDragOverQuickAccess(true);
          }
        }}
        onDragLeave={() => setIsDragOverQuickAccess(false)}
        onDrop={e => {
          setIsDragOverQuickAccess(false);
          if (draggingSiteId) return;
          const droppedId = e.dataTransfer.getData('text/plain');
          if (droppedId && bookmarks.some(b => b.id === droppedId)) {
            e.preventDefault();
            onDropBookmarkToQuickSite(droppedId);
          }
        }}
        className={`relative rounded-2xl bg-deck-card border p-5 sm:p-6 shadow-sm transition-all ${
          isDragOverQuickAccess
            ? 'border-amber-400 ring-2 ring-amber-400/25'
            : 'border-deck-border'
        }`}
      >
        {isDragOverQuickAccess && (
          <div className="absolute inset-0 z-20 rounded-2xl bg-amber-500/10 border-2 border-dashed border-amber-400 flex items-center justify-center backdrop-blur-[2px]">
            <span className="px-4 py-2 rounded-xl bg-deck-card border border-deck-border text-amber-400 font-semibold text-xs shadow-lg">
              Drop bookmark to pin as Quick Link
            </span>
          </div>
        )}

        <div className="flex items-center justify-between gap-3 mb-5">
          <div className="flex items-center gap-2.5">
            <div className="w-6 h-6 rounded-lg bg-deck-accent/15 text-deck-accent flex items-center justify-center">
              <Zap size={14} />
            </div>
            <h2 className="text-sm font-bold text-deck-text tracking-tight">Quick Access</h2>
            <span className="text-[11px] font-mono text-deck-text-muted">
              {quickAccessSites.length} pinned &amp; top
            </span>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={() => onNavigateView('quick_links')}
              className="text-xs font-medium text-deck-accent hover:underline flex items-center gap-1"
            >
              <span>All Launchers ({visibleQuickSites.length})</span>
              <ArrowRight size={13} />
            </button>
          </div>
        </div>

        <div className="grid grid-cols-4 sm:grid-cols-6 md:grid-cols-8 lg:grid-cols-11 gap-4 sm:gap-5">
          {quickAccessSites.map(site => (
            <QuickLauncherTile
              key={site.id}
              site={site}
              account={site.accountProfileId ? accountsMap.get(site.accountProfileId) : undefined}
              size="lg"
              isRecent={!!site.lastOpenedAt && nowTs - site.lastOpenedAt < oneDayMs}
              onOpen={s => onOpenQuickSite(s)}
              onTogglePin={handleTogglePin}
              onContextMenu={onContextMenuQuickSite}
              onDragStartSite={id => setDraggingSiteId(id)}
              onDropOnSite={handleReorderDrop}
            />
          ))}

          {/* Add Launcher Tile */}
          <button
            onClick={() => onAddQuickSite()}
            className="group flex flex-col items-center cursor-pointer focus:outline-none"
          >
            <div className="w-[60px] h-[60px] sm:w-16 sm:h-16 rounded-2xl border-2 border-dashed border-deck-border hover:border-deck-accent/60 bg-deck-elevated/40 hover:bg-deck-accent/10 flex items-center justify-center transition-all duration-150">
              <Plus className="w-6 h-6 text-deck-text-muted group-hover:text-deck-accent transition-colors" />
            </div>
            <span className="mt-2 text-[12px] font-medium text-deck-text-muted group-hover:text-deck-text">
              Add
            </span>
          </button>
        </div>
      </section>

      {/* 2. CATEGORY-BASED QUICK LAUNCHERS (Contextual Visibility, Max 6 per card + View All) */}
      {categorizedGroups.length > 0 && (
        <section className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Sparkles size={15} className="text-deck-accent" />
              <h2 className="text-xs font-bold uppercase tracking-wider text-deck-text-secondary">
                Launch by Category
              </h2>
            </div>

            {/* Category Context Switcher */}
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0 scrollbar-none">
              <button
                onClick={() => setSelectedCategoryTab('all')}
                className={`px-3 py-1.5 rounded-full text-xs font-medium transition shrink-0 ${
                  selectedCategoryTab === 'all'
                    ? 'bg-deck-accent text-white font-semibold shadow-sm'
                    : 'bg-deck-card border border-deck-border text-deck-text-secondary hover:text-deck-text'
                }`}
              >
                Overview
              </button>
              {categorizedGroups.map(({ meta, items }) => {
                const active = selectedCategoryTab === meta.id;
                return (
                  <button
                    key={meta.id}
                    onClick={() => setSelectedCategoryTab(meta.id)}
                    className={`px-3 py-1.5 rounded-full text-xs font-medium transition shrink-0 flex items-center gap-1.5 ${
                      active
                        ? 'bg-deck-accent text-white font-semibold shadow-sm'
                        : 'bg-deck-card border border-deck-border text-deck-text-secondary hover:text-deck-text'
                    }`}
                  >
                    <span>{meta.shortLabel}</span>
                    <span className={`text-[10px] font-mono ${active ? 'opacity-90' : 'text-deck-text-muted'}`}>
                      {items.length}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {selectedCategoryTab === 'all' ? (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {categorizedGroups.map(({ meta, items }) => {
                const previewItems = items.slice(0, 6);
                return (
                  <div
                    key={meta.id}
                    className="rounded-2xl bg-deck-card border border-deck-border p-4 flex flex-col justify-between gap-4 hover:border-deck-borderLight transition"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className="w-2.5 h-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: meta.accentColor }}
                        />
                        <h3 className="text-sm font-bold text-deck-text truncate">
                          {meta.label}
                        </h3>
                        <span className="text-[11px] font-mono px-1.5 py-0.5 rounded-md bg-deck-elevated text-deck-text-muted">
                          {items.length}
                        </span>
                      </div>

                      <button
                        onClick={() => setDrawerCategory(meta.id)}
                        className="text-xs font-semibold text-deck-accent hover:underline flex items-center gap-1 shrink-0"
                      >
                        <span>View All</span>
                        <ArrowRight size={12} />
                      </button>
                    </div>

                    <div className="grid grid-cols-3 sm:grid-cols-6 md:grid-cols-3 lg:grid-cols-6 gap-3 pt-1">
                      {previewItems.map(site => (
                        <QuickLauncherTile
                          key={site.id}
                          site={site}
                          account={site.accountProfileId ? accountsMap.get(site.accountProfileId) : undefined}
                          size="md"
                          draggable={false}
                          onOpen={s => onOpenQuickSite(s)}
                          onTogglePin={handleTogglePin}
                          onContextMenu={onContextMenuQuickSite}
                        />
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            (() => {
              const focused = categorizedGroups.find(g => g.meta.id === selectedCategoryTab);
              if (!focused) return null;
              return (
                <div className="rounded-2xl bg-deck-card border border-deck-border p-5 space-y-4">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2.5">
                      <span
                        className="w-2.5 h-2.5 rounded-full"
                        style={{ backgroundColor: focused.meta.accentColor }}
                      />
                      <h3 className="text-sm font-bold text-deck-text">{focused.meta.label}</h3>
                      <span className="text-xs text-deck-text-muted">{focused.meta.description}</span>
                    </div>
                    <button
                      onClick={() => onAddQuickSite(focused.meta.id)}
                      className="text-xs font-semibold text-deck-accent hover:underline flex items-center gap-1"
                    >
                      <Plus size={13} />
                      <span>Add to {focused.meta.shortLabel}</span>
                    </button>
                  </div>

                  <div className="grid grid-cols-4 sm:grid-cols-6 md:grid-cols-8 lg:grid-cols-10 gap-4">
                    {focused.items.map(site => (
                      <QuickLauncherTile
                        key={site.id}
                        site={site}
                        account={site.accountProfileId ? accountsMap.get(site.accountProfileId) : undefined}
                        size="lg"
                        draggable={false}
                        onOpen={s => onOpenQuickSite(s)}
                        onTogglePin={handleTogglePin}
                        onContextMenu={onContextMenuQuickSite}
                      />
                    ))}
                  </div>
                </div>
              );
            })()
          )}
        </section>
      )}

      {/* 3. PROJECT WORKSPACES & SHORTCUTS */}
      {projects.length > 0 && (
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Layers size={15} className="text-violet-400" />
              <h2 className="text-xs font-bold uppercase tracking-wider text-deck-text-secondary">
                Projects &amp; Developer Workspaces
              </h2>
            </div>

            <div className="flex items-center gap-3">
              <button
                onClick={onNewProject}
                className="text-xs font-medium text-deck-text-secondary hover:text-deck-text flex items-center gap-1"
              >
                <Plus size={13} />
                <span>New Project</span>
              </button>
              <button
                onClick={() => onNavigateView('projects')}
                className="text-xs font-semibold text-deck-accent hover:underline flex items-center gap-1"
              >
                <span>All Projects</span>
                <ArrowRight size={13} />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {projects.slice(0, 6).map(proj => {
              const projLinks = bookmarks.filter(b => b.projectId === proj.id && !b.isArchived);
              const projAccount = proj.defaultAccountProfileId
                ? accountsMap.get(proj.defaultAccountProfileId)
                : undefined;

              return (
                <div
                  key={proj.id}
                  className="rounded-2xl bg-deck-card border border-deck-border hover:border-deck-accent/40 p-4 space-y-3 transition"
                >
                  <div
                    onClick={() => onSelectProject(proj)}
                    className="flex items-center justify-between gap-2 cursor-pointer group"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div
                        className="w-9 h-9 rounded-xl flex items-center justify-center text-white font-bold text-xs shrink-0 shadow-sm"
                        style={{ backgroundColor: proj.color }}
                      >
                        <Layers size={17} />
                      </div>
                      <div className="min-w-0">
                        <h3 className="text-sm font-bold text-deck-text group-hover:text-deck-accent transition truncate">
                          {proj.name}
                        </h3>
                        <p className="text-[11px] font-mono text-deck-text-muted">
                          {projLinks.length} resources
                        </p>
                      </div>
                    </div>

                    {projAccount && <AccountBadge account={projAccount} size="sm" />}
                  </div>

                  {/* Direct 1-click project destination pills */}
                  {projLinks.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {projLinks.slice(0, 4).map(link => {
                        const acc = link.accountProfileId
                          ? accountsMap.get(link.accountProfileId)
                          : projAccount;
                        return (
                          <button
                            key={link.id}
                            onClick={() => onOpenBookmark(link, acc)}
                            onContextMenu={e => {
                              e.preventDefault();
                              onContextMenuBookmark(e, link);
                            }}
                            title={link.title}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-deck-elevated hover:bg-deck-hover border border-deck-border text-[11px] font-medium text-deck-text-secondary hover:text-deck-text transition max-w-[165px]"
                          >
                            <ServiceIcon url={link.url} customFavicon={link.favicon} size={13} />
                            <span className="truncate">{link.title.replace(`${proj.name} - `, '').replace(`${proj.name} — `, '')}</span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* 4. IMPORTANT BOOKMARKS & RECENT DESTINATIONS */}
      {(importantBookmarks.length > 0 || recentBookmarks.length > 0) && (
        <section className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* Important / Starred Bookmarks */}
          <div className="rounded-2xl bg-deck-card border border-deck-border p-4 space-y-3">
            <div className="flex items-center justify-between pb-2 border-b border-deck-border">
              <div className="flex items-center gap-2">
                <Star size={14} className="text-amber-400 fill-amber-400" />
                <h3 className="text-xs font-bold uppercase tracking-wider text-deck-text-secondary">
                  Important Bookmarks
                </h3>
              </div>
              <button
                onClick={() => onNavigateView('bookmarks')}
                className="text-xs font-semibold text-deck-accent hover:underline flex items-center gap-1"
              >
                <span>All Bookmarks ({bookmarks.filter(b => !b.isArchived).length})</span>
                <ArrowRight size={12} />
              </button>
            </div>

            {importantBookmarks.length > 0 ? (
              <div className="divide-y divide-deck-border/60">
                {importantBookmarks.map(bm => {
                  const acc = bm.accountProfileId ? accountsMap.get(bm.accountProfileId) : undefined;
                  return (
                    <button
                      key={bm.id}
                      onClick={() =>
                        bm.accountProfileId === 'ask'
                          ? onRequestAccountPick(bm)
                          : onOpenBookmark(bm, acc)
                      }
                      onContextMenu={e => {
                        e.preventDefault();
                        onContextMenuBookmark(e, bm);
                      }}
                      className="w-full flex items-center justify-between gap-3 py-2.5 px-2 -mx-2 rounded-xl hover:bg-deck-elevated/70 transition text-left group"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="w-7 h-7 rounded-lg bg-deck-elevated border border-deck-border flex items-center justify-center shrink-0">
                          <ServiceIcon url={bm.url} customFavicon={bm.favicon} size={16} />
                        </div>
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-deck-text group-hover:text-deck-accent truncate">
                            {bm.title}
                          </div>
                          <div className="text-[11px] font-mono text-deck-text-muted truncate">
                            {bm.domain}
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        {acc && <AccountBadge account={acc} size="sm" />}
                        <ExternalLink size={12} className="text-deck-text-muted opacity-0 group-hover:opacity-100 transition" />
                      </div>
                    </button>
                  );
                })}
              </div>
            ) : (
              <div className="py-6 text-center text-xs text-deck-text-muted">
                Star or pin bookmarks to keep important destinations here.
              </div>
            )}
          </div>

          {/* Recent Destinations */}
          <div className="rounded-2xl bg-deck-card border border-deck-border p-4 space-y-3">
            <div className="flex items-center justify-between pb-2 border-b border-deck-border">
              <div className="flex items-center gap-2">
                <Clock size={14} className="text-cyan-400" />
                <h3 className="text-xs font-bold uppercase tracking-wider text-deck-text-secondary">
                  Recent Destinations
                </h3>
              </div>
              <button
                onClick={() => onNavigateView('bookmarks')}
                className="text-xs font-semibold text-deck-accent hover:underline flex items-center gap-1"
              >
                <span>Browse All</span>
                <ArrowRight size={12} />
              </button>
            </div>

            <div className="divide-y divide-deck-border/60">
              {recentBookmarks.map(bm => {
                const acc = bm.accountProfileId ? accountsMap.get(bm.accountProfileId) : undefined;
                return (
                  <button
                    key={bm.id}
                    onClick={() =>
                      bm.accountProfileId === 'ask'
                        ? onRequestAccountPick(bm)
                        : onOpenBookmark(bm, acc)
                    }
                    onContextMenu={e => {
                      e.preventDefault();
                      onContextMenuBookmark(e, bm);
                    }}
                    className="w-full flex items-center justify-between gap-3 py-2.5 px-2 -mx-2 rounded-xl hover:bg-deck-elevated/70 transition text-left group"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-7 h-7 rounded-lg bg-deck-elevated border border-deck-border flex items-center justify-center shrink-0">
                        <ServiceIcon url={bm.url} customFavicon={bm.favicon} size={16} />
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-deck-text group-hover:text-deck-accent truncate">
                          {bm.title}
                        </div>
                        <div className="text-[11px] font-mono text-deck-text-muted truncate">
                          {bm.domain}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      {acc && <AccountBadge account={acc} size="sm" />}
                      <ExternalLink size={12} className="text-deck-text-muted opacity-0 group-hover:opacity-100 transition" />
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </section>
      )}

      {/* 5. READ LATER / ARTICLES PREVIEW */}
      {unreadArticles.length > 0 && (
        <section className="rounded-2xl bg-deck-card border border-deck-border p-5 space-y-4">
          <div className="flex items-center justify-between pb-2.5 border-b border-deck-border">
            <div className="flex items-center gap-2">
              <BookOpen size={15} className="text-emerald-400" />
              <h3 className="text-xs font-bold uppercase tracking-wider text-deck-text-secondary">
                Read Later
              </h3>
              <span className="px-2 py-0.5 text-[11px] font-medium rounded-full bg-emerald-500/15 text-emerald-400 border border-emerald-500/25">
                {articles.filter(a => a.readingStatus === 'unread').length} unread
              </span>
            </div>

            <button
              onClick={() => onNavigateView('articles')}
              className="text-xs font-semibold text-deck-accent hover:underline flex items-center gap-1"
            >
              <span>View All ({articles.length})</span>
              <ArrowRight size={13} />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {unreadArticles.map(art => (
              <div
                key={art.id}
                onClick={() => onOpenArticle(art)}
                onContextMenu={e => {
                  e.preventDefault();
                  e.stopPropagation();
                  onContextMenuArticle(e, art);
                }}
                className="group p-3.5 rounded-xl bg-deck-elevated/60 hover:bg-deck-elevated border border-deck-border hover:border-emerald-500/40 flex flex-col justify-between gap-3 cursor-pointer transition"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-1.5">
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-emerald-400 truncate">
                      {art.source || art.domain}
                    </span>
                    <span className="text-[10px] text-deck-text-muted shrink-0">
                      {art.estimatedReadingTime || 4} min
                    </span>
                  </div>
                  <h4 className="text-xs font-semibold text-deck-text group-hover:text-deck-accent line-clamp-2 leading-snug">
                    {art.title}
                  </h4>
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-deck-border/60">
                  <span className="text-[10px] font-mono text-deck-text-muted truncate max-w-[130px]">
                    {art.domain}
                  </span>
                  <button
                    onClick={async e => {
                      e.stopPropagation();
                      await ArticleRepository.setStatus(art.id, 'read');
                    }}
                    title="Mark as Read"
                    className="p-1 rounded-md text-deck-text-muted hover:text-emerald-400 hover:bg-deck-card transition"
                  >
                    <CheckCircle size={14} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* CATEGORY FOCUS DRAWER / MODAL ("View All" for any category without leaving Home) */}
      {drawerCategory && activeDrawerMeta && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm"
          onClick={() => setDrawerCategory(null)}
        >
          <div
            onClick={e => e.stopPropagation()}
            className="w-full max-w-2xl rounded-2xl bg-deck-card border border-deck-border shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-150"
          >
            <div className="flex items-center justify-between px-5 py-4 border-b border-deck-border bg-deck-elevated/60">
              <div className="flex items-center gap-2.5">
                <span
                  className="w-3 h-3 rounded-full"
                  style={{ backgroundColor: activeDrawerMeta.accentColor }}
                />
                <div>
                  <h3 className="text-sm font-bold text-deck-text">{activeDrawerMeta.label}</h3>
                  <p className="text-[11px] text-deck-text-muted">{activeDrawerMeta.description}</p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={() => {
                    const cat = drawerCategory;
                    setDrawerCategory(null);
                    onOpenQuickLinksCategory(cat);
                  }}
                  className="px-2.5 py-1.5 rounded-lg text-xs font-medium text-deck-accent hover:bg-deck-accent/10 transition"
                >
                  Open in Quick Links
                </button>
                <button
                  onClick={() => setDrawerCategory(null)}
                  className="p-1.5 rounded-lg text-deck-text-muted hover:text-deck-text hover:bg-deck-hover transition"
                >
                  <X size={16} />
                </button>
              </div>
            </div>

            <div className="p-6 max-h-[65vh] overflow-y-auto">
              <div className="grid grid-cols-4 sm:grid-cols-6 gap-5">
                {activeDrawerItems.map(site => (
                  <QuickLauncherTile
                    key={site.id}
                    site={site}
                    account={site.accountProfileId ? accountsMap.get(site.accountProfileId) : undefined}
                    size="lg"
                    draggable={false}
                    onOpen={s => {
                      onOpenQuickSite(s);
                      setDrawerCategory(null);
                    }}
                    onTogglePin={handleTogglePin}
                    onContextMenu={onContextMenuQuickSite}
                  />
                ))}

                <button
                  onClick={() => {
                    const cat = drawerCategory;
                    setDrawerCategory(null);
                    onAddQuickSite(cat);
                  }}
                  className="group flex flex-col items-center cursor-pointer"
                >
                  <div className="w-[60px] h-[60px] sm:w-16 sm:h-16 rounded-2xl border-2 border-dashed border-deck-border hover:border-deck-accent/60 bg-deck-elevated/40 flex items-center justify-center transition">
                    <Plus className="w-6 h-6 text-deck-text-muted group-hover:text-deck-accent" />
                  </div>
                  <span className="mt-2 text-[12px] font-medium text-deck-text-muted">Add</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
