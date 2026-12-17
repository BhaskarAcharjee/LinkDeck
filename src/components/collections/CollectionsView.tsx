import React, { useState, useMemo } from 'react';
import {
  Folder,
  FolderOpen,
  FolderPlus,
  Plus,
  Trash2,
  GitMerge,
  Copy,
  Edit2,
  ArrowUpDown,
  ChevronRight,
  ChevronDown,
  Inbox,
  Download,
  Move,
  BookOpen,
  ExternalLink
} from 'lucide-react';
import type { Collection, Bookmark, Project, AccountProfile, Article } from '../../core/types';
import { BookmarkCard } from '../bookmarks/BookmarkCard';
import { CollectionRepository, type CollectionTreeNode } from '../../core/repositories/CollectionRepository';
import { BookmarkRepository } from '../../core/repositories/BookmarkRepository';
import { SafeDeleteCollectionModal } from './SafeDeleteCollectionModal';
import { MergeCollectionModal } from './MergeCollectionModal';
import { BulkActionBar } from '../bookmarks/BulkActionBar';
import { UndoManager } from '../../services/undo/undoManager';
import { ConversionService } from '../../services/conversion/conversionService';

interface CollectionsViewProps {
  collections: Collection[];
  bookmarks: Bookmark[];
  articles?: Article[];
  projects: Project[];
  accounts: AccountProfile[];
  onEditBookmark: (bookmark: Bookmark) => void;
  onDeleteBookmark: (bookmarkId: string) => void;
  onRequestAccountPick: (bookmark: Bookmark) => void;
  onOpenBookmark: (bookmark: Bookmark, account?: AccountProfile) => void;
  onOpenArticle?: (article: Article) => void;
  onNewBookmark: (collectionId?: string) => void;
  onExportCollection?: (collectionId: string) => void;
  onRefresh: () => void;
  onBookmarkContextMenu?: (e: React.MouseEvent, bookmark: Bookmark) => void;
}

