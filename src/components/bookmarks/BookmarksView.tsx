import React, { useState, useMemo } from 'react';
import {
  Bookmark as BookmarkIcon,
  Search,
  LayoutGrid,
  List,
  Star,
  Clock,
  Flame,
  Archive,
  Plus,
  ExternalLink,
  MoreVertical,
  Layers,
  Folder,
  Download
} from 'lucide-react';
import type { Bookmark, Project, Collection, AccountProfile, ProjectResourceLink } from '../../core/types';
import { BookmarkCard } from './BookmarkCard';
import { ServiceIcon } from '../common/ServiceIcon';
import { AccountBadge } from '../common/AccountBadge';
import { StageBadge } from '../common/StageBadge';
import { BookmarkRepository } from '../../core/repositories/BookmarkRepository';
import { CollectionRepository } from '../../core/repositories/CollectionRepository';

interface BookmarksViewProps {
  bookmarks: Bookmark[];
  projects: Project[];
  projectResources?: ProjectResourceLink[];
  collections: Collection[];
  accounts: AccountProfile[];
  selectedBookmarkIds: Set<string>;
  onToggleSelectBookmark: (id: string) => void;
  onSelectAllBookmarks: (ids: string[]) => void;
  onNewBookmark: () => void;
  onExportFiltered?: (filtered: Bookmark[]) => void;
  onEditBookmark: (bm: Bookmark) => void;
  onDeleteBookmark: (id: string) => void;
  onOpenBookmark: (bm: Bookmark, account?: AccountProfile) => void;
  onRequestAccountPick: (bm: Bookmark) => void;
  onBookmarkContextMenu: (e: React.MouseEvent, bm: Bookmark) => void;
}