export const CollectionsView: React.FC<CollectionsViewProps> = ({
  collections,
  bookmarks,
  articles = [],
  projects,
  accounts,
  onEditBookmark,
  onDeleteBookmark,
  onRequestAccountPick,
  onOpenBookmark,
  onOpenArticle,
  onNewBookmark,
  onExportCollection,
  onRefresh,
  onBookmarkContextMenu
}) => {
  const [selectedId, setSelectedId] = useState<string>(collections[0]?.id || 'unsorted');
  const [expandedIds, setExpandedIds] = useState<Set<string>>(
    () => new Set(collections.filter(c => !c.parentId).map(c => c.id))
  );
  const [includeSubfolders, setIncludeSubfolders] = useState(true);

  // Create folder / subfolder state
  const [isCreating, setIsCreating] = useState(false);
  const [createParentId, setCreateParentId] = useState<string | undefined>(undefined);
  const [newCollectionName, setNewCollectionName] = useState('');
  const [newCollectionDesc, setNewCollectionDesc] = useState('');

  // Edit / Rename Modal State
  const [editingCollection, setEditingCollection] = useState<Collection | null>(null);
  const [editName, setEditName] = useState('');
  const [editDesc, setEditDesc] = useState('');
  const [editParentId, setEditParentId] = useState<string>('');

  // Move Folder Modal State
  const [movingFolder, setMovingFolder] = useState<Collection | null>(null);
  const [moveTargetParentId, setMoveTargetParentId] = useState<string>('');

  // Delete & Merge Modals
  const [deleteTarget, setDeleteTarget] = useState<{ col: Collection; count: number } | null>(null);
  const [mergeTarget, setMergeTarget] = useState<Collection | null>(null);

  // Sorting & Drag
  const [sortBy, setSortBy] = useState<'recent' | 'name' | 'frequent'>('recent');
  const [dragOverColId, setDragOverColId] = useState<string | null>(null);
  const [selectedBookmarkIds, setSelectedBookmarkIds] = useState<Set<string>>(new Set());

  const projectsMap = useMemo(() => new Map(projects.map(p => [p.id, p])), [projects]);
  const collectionsMap = useMemo(() => new Map(collections.map(c => [c.id, c])), [collections]);
  const accountsMap = useMemo(() => new Map(accounts.map(a => [a.id, a])), [accounts]);

  const tree = useMemo(() => CollectionRepository.buildTree(collections), [collections]);

  const isUnsorted = selectedId === 'unsorted' || (!collectionsMap.has(selectedId) && collections.length === 0);
  const activeCollection = isUnsorted ? undefined : collectionsMap.get(selectedId) || collections[0];

  const breadcrumb = useMemo(() => {
    if (!activeCollection) return [];
    return CollectionRepository.getBreadcrumb(collections, activeCollection.id);
  }, [collections, activeCollection]);

  const unsortedCount = useMemo(
    () => bookmarks.filter(b => !b.isArchived && (!b.collectionId || !collectionsMap.has(b.collectionId))).length,
    [bookmarks, collectionsMap]
  );

  // Recursive count helper
  const getFolderItemCount = (colId: string, recursive = true): number => {
    const ids = recursive
      ? new Set([colId, ...CollectionRepository.getDescendantIds(collections, colId)])
      : new Set([colId]);
    const bmCount = bookmarks.filter(b => !b.isArchived && b.collectionId && ids.has(b.collectionId)).length;
    const artCount = articles.filter(a => a.collectionId && ids.has(a.collectionId)).length;
    return bmCount + artCount;
  };

  // Filtered bookmarks & articles for right pane
  const { visibleBookmarks, visibleArticles } = useMemo(() => {
    let bms: Bookmark[] = [];
    let arts: Article[] = [];

    if (!activeCollection) {
      bms = bookmarks.filter(b => !b.isArchived && (!b.collectionId || !collectionsMap.has(b.collectionId)));
      arts = articles.filter(a => !a.collectionId || !collectionsMap.has(a.collectionId));
    } else {
      const scopeIds = includeSubfolders
        ? new Set([activeCollection.id, ...CollectionRepository.getDescendantIds(collections, activeCollection.id)])
        : new Set([activeCollection.id]);
      bms = bookmarks.filter(b => !b.isArchived && b.collectionId && scopeIds.has(b.collectionId));
      arts = articles.filter(a => a.collectionId && scopeIds.has(a.collectionId));
    }

    if (sortBy === 'name') {
      bms = [...bms].sort((a, b) => a.title.localeCompare(b.title));
    } else if (sortBy === 'frequent') {
      bms = [...bms].sort((a, b) => (b.openCount || 0) - (a.openCount || 0));
    } else {
      bms = [...bms].sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
    }

    return { visibleBookmarks: bms, visibleArticles: arts };
  }, [activeCollection, bookmarks, articles, collections, collectionsMap, includeSubfolders, sortBy]);

  const directSubfolders = useMemo(() => {
    if (!activeCollection) return collections.filter(c => !c.parentId);
    return collections.filter(c => c.parentId === activeCollection.id);
  }, [collections, activeCollection]);

  const toggleExpand = (id: string) => {
    setExpandedIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleCreateCollection = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCollectionName.trim()) return;

    const created = await CollectionRepository.create({
      name: newCollectionName.trim(),
      slug: newCollectionName.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-'),
      description: newCollectionDesc.trim() || undefined,
      parentId: createParentId,
      sortOrder: collections.length + 1
    });

    if (createParentId) {
      setExpandedIds(prev => new Set(prev).add(createParentId));
    }
    setSelectedId(created.id);
    setNewCollectionName('');
    setNewCollectionDesc('');
    setCreateParentId(undefined);
    setIsCreating(false);
    onRefresh();
  };

  const handleSaveEditCollection = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingCollection || !editName.trim()) return;

    const oldName = editingCollection.name;
    const newName = editName.trim();
    const id = editingCollection.id;

    await CollectionRepository.update(id, {
      name: newName,
      slug: newName.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
      description: editDesc.trim() || undefined
    });

    if (editParentId !== (editingCollection.parentId || '')) {
      await CollectionRepository.move(id, editParentId || undefined);
    }

    UndoManager.push(`Renamed "${oldName}" to "${newName}"`, async () => {
      await CollectionRepository.update(id, { name: oldName });
      onRefresh();
    });

    setEditingCollection(null);
    onRefresh();
  };

  const handleConfirmMoveFolder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!movingFolder) return;
    const ok = await CollectionRepository.move(movingFolder.id, moveTargetParentId || undefined);
    if (!ok) {
      alert('Cannot move a folder into itself or one of its own subfolders.');
      return;
    }
    if (moveTargetParentId) {
      setExpandedIds(prev => new Set(prev).add(moveTargetParentId));
    }
    setMovingFolder(null);
    onRefresh();
  };

  const handleDuplicate = async (col: Collection) => {
    const duplicated = await CollectionRepository.duplicate(col.id);
    if (duplicated) {
      UndoManager.push(`Duplicated folder "${col.name}"`, async () => {
        await CollectionRepository.delete(duplicated.id);
        onRefresh();
      });
      onRefresh();
    }
  };

  const handleConfirmDelete = async (deleteContents: boolean) => {
    if (!deleteTarget) return;
    const { col } = deleteTarget;
    const nextSelection = col.parentId || 'unsorted';
    await CollectionRepository.safeDelete(col.id, deleteContents);
    setDeleteTarget(null);
    setSelectedId(nextSelection);
    onRefresh();
  };

  const handleConfirmMerge = async (targetColId: string) => {
    if (!mergeTarget) return;
    await CollectionRepository.merge(mergeTarget.id, targetColId);
    setMergeTarget(null);
    setSelectedId(targetColId);
    onRefresh();
  };

  // Drag & Drop onto folder (handles BOTH Bookmarks AND Folders!)
  const handleDropOnFolder = async (e: React.DragEvent, targetColId: string | undefined) => {
    e.preventDefault();
    e.stopPropagation();
    setDragOverColId(null);

    const draggedFolderId = e.dataTransfer.getData('text/collection-id');
    if (draggedFolderId) {
      if (draggedFolderId === targetColId) return;
      const ok = await CollectionRepository.move(draggedFolderId, targetColId);
      if (ok && targetColId) {
        setExpandedIds(prev => new Set(prev).add(targetColId));
      }
      onRefresh();
      return;
    }

    const bookmarkId = e.dataTransfer.getData('text/plain');
    if (!bookmarkId) return;
    const bm = bookmarks.find(b => b.id === bookmarkId);
    if (!bm || bm.collectionId === targetColId) return;

    const oldCollectionId = bm.collectionId;
    const targetName = targetColId ? collectionsMap.get(targetColId)?.name || 'folder' : 'Unsorted';

    await BookmarkRepository.update(bm.id, { collectionId: targetColId });
    onRefresh();

    UndoManager.push(`Moved "${bm.title}" to ${targetName}`, async () => {
      await BookmarkRepository.update(bm.id, { collectionId: oldCollectionId });
      onRefresh();
    });
  };

  // Selection helpers
  const handleToggleSelectBookmark = (bookmarkId: string) => {
    const next = new Set(selectedBookmarkIds);
    if (next.has(bookmarkId)) next.delete(bookmarkId);
    else next.add(bookmarkId);
    setSelectedBookmarkIds(next);
  };

  const handleBulkMove = async (colId: string) => {
    const ids = Array.from(selectedBookmarkIds);
    const targetCol = collections.find(c => c.id === colId);
    const previousCols = new Map(bookmarks.filter(b => ids.includes(b.id)).map(b => [b.id, b.collectionId]));

    for (const id of ids) {
      await BookmarkRepository.update(id, { collectionId: colId || undefined });
    }
    setSelectedBookmarkIds(new Set());
    onRefresh();

    UndoManager.push(`Moved ${ids.length} bookmarks to ${targetCol?.name || 'Unsorted'}`, async () => {
      for (const [bmId, oldColId] of previousCols.entries()) {
        await BookmarkRepository.update(bmId, { collectionId: oldColId });
      }
      onRefresh();
    });
  };

  const handleBulkConvertToQuickLinks = async () => {
    const ids = Array.from(selectedBookmarkIds);
    const bms = bookmarks.filter(b => ids.includes(b.id));
    for (const bm of bms) {
      await ConversionService.bookmarkToQuickSite(bm, { duplicate: false });
    }
    setSelectedBookmarkIds(new Set());
    onRefresh();
  };

  const handleBulkConvertToArticles = async () => {
    const ids = Array.from(selectedBookmarkIds);
    const bms = bookmarks.filter(b => ids.includes(b.id));
    for (const bm of bms) {
      await ConversionService.bookmarkToArticle(bm, { duplicate: false });
    }
    setSelectedBookmarkIds(new Set());
    onRefresh();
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
    onRefresh();
  };

  const handleBulkDelete = async () => {
    const ids = Array.from(selectedBookmarkIds);
    if (confirm(`Delete ${ids.length} selected bookmarks?`)) {
      for (const id of ids) {
        await BookmarkRepository.delete(id);
      }
      setSelectedBookmarkIds(new Set());
      onRefresh();
    }
  };

  const renderTreeNode = (node: CollectionTreeNode) => {
    const { collection: col, children, depth } = node;
    const isSelected = activeCollection?.id === col.id;
    const isExpanded = expandedIds.has(col.id);
    const hasChildren = children.length > 0;
    const count = getFolderItemCount(col.id, true);
    const isDragOver = dragOverColId === col.id;

    return (
      <div key={col.id} className="space-y-0.5">
        <div
          draggable
          onDragStart={e => {
            e.stopPropagation();
            e.dataTransfer.setData('text/collection-id', col.id);
          }}
          onDragOver={e => {
            e.preventDefault();
            e.stopPropagation();
            setDragOverColId(col.id);
          }}
          onDragLeave={() => setDragOverColId(null)}
          onDrop={e => handleDropOnFolder(e, col.id)}
          onClick={() => setSelectedId(col.id)}
          style={{ paddingLeft: `${8 + depth * 14}px` }}
          className={`group pr-2 py-1.5 rounded-xl flex items-center justify-between cursor-pointer transition ${
            isDragOver
              ? 'bg-deck-accent/20 border border-deck-accent'
              : isSelected
              ? 'bg-deck-card border border-deck-accent/40 text-deck-accent shadow-sm'
              : 'text-deck-text-secondary hover:bg-deck-card/70 hover:text-deck-text border border-transparent'
          }`}
        >
          <div className="flex items-center gap-1.5 min-w-0">
            <button
              type="button"
              onClick={e => {
                e.stopPropagation();
                toggleExpand(col.id);
              }}
              className={`p-0.5 rounded hover:bg-deck-elevated text-deck-text-muted shrink-0 ${
                hasChildren ? 'opacity-100' : 'opacity-20'
              }`}
            >
              {isExpanded ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
            </button>

            {isSelected || isExpanded ? (
              <FolderOpen size={15} className={isSelected ? 'text-deck-accent shrink-0' : 'text-amber-400 shrink-0'} />
            ) : (
              <Folder size={15} className="text-deck-text-muted shrink-0" />
            )}

            <span className="text-xs font-medium truncate">{col.name}</span>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-deck-elevated text-deck-text-muted">
              {count}
            </span>

            <button
              type="button"
              title="New subfolder"
              onClick={e => {
                e.stopPropagation();
                setCreateParentId(col.id);
                setIsCreating(true);
              }}
              className="opacity-0 group-hover:opacity-100 p-1 text-deck-text-muted hover:text-deck-accent transition"
            >
              <FolderPlus size={12} />
            </button>
          </div>
        </div>

        {hasChildren && isExpanded && (
          <div className="space-y-0.5">
            {children.map(child => renderTreeNode(child))}
          </div>
        )}
      </div>
    );
  };

  const validMoveParents = movingFolder
    ? collections.filter(
        c =>
          c.id !== movingFolder.id &&
          !CollectionRepository.getDescendantIds(collections, movingFolder.id).includes(c.id)
      )
    : [];

  return (
    <div className="grid grid-cols-1 md:grid-cols-4 gap-6 pb-16">
      {/* Left Sidebar: Hierarchical Folder Tree */}
      <div className="md:col-span-1 space-y-3">
        <div className="flex items-center justify-between pb-2 border-b border-deck-border">
          <span className="text-xs font-bold text-deck-text-secondary uppercase tracking-wider">
            Collections ({collections.length})
          </span>
          <button
            onClick={() => {
              setCreateParentId(undefined);
              setIsCreating(!isCreating);
            }}
            className="text-xs text-deck-accent hover:underline font-semibold flex items-center gap-1"
          >
            <Plus size={14} />
            <span>New Folder</span>
          </button>
        </div>

        {isCreating && (
          <form onSubmit={handleCreateCollection} className="p-3 rounded-xl bg-deck-card border border-deck-border space-y-2.5 shadow-sm">
            <div className="text-[11px] font-semibold text-deck-text-secondary">
              {createParentId
                ? `Subfolder in "${collectionsMap.get(createParentId)?.name}"`
                : 'New Root Folder'}
            </div>
            <input
              type="text"
              autoFocus
              placeholder="Folder name..."
              value={newCollectionName}
              onChange={e => setNewCollectionName(e.target.value)}
              className="w-full bg-deck-elevated border border-deck-border rounded-lg px-2.5 py-1.5 text-xs text-deck-text outline-none focus:border-deck-accent"
            />
            <input
              type="text"
              placeholder="Description (optional)..."
              value={newCollectionDesc}
              onChange={e => setNewCollectionDesc(e.target.value)}
              className="w-full bg-deck-elevated border border-deck-border rounded-lg px-2.5 py-1 text-[11px] text-deck-text outline-none focus:border-deck-accent"
            />
            <div className="flex justify-end gap-1.5 pt-1">
              <button
                type="button"
                onClick={() => {
                  setIsCreating(false);
                  setCreateParentId(undefined);
                }}
                className="px-2 py-1 text-[11px] text-deck-text-muted hover:text-deck-text"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-3 py-1 bg-deck-accent text-white font-semibold rounded-md text-[11px]"
              >
                Create
              </button>
            </div>
          </form>
        )}

        {/* Unsorted Destination */}
        <div
          onClick={() => setSelectedId('unsorted')}
          onDragOver={e => {
            e.preventDefault();
            setDragOverColId('unsorted');
          }}
          onDragLeave={() => setDragOverColId(null)}
          onDrop={e => handleDropOnFolder(e, undefined)}
          className={`px-3 py-2 rounded-xl flex items-center justify-between cursor-pointer transition ${
            dragOverColId === 'unsorted'
              ? 'bg-deck-accent/20 border border-deck-accent'
              : !activeCollection
              ? 'bg-deck-card border border-deck-accent/40 text-deck-accent shadow-sm'
              : 'text-deck-text-secondary hover:bg-deck-card/70 hover:text-deck-text border border-transparent'
          }`}
        >
          <div className="flex items-center gap-2">
            <Inbox size={15} />
            <span className="text-xs font-semibold">Unsorted</span>
          </div>
          <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-deck-elevated text-deck-text-muted">
            {unsortedCount}
          </span>
        </div>

        {/* Root Drop Zone when dragging nested folder back to root */}
        <div
          onDragOver={e => {
            if (e.dataTransfer.types.includes('text/collection-id')) {
              e.preventDefault();
              setDragOverColId('__root__');
            }
          }}
          onDragLeave={() => setDragOverColId(null)}
          onDrop={e => handleDropOnFolder(e, undefined)}
          className={`space-y-0.5 rounded-xl transition ${
            dragOverColId === '__root__' ? 'ring-2 ring-deck-accent/50 p-1' : ''
          }`}
        >
          {tree.map(node => renderTreeNode(node))}
        </div>
      </div>

      {/* Right Column: Breadcrumbs, Subfolders, Bookmarks & Articles */}
      <div className="md:col-span-3 space-y-4">
        {/* Breadcrumb Bar */}
        <div className="flex items-center gap-1.5 text-xs text-deck-text-muted flex-wrap">
          <button
            onClick={() => setSelectedId('unsorted')}
            className="hover:text-deck-text transition"
          >
            Collections
          </button>
          {!activeCollection ? (
            <>
              <ChevronRight size={12} />
              <span className="text-deck-text font-semibold">Unsorted</span>
            </>
          ) : (
            breadcrumb.map((crumb, idx) => (
              <React.Fragment key={crumb.id}>
                <ChevronRight size={12} />
                <button
                  onClick={() => setSelectedId(crumb.id)}
                  className={`transition ${
                    idx === breadcrumb.length - 1
                      ? 'text-deck-text font-semibold'
                      : 'hover:text-deck-text'
                  }`}
                >
                  {crumb.name}
                </button>
              </React.Fragment>
            ))
          )}
        </div>

        {/* Active Folder Header */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-3 border-b border-deck-border">
          <div>
            <h2 className="text-lg font-bold text-deck-text flex items-center gap-2">
              {activeCollection ? (
                <FolderOpen size={20} className="text-deck-accent" />
              ) : (
                <Inbox size={20} className="text-deck-accent" />
              )}
              <span>{activeCollection ? activeCollection.name : 'Unsorted Bookmarks'}</span>
            </h2>
            {activeCollection?.description && (
              <p className="text-xs text-deck-text-secondary mt-0.5">{activeCollection.description}</p>
            )}
            <p className="text-[11px] text-deck-text-muted mt-0.5">
              {visibleBookmarks.length} bookmark{visibleBookmarks.length === 1 ? '' : 's'}
              {visibleArticles.length > 0 ? ` • ${visibleArticles.length} article${visibleArticles.length === 1 ? '' : 's'}` : ''}
              {activeCollection && directSubfolders.length > 0 ? ` • ${directSubfolders.length} subfolder${directSubfolders.length === 1 ? '' : 's'}` : ''}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {activeCollection && (
              <label className="flex items-center gap-1.5 text-xs text-deck-text-secondary cursor-pointer px-2 py-1 rounded-lg bg-deck-card border border-deck-border">
                <input
                  type="checkbox"
                  checked={includeSubfolders}
                  onChange={e => setIncludeSubfolders(e.target.checked)}
                  className="rounded text-deck-accent focus:ring-0"
                />
                <span>Include subfolders</span>
              </label>
            )}

            <div className="flex items-center gap-1 bg-deck-card border border-deck-border rounded-xl p-1 text-xs">
              <ArrowUpDown size={13} className="text-deck-text-muted ml-1.5" />
              <select
                value={sortBy}
                onChange={e => setSortBy(e.target.value as any)}
                className="bg-transparent text-deck-text text-xs py-0.5 px-1.5 outline-none cursor-pointer"
              >
                <option value="recent">Recent</option>
                <option value="name">Name (A-Z)</option>
                <option value="frequent">Most Opened</option>
              </select>
            </div>

            {onExportCollection && (
              <button
                onClick={() => onExportCollection(activeCollection?.id || 'unsorted')}
                title="Export this folder and its subfolders"
                className="px-3 py-1.5 rounded-xl bg-deck-card hover:bg-deck-elevated border border-deck-border text-deck-text text-xs font-medium flex items-center gap-1.5 transition"
              >
                <Download size={13} className="text-emerald-400" />
                <span>Export Folder</span>
              </button>
            )}

            <button
              onClick={() => onNewBookmark(activeCollection?.id)}
              className="px-3.5 py-1.5 rounded-xl bg-deck-accent hover:opacity-90 text-white font-semibold text-xs flex items-center gap-1.5 shadow-sm transition"
            >
              <Plus size={14} />
              <span>Add Link</span>
            </button>
          </div>
        </div>

        {/* Folder Toolbar when viewing a Collection */}
        {activeCollection && (
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <button
              onClick={() => {
                setCreateParentId(activeCollection.id);
                setIsCreating(true);
              }}
              className="px-2.5 py-1 rounded-lg bg-deck-card border border-deck-border text-deck-text-secondary hover:text-deck-text flex items-center gap-1.5"
            >
              <FolderPlus size={13} />
              <span>Add Subfolder</span>
            </button>

            <button
              onClick={() => {
                setEditingCollection(activeCollection);
                setEditName(activeCollection.name);
                setEditDesc(activeCollection.description || '');
                setEditParentId(activeCollection.parentId || '');
              }}
              className="px-2.5 py-1 rounded-lg bg-deck-card border border-deck-border text-deck-text-secondary hover:text-deck-text flex items-center gap-1.5"
            >
              <Edit2 size={13} />
              <span>Rename</span>
            </button>

            <button
              onClick={() => {
                setMovingFolder(activeCollection);
                setMoveTargetParentId(activeCollection.parentId || '');
              }}
              className="px-2.5 py-1 rounded-lg bg-deck-card border border-deck-border text-deck-text-secondary hover:text-deck-text flex items-center gap-1.5"
            >
              <Move size={13} />
              <span>Move Folder</span>
            </button>

            <button
              onClick={() => handleDuplicate(activeCollection)}
              className="px-2.5 py-1 rounded-lg bg-deck-card border border-deck-border text-deck-text-secondary hover:text-deck-text flex items-center gap-1.5"
            >
              <Copy size={13} />
              <span>Duplicate</span>
            </button>

            <button
              onClick={() => setMergeTarget(activeCollection)}
              className="px-2.5 py-1 rounded-lg bg-deck-card border border-deck-border text-deck-text-secondary hover:text-deck-text flex items-center gap-1.5"
            >
              <GitMerge size={13} />
              <span>Merge</span>
            </button>

            <button
              onClick={() =>
                setDeleteTarget({
                  col: activeCollection,
                  count: getFolderItemCount(activeCollection.id, false)
                })
              }
              className="px-2.5 py-1 rounded-lg bg-rose-500/10 border border-rose-500/25 text-rose-500 hover:bg-rose-500/20 flex items-center gap-1.5"
            >
              <Trash2 size={13} />
              <span>Delete</span>
            </button>
          </div>
        )}

        {/* Subfolders Quick Grid */}
        {activeCollection && directSubfolders.length > 0 && (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2.5">
            {directSubfolders.map(sub => (
              <div
                key={sub.id}
                onClick={() => {
                  setSelectedId(sub.id);
                  setExpandedIds(prev => new Set(prev).add(activeCollection.id));
                }}
                onDragOver={e => {
                  e.preventDefault();
                  setDragOverColId(sub.id);
                }}
                onDragLeave={() => setDragOverColId(null)}
                onDrop={e => handleDropOnFolder(e, sub.id)}
                className={`p-3 rounded-xl bg-deck-card border cursor-pointer flex items-center justify-between gap-2 transition ${
                  dragOverColId === sub.id
                    ? 'border-deck-accent bg-deck-accent/10'
                    : 'border-deck-border hover:border-deck-accent/50'
                }`}
              >
                <div className="flex items-center gap-2 min-w-0">
                  <Folder size={15} className="text-amber-400 shrink-0" />
                  <span className="text-xs font-semibold text-deck-text truncate">{sub.name}</span>
                </div>
                <span className="text-[10px] font-mono text-deck-text-muted">
                  {getFolderItemCount(sub.id, true)}
                </span>
              </div>
            ))}
          </div>
        )}

        {/* Bookmarks Grid */}
        {visibleBookmarks.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {visibleBookmarks.map(b => (
              <BookmarkCard
                key={b.id}
                bookmark={b}
                project={b.projectId ? projectsMap.get(b.projectId) : undefined}
                collection={b.collectionId ? collectionsMap.get(b.collectionId) : undefined}
                account={b.accountProfileId ? accountsMap.get(b.accountProfileId) : undefined}
                accounts={accounts}
                isSelected={selectedBookmarkIds.has(b.id)}
                onToggleSelect={handleToggleSelectBookmark}
                onContextMenu={onBookmarkContextMenu}
                onEdit={onEditBookmark}
                onDelete={onDeleteBookmark}
                onRequestAccountPick={onRequestAccountPick}
                onOpenBookmark={onOpenBookmark}
              />
            ))}
          </div>
        ) : visibleArticles.length === 0 ? (
          <div className="p-12 text-center text-deck-text-muted text-sm border border-dashed border-deck-border rounded-2xl">
            This folder is empty. Drag and drop bookmarks here or click Add Link.
          </div>
        ) : null}

        {/* Articles inside Collection (when present) */}
        {visibleArticles.length > 0 && (
          <div className="space-y-2.5 pt-2">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-deck-text-secondary">
              <BookOpen size={14} className="text-emerald-400" />
              <span>Articles in this Collection ({visibleArticles.length})</span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {visibleArticles.map(art => (
                <button
                  key={art.id}
                  onClick={() => (onOpenArticle ? onOpenArticle(art) : window.open(art.url, '_blank', 'noopener,noreferrer'))}
                  className="p-3 rounded-xl bg-deck-card border border-deck-border hover:border-emerald-500/40 flex items-center justify-between gap-3 text-left transition"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-deck-text truncate">{art.title}</div>
                    <div className="text-[11px] font-mono text-deck-text-muted truncate">{art.domain}</div>
                  </div>
                  <ExternalLink size={13} className="text-deck-text-muted shrink-0" />
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Bulk Action Toolbar */}
      <BulkActionBar
        selectedCount={selectedBookmarkIds.size}
        collections={collections}
        onMoveToCollection={handleBulkMove}
        onConvertToQuickLinks={handleBulkConvertToQuickLinks}
        onConvertToArticles={handleBulkConvertToArticles}
        onAddTag={handleBulkAddTag}
        onDeleteSelected={handleBulkDelete}
        onClearSelection={() => setSelectedBookmarkIds(new Set())}
      />

      {/* Edit Collection Modal */}
      {editingCollection && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
          <form
            onSubmit={handleSaveEditCollection}
            className="w-full max-w-sm rounded-2xl bg-deck-card border border-deck-border p-5 shadow-2xl space-y-4"
          >
            <h3 className="text-sm font-bold text-deck-text">Edit Folder</h3>
            <div className="space-y-3">
              <div>
                <label className="text-xs text-deck-text-secondary block mb-1">Name</label>
                <input
                  type="text"
                  value={editName}
                  onChange={e => setEditName(e.target.value)}
                  className="w-full bg-deck-elevated border border-deck-border rounded-lg px-2.5 py-1.5 text-xs text-deck-text outline-none focus:border-deck-accent"
                />
              </div>
              <div>
                <label className="text-xs text-deck-text-secondary block mb-1">Description</label>
                <input
                  type="text"
                  value={editDesc}
                  onChange={e => setEditDesc(e.target.value)}
                  placeholder="Optional description..."
                  className="w-full bg-deck-elevated border border-deck-border rounded-lg px-2.5 py-1.5 text-xs text-deck-text outline-none focus:border-deck-accent"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2 border-t border-deck-border">
              <button
                type="button"
                onClick={() => setEditingCollection(null)}
                className="px-3 py-1.5 text-xs text-deck-text-muted hover:text-deck-text"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-3.5 py-1.5 bg-deck-accent text-white font-semibold text-xs rounded-lg"
              >
                Save Changes
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Move Folder Modal */}
      {movingFolder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
          <form
            onSubmit={handleConfirmMoveFolder}
            className="w-full max-w-sm rounded-2xl bg-deck-card border border-deck-border p-5 shadow-2xl space-y-4"
          >
            <h3 className="text-sm font-bold text-deck-text">Move "{movingFolder.name}"</h3>
            <div>
              <label className="text-xs text-deck-text-secondary block mb-1">Destination Parent Folder</label>
              <select
                value={moveTargetParentId}
                onChange={e => setMoveTargetParentId(e.target.value)}
                className="w-full bg-deck-elevated border border-deck-border rounded-lg px-2.5 py-2 text-xs text-deck-text outline-none focus:border-deck-accent"
              >
                <option value="">Top Level (Root)</option>
                {validMoveParents.map(c => (
                  <option key={c.id} value={c.id}>
                    {CollectionRepository.getFullPathName(collections, c.id)}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex justify-end gap-2 pt-2 border-t border-deck-border">
              <button
                type="button"
                onClick={() => setMovingFolder(null)}
                className="px-3 py-1.5 text-xs text-deck-text-muted hover:text-deck-text"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-3.5 py-1.5 bg-deck-accent text-white font-semibold text-xs rounded-lg"
              >
                Move Folder
              </button>
            </div>
          </form>
        </div>
      )}

      <SafeDeleteCollectionModal
        isOpen={deleteTarget !== null}
        collection={deleteTarget?.col || null}
        itemCount={deleteTarget?.count || 0}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />

      <MergeCollectionModal
        isOpen={mergeTarget !== null}
        sourceCollection={mergeTarget}
        collections={collections}
        onConfirm={handleConfirmMerge}
        onCancel={() => setMergeTarget(null)}
      />
    </div>
  );
};