export const BookmarksView: React.FC<BookmarksViewProps> = ({
  bookmarks,
  projects,
  projectResources = [],
  collections,
  accounts,
  selectedBookmarkIds,
  onToggleSelectBookmark,
  onSelectAllBookmarks,
  onNewBookmark,
  onExportFiltered,
  onEditBookmark,
  onDeleteBookmark,
  onOpenBookmark,
  onRequestAccountPick,
  onBookmarkContextMenu
}) => {
  const [viewMode, setViewMode] = useState<'list' | 'grid'>('list');
  const [filterTab, setFilterTab] = useState<'all' | 'favorites' | 'recent' | 'frequent' | 'archived'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCollectionId, setSelectedCollectionId] = useState<string>('all');
  const [selectedProjectId, setSelectedProjectId] = useState<string>('all');
  const [selectedAccountId, setSelectedAccountId] = useState<string>('all');

  const projectsMap = useMemo(() => new Map(projects.map(p => [p.id, p])), [projects]);
  const collectionsMap = useMemo(() => new Map(collections.map(c => [c.id, c])), [collections]);
  const accountsMap = useMemo(() => new Map(accounts.map(a => [a.id, a])), [accounts]);

  const filteredBookmarks = useMemo(() => {
    let list = bookmarks.filter(b =>
      filterTab === 'archived' ? b.isArchived : !b.isArchived
    );

    if (filterTab === 'favorites') {
      list = list.filter(b => b.isFavorite || b.isPinned);
    } else if (filterTab === 'recent') {
      list = [...list]
        .filter(b => !!b.lastOpenedAt)
        .sort((a, b) => (b.lastOpenedAt || 0) - (a.lastOpenedAt || 0));
    } else if (filterTab === 'frequent') {
      list = [...list]
        .filter(b => b.openCount > 0)
        .sort((a, b) => b.openCount - a.openCount);
    }

    if (selectedCollectionId !== 'all') {
      list =
        selectedCollectionId === 'unassigned'
          ? list.filter(b => !b.collectionId)
          : list.filter(b => b.collectionId === selectedCollectionId);
    }

    if (selectedProjectId !== 'all') {
      const linkedForProject = new Set(
        projectResources.filter(pr => pr.projectId === selectedProjectId).map(pr => pr.bookmarkId)
      );
      const anyLinked = new Set(projectResources.map(pr => pr.bookmarkId));
      list =
        selectedProjectId === 'none'
          ? list.filter(b => !b.projectId && !anyLinked.has(b.id))
          : list.filter(b => b.projectId === selectedProjectId || linkedForProject.has(b.id));
    }

    if (selectedAccountId !== 'all') {
      list =
        selectedAccountId === 'default'
          ? list.filter(b => !b.accountProfileId)
          : list.filter(b => b.accountProfileId === selectedAccountId);
    }

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      list = list.filter(
        b =>
          b.title.toLowerCase().includes(q) ||
          b.domain.toLowerCase().includes(q) ||
          b.url.toLowerCase().includes(q) ||
          (b.notes || '').toLowerCase().includes(q) ||
          b.tags.some(t => t.toLowerCase().includes(q))
      );
    }

    return list;
  }, [
    bookmarks,
    filterTab,
    selectedCollectionId,
    selectedProjectId,
    selectedAccountId,
    searchQuery
  ]);

  const activeCount = bookmarks.filter(b => !b.isArchived).length;
  const archivedCount = bookmarks.filter(b => b.isArchived).length;
  const favoritesCount = bookmarks.filter(b => !b.isArchived && (b.isFavorite || b.isPinned)).length;

  const allVisibleSelected =
    filteredBookmarks.length > 0 &&
    filteredBookmarks.every(b => selectedBookmarkIds.has(b.id));

  return (
    <div className="space-y-5 pb-16">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-deck-border">
        <div>
          <div className="flex items-center gap-2.5">
            <BookmarkIcon className="w-5 h-5 text-deck-accent" />
            <h1 className="text-xl font-bold text-deck-text tracking-tight">Bookmarks</h1>
            <span className="px-2.5 py-0.5 text-xs font-mono rounded-full bg-deck-elevated border border-deck-border text-deck-text-secondary">
              {activeCount}
            </span>
          </div>
          <p className="text-xs text-deck-text-muted mt-1">
            Specific URLs, consoles, repositories, and project destinations. Right-click any item to convert to Quick Link or Article.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {/* Grid / List Toggle */}
          <div className="flex items-center p-1 rounded-xl bg-deck-card border border-deck-border">
            <button
              onClick={() => setViewMode('list')}
              title="Compact List View"
              className={`p-1.5 rounded-lg transition ${
                viewMode === 'list'
                  ? 'bg-deck-accent text-white shadow-sm'
                  : 'text-deck-text-muted hover:text-deck-text'
              }`}
            >
              <List size={15} />
            </button>
            <button
              onClick={() => setViewMode('grid')}
              title="Grid View"
              className={`p-1.5 rounded-lg transition ${
                viewMode === 'grid'
                  ? 'bg-deck-accent text-white shadow-sm'
                  : 'text-deck-text-muted hover:text-deck-text'
              }`}
            >
              <LayoutGrid size={15} />
            </button>
          </div>

          {onExportFiltered && filteredBookmarks.length > 0 && (
            <button
              onClick={() => onExportFiltered(filteredBookmarks)}
              className="px-3 py-2 rounded-xl bg-deck-card border border-deck-border hover:border-deck-accent text-deck-text-secondary hover:text-deck-accent text-xs font-medium flex items-center gap-1.5 transition"
              title="Export currently filtered bookmarks"
            >
              <Download size={14} />
              <span className="hidden sm:inline">Export ({filteredBookmarks.length})</span>
            </button>
          )}

          <button
            onClick={onNewBookmark}
            className="px-3.5 py-2 rounded-xl bg-deck-accent hover:opacity-90 text-white text-xs font-semibold flex items-center gap-1.5 shadow-sm transition"
          >
            <Plus size={14} />
            <span>Add Bookmark</span>
          </button>
        </div>
      </div>

      {/* Tabs + Search + Dropdown Filters */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 lg:pb-0 scrollbar-none">
          {[
            { id: 'all' as const, label: `All (${activeCount})`, icon: null },
            { id: 'favorites' as const, label: `Favorites (${favoritesCount})`, icon: Star },
            { id: 'recent' as const, label: 'Recent', icon: Clock },
            { id: 'frequent' as const, label: 'Top Used', icon: Flame },
            { id: 'archived' as const, label: `Archived (${archivedCount})`, icon: Archive }
          ].map(tab => {
            const Icon = tab.icon;
            const active = filterTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setFilterTab(tab.id)}
                className={`px-3 py-1.5 rounded-xl text-xs font-medium flex items-center gap-1.5 transition shrink-0 ${
                  active
                    ? 'bg-deck-accent text-white font-semibold shadow-sm'
                    : 'bg-deck-card border border-deck-border text-deck-text-secondary hover:text-deck-text'
                }`}
              >
                {Icon && <Icon size={12} />}
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Search */}
          <div className="relative flex-1 sm:flex-initial sm:w-56">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-deck-text-muted" />
            <input
              type="text"
              placeholder="Filter title, domain, tags..."
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-3 py-1.5 text-xs rounded-xl bg-deck-card border border-deck-border text-deck-text placeholder:text-deck-text-muted focus:outline-none focus:border-deck-accent"
            />
          </div>

          {/* Collection Filter */}
          <select
            value={selectedCollectionId}
            onChange={e => setSelectedCollectionId(e.target.value)}
            className="px-2.5 py-1.5 text-xs rounded-xl bg-deck-card border border-deck-border text-deck-text outline-none focus:border-deck-accent"
          >
            <option value="all">All Collections</option>
            <option value="unassigned">Unsorted</option>
            {[...collections]
              .sort((a, b) =>
                CollectionRepository.getFullPathName(collections, a.id).localeCompare(
                  CollectionRepository.getFullPathName(collections, b.id)
                )
              )
              .map(c => (
                <option key={c.id} value={c.id}>
                  {CollectionRepository.getFullPathName(collections, c.id)}
                </option>
              ))}
          </select>

          {/* Project Filter */}
          {projects.length > 0 && (
            <select
              value={selectedProjectId}
              onChange={e => setSelectedProjectId(e.target.value)}
              className="px-2.5 py-1.5 text-xs rounded-xl bg-deck-card border border-deck-border text-deck-text outline-none focus:border-deck-accent"
            >
              <option value="all">All Projects</option>
              <option value="none">No Project</option>
              {projects.map(p => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          )}

          {/* Account Filter */}
          {accounts.length > 0 && (
            <select
              value={selectedAccountId}
              onChange={e => setSelectedAccountId(e.target.value)}
              className="px-2.5 py-1.5 text-xs rounded-xl bg-deck-card border border-deck-border text-deck-text outline-none focus:border-deck-accent"
            >
              <option value="all">All Accounts</option>
              <option value="default">Browser Default</option>
              {accounts.map(a => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
            </select>
          )}
        </div>
      </div>

      {/* Results Header & Select All */}
      <div className="flex items-center justify-between text-xs text-deck-text-muted px-1">
        <div className="flex items-center gap-3">
          <label className="flex items-center gap-2 cursor-pointer select-none hover:text-deck-text">
            <input
              type="checkbox"
              checked={allVisibleSelected}
              onChange={() => {
                if (allVisibleSelected) {
                  onSelectAllBookmarks([]);
                } else {
                  onSelectAllBookmarks(filteredBookmarks.map(b => b.id));
                }
              }}
              className="rounded border-deck-border text-deck-accent focus:ring-0"
            />
            <span>Select all ({filteredBookmarks.length})</span>
          </label>
        </div>
        <span className="font-mono text-[11px]">
          Showing {filteredBookmarks.length} destination{filteredBookmarks.length === 1 ? '' : 's'}
        </span>
      </div>

      {/* Bookmarks Display */}
      {filteredBookmarks.length === 0 ? (
        <div className="p-12 text-center rounded-2xl bg-deck-card border border-dashed border-deck-border text-sm text-deck-text-muted">
          No bookmarks match the active filters.
        </div>
      ) : viewMode === 'list' ? (
        <div className="rounded-2xl bg-deck-card border border-deck-border divide-y divide-deck-border/70 overflow-hidden">
          {filteredBookmarks.map(b => {
            const project = b.projectId ? projectsMap.get(b.projectId) : undefined;
            const collection = b.collectionId ? collectionsMap.get(b.collectionId) : undefined;
            const account = b.accountProfileId ? accountsMap.get(b.accountProfileId) : undefined;
            const isSelected = selectedBookmarkIds.has(b.id);
            const isAsk = b.accountProfileId === 'ask';

            return (
              <div
                key={b.id}
                draggable
                onDragStart={e => {
                  e.dataTransfer.setData('text/plain', b.id);
                }}
                onContextMenu={e => {
                  e.preventDefault();
                  e.stopPropagation();
                  onBookmarkContextMenu(e, b);
                }}
                onClick={() =>
                  isAsk ? onRequestAccountPick(b) : onOpenBookmark(b, account)
                }
                className={`group flex items-center justify-between gap-3 px-4 py-2.5 cursor-pointer transition ${
                  isSelected
                    ? 'bg-deck-accent/10'
                    : 'hover:bg-deck-elevated/70'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0 flex-1">
                  <input
                    type="checkbox"
                    checked={isSelected}
                    onChange={e => {
                      e.stopPropagation();
                      onToggleSelectBookmark(b.id);
                    }}
                    onClick={e => e.stopPropagation()}
                    className={`w-3.5 h-3.5 rounded border-deck-border text-deck-accent focus:ring-0 cursor-pointer shrink-0 ${
                      isSelected ? 'opacity-100' : 'opacity-40 group-hover:opacity-100'
                    }`}
                  />

                  <div className="w-7 h-7 rounded-lg bg-deck-elevated border border-deck-border flex items-center justify-center shrink-0">
                    <ServiceIcon url={b.url} customFavicon={b.favicon} size={16} />
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="text-xs font-semibold text-deck-text group-hover:text-deck-accent truncate">
                        {b.title}
                      </span>
                      <span className="hidden sm:inline text-[11px] font-mono text-deck-text-muted truncate max-w-[200px]">
                        {b.domain}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Metadata Badges */}
                <div className="flex items-center gap-2 shrink-0" onClick={e => e.stopPropagation()}>
                  {project && (
                    <span
                      className="hidden md:inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-medium font-mono"
                      style={{ backgroundColor: `${project.color}18`, color: project.color }}
                    >
                      <Layers size={10} />
                      {project.name}
                    </span>
                  )}

                  {b.projectStage && (
                    <span className="hidden lg:inline-flex">
                      <StageBadge stage={b.projectStage} size="sm" />
                    </span>
                  )}

                  {!project && collection && (
                    <span className="hidden md:inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] bg-deck-elevated text-deck-text-secondary border border-deck-border">
                      <Folder size={10} />
                      {collection.name}
                    </span>
                  )}

                  {isAsk ? (
                    <AccountBadge isAskEveryTime />
                  ) : account ? (
                    <AccountBadge account={account} size="sm" />
                  ) : null}

                  <button
                    onClick={async e => {
                      e.stopPropagation();
                      await BookmarkRepository.toggleFavorite(b.id);
                    }}
                    title={b.isFavorite ? 'Unfavorite' : 'Favorite'}
                    className={`p-1 rounded transition ${
                      b.isFavorite
                        ? 'text-amber-400'
                        : 'text-deck-text-muted opacity-0 group-hover:opacity-100 hover:text-amber-400'
                    }`}
                  >
                    <Star size={14} className={b.isFavorite ? 'fill-amber-400' : ''} />
                  </button>

                  <button
                    onClick={e => {
                      e.stopPropagation();
                      onBookmarkContextMenu(e, b);
                    }}
                    title="Actions"
                    className="p-1 rounded text-deck-text-muted hover:text-deck-text hover:bg-deck-elevated transition"
                  >
                    <MoreVertical size={14} />
                  </button>

                  <button
                    onClick={e => {
                      e.stopPropagation();
                      isAsk ? onRequestAccountPick(b) : onOpenBookmark(b, account);
                    }}
                    title="Open link"
                    className="p-1 rounded text-deck-text-muted hover:text-deck-accent transition"
                  >
                    <ExternalLink size={14} />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3.5">
          {filteredBookmarks.map(b => (
            <BookmarkCard
              key={b.id}
              bookmark={b}
              project={b.projectId ? projectsMap.get(b.projectId) : undefined}
              collection={b.collectionId ? collectionsMap.get(b.collectionId) : undefined}
              account={b.accountProfileId ? accountsMap.get(b.accountProfileId) : undefined}
              accounts={accounts}
              isSelected={selectedBookmarkIds.has(b.id)}
              onToggleSelect={onToggleSelectBookmark}
              onContextMenu={onBookmarkContextMenu}
              onEdit={onEditBookmark}
              onDelete={onDeleteBookmark}
              onRequestAccountPick={onRequestAccountPick}
              onOpenBookmark={onOpenBookmark}
            />
          ))}
        </div>
      )}
    </div>
  );
};
