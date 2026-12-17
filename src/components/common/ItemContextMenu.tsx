import React, { useState, useRef, useEffect } from 'react';
import {
  ExternalLink,
  Users,
  Star,
  Pin,
  Folder,
  Briefcase,
  Zap,
  BookOpen,
  Copy,
  Edit2,
  Archive,
  Trash2,
  EyeOff,
  CheckCircle,
  Clock,
  ChevronRight,
  Plus,
  Tag,
  Check
} from 'lucide-react';
import type {
  Bookmark,
  QuickSite,
  QuickSiteCategory,
  Article,
  Collection,
  Project,
  AccountProfile,
  ReadingStatus
} from '../../core/types';
import { LAUNCHPAD_CATEGORIES, normalizeDisplayCategory } from '../../core/categories';
import { CollectionRepository } from '../../core/repositories/CollectionRepository';

export type ContextMenuItem =
  | { type: 'bookmark'; data: Bookmark }
  | { type: 'quick_site'; data: QuickSite }
  | { type: 'article'; data: Article };

interface ItemContextMenuProps {
  item: ContextMenuItem;
  x: number;
  y: number;
  collections: Collection[];
  projects: Project[];
  accounts: AccountProfile[];
  onClose: () => void;
  onOpen: (item: ContextMenuItem, inNewTab?: boolean) => void;
  onOpenWithAccount?: (item: ContextMenuItem, account: AccountProfile) => void;
  onSetDefaultAccount?: (item: ContextMenuItem, accountId?: string) => void;
  onEdit: (item: ContextMenuItem) => void;
  onDelete: (item: ContextMenuItem) => void;
  onConvert: (
    item: ContextMenuItem,
    targetType: 'bookmark' | 'quick_site' | 'article',
    duplicate?: boolean,
    collectionId?: string
  ) => void;
  onToggleFavorite?: (item: ContextMenuItem) => void;
  onTogglePin?: (item: ContextMenuItem) => void;
  onMoveToCollection?: (bookmark: Bookmark, collectionId?: string) => void;
  onMoveToProject?: (bookmark: Bookmark, projectId?: string) => void;
  onToggleArchive?: (bookmark: Bookmark) => void;
  onNewCollection?: () => void;
  onToggleHide?: (site: QuickSite) => void;
  onMoveQuickSiteCategory?: (site: QuickSite, category: QuickSiteCategory) => void;
  onSetReadingStatus?: (article: Article, status: ReadingStatus) => void;
}

export const ItemContextMenu: React.FC<ItemContextMenuProps> = ({
  item,
  x,
  y,
  collections,
  projects,
  accounts,
  onClose,
  onOpen,
  onOpenWithAccount,
  onSetDefaultAccount,
  onEdit,
  onDelete,
  onConvert,
  onToggleFavorite,
  onTogglePin,
  onMoveToCollection,
  onMoveToProject,
  onToggleArchive,
  onNewCollection,
  onToggleHide,
  onMoveQuickSiteCategory,
  onSetReadingStatus
}) => {
  const menuRef = useRef<HTMLDivElement>(null);
  const [activeSubmenu, setActiveSubmenu] = useState<string | null>(null);

  const menuWidth = 232;
  const menuHeight = 380;
  const clampedX = Math.max(10, Math.min(x, window.innerWidth - menuWidth - 20));
  const clampedY = Math.max(10, Math.min(y, window.innerHeight - menuHeight - 20));
  const openSubmenuLeft = clampedX + menuWidth + 220 > window.innerWidth;

  useEffect(() => {
    const handleOutsideClick = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        onClose();
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };

    window.addEventListener('mousedown', handleOutsideClick);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('mousedown', handleOutsideClick);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [onClose]);

  const isBookmark = item.type === 'bookmark';
  const isQuickSite = item.type === 'quick_site';
  const isArticle = item.type === 'article';

  const submenuPositionClass = openSubmenuLeft
    ? 'right-full top-0 mr-1'
    : 'left-full top-0 ml-1';

  const currentAccountId =
    isBookmark || isQuickSite ? item.data.accountProfileId : undefined;

  return (
    <div
      ref={menuRef}
      style={{ left: clampedX, top: clampedY }}
      className="fixed z-50 w-58 rounded-xl bg-deck-card/95 backdrop-blur-xl border border-deck-border shadow-2xl p-1.5 text-xs text-deck-text animate-in fade-in zoom-in-95 duration-100"
    >
      {/* Title Header */}
      <div className="px-2.5 py-1.5 border-b border-deck-border mb-1 flex items-center justify-between gap-2">
        <span className="font-semibold text-deck-text truncate max-w-[140px]">
          {item.data.title}
        </span>
        <span className="text-[10px] uppercase font-mono px-1.5 py-0.5 rounded bg-deck-elevated text-deck-text-muted shrink-0">
          {item.type === 'quick_site' ? 'Quick Link' : item.type}
        </span>
      </div>

      {/* 1. Open Actions */}
      <button
        onClick={() => {
          onOpen(item, false);
          onClose();
        }}
        className="w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg hover:bg-deck-elevated transition-colors text-left"
      >
        <ExternalLink className="w-3.5 h-3.5 text-deck-text-muted" />
        <span>Open</span>
      </button>

      {/* Account Submenu */}
      {(isBookmark || isQuickSite) && accounts.length > 0 && (
        <div
          className="relative"
          onMouseEnter={() => setActiveSubmenu('account')}
          onMouseLeave={() => setActiveSubmenu(null)}
        >
          <button className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg hover:bg-deck-elevated transition-colors text-left">
            <div className="flex items-center gap-2.5">
              <Users className="w-3.5 h-3.5 text-cyan-400" />
              <span>Google Account</span>
            </div>
            <ChevronRight className="w-3 h-3 text-deck-text-muted" />
          </button>

          {activeSubmenu === 'account' && (
            <div className={`absolute ${submenuPositionClass} w-56 rounded-xl bg-deck-card/95 backdrop-blur-xl border border-deck-border shadow-2xl p-1.5 space-y-1`}>
              <div className="px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-deck-text-muted">
                Open once or set default
              </div>
              {accounts.map(acc => {
                const isDefaultAcc = currentAccountId === acc.id;
                return (
                  <div key={acc.id} className="flex items-center justify-between gap-1 rounded-lg hover:bg-deck-elevated px-1">
                    <button
                      onClick={() => {
                        onOpenWithAccount?.(item, acc);
                        onClose();
                      }}
                      className="flex-1 flex items-center gap-2 py-1.5 px-1.5 text-left min-w-0"
                    >
                      <span
                        className="w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-bold text-white shrink-0"
                        style={{ backgroundColor: acc.avatarColor }}
                      >
                        {acc.avatarLetter}
                      </span>
                      <div className="min-w-0">
                        <div className="truncate font-medium text-deck-text">{acc.name}</div>
                        <div className="text-[10px] text-deck-text-muted">u/{acc.googleAuthUserIndex}</div>
                      </div>
                    </button>
                    {onSetDefaultAccount && (
                      <button
                        onClick={() => {
                          onSetDefaultAccount(item, isDefaultAcc ? undefined : acc.id);
                          onClose();
                        }}
                        className={`px-1.5 py-0.5 rounded text-[10px] font-medium shrink-0 transition ${
                          isDefaultAcc
                            ? 'bg-amber-500/20 text-amber-400'
                            : 'text-deck-text-muted hover:text-deck-text hover:bg-deck-hover'
                        }`}
                        title={isDefaultAcc ? 'Clear default account' : 'Set as default account'}
                      >
                        {isDefaultAcc ? 'Default' : 'Set'}
                      </button>
                    )}
                  </div>
                );
              })}
              {onSetDefaultAccount && (
                <button
                  onClick={() => {
                    onSetDefaultAccount(item, 'ask');
                    onClose();
                  }}
                  className={`w-full flex items-center justify-between px-2 py-1.5 rounded-lg hover:bg-deck-elevated text-left ${
                    currentAccountId === 'ask' ? 'text-amber-400 font-semibold' : 'text-deck-text-secondary'
                  }`}
                >
                  <span>Ask Every Time</span>
                  {currentAccountId === 'ask' && <Check className="w-3 h-3" />}
                </button>
              )}
            </div>
          )}
        </div>
      )}

      <div className="my-1 border-t border-deck-border" />

      {/* 2. Bookmark Specific */}
      {isBookmark && (
        <>
          <button
            onClick={() => {
              onToggleFavorite?.(item);
              onClose();
            }}
            className="w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg hover:bg-deck-elevated transition-colors text-left"
          >
            <Star
              className={`w-3.5 h-3.5 ${
                (item.data as Bookmark).isFavorite
                  ? 'text-amber-400 fill-amber-400'
                  : 'text-deck-text-muted'
              }`}
            />
            <span>{(item.data as Bookmark).isFavorite ? 'Remove Favorite' : 'Add to Favorites'}</span>
          </button>

          <button
            onClick={() => {
              onTogglePin?.(item);
              onClose();
            }}
            className="w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg hover:bg-deck-elevated transition-colors text-left"
          >
            <Pin
              className={`w-3.5 h-3.5 ${
                (item.data as Bookmark).isPinned ? 'text-cyan-400 fill-cyan-400' : 'text-deck-text-muted'
              }`}
            />
            <span>{(item.data as Bookmark).isPinned ? 'Unpin' : 'Pin Bookmark'}</span>
          </button>

          {/* Move to Collection Submenu */}
          <div
            className="relative"
            onMouseEnter={() => setActiveSubmenu('collection')}
            onMouseLeave={() => setActiveSubmenu(null)}
          >
            <button className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg hover:bg-deck-elevated transition-colors text-left">
              <div className="flex items-center gap-2.5">
                <Folder className="w-3.5 h-3.5 text-indigo-400" />
                <span>Move to Collection</span>
              </div>
              <ChevronRight className="w-3 h-3 text-deck-text-muted" />
            </button>

            {activeSubmenu === 'collection' && (
              <div className={`absolute ${submenuPositionClass} w-60 max-h-64 overflow-y-auto rounded-xl bg-deck-card/95 backdrop-blur-xl border border-deck-border shadow-2xl p-1.5 space-y-1`}>
                <button
                  onClick={() => {
                    onMoveToCollection?.(item.data as Bookmark, undefined);
                    onClose();
                  }}
                  className="w-full flex items-center gap-2 px-2 py-1.5 rounded-lg hover:bg-deck-elevated transition-colors text-left text-deck-text-muted"
                >
                  <span>Unsorted</span>
                </button>
                {[...collections]
                  .sort((a, b) =>
                    CollectionRepository.getFullPathName(collections, a.id).localeCompare(
                      CollectionRepository.getFullPathName(collections, b.id)
                    )
                  )
                  .map(col => (
                    <button
                      key={col.id}
                      onClick={() => {
                        onMoveToCollection?.(item.data as Bookmark, col.id);
                        onClose();
                      }}
                      className={`w-full flex items-center justify-between px-2 py-1.5 rounded-lg hover:bg-deck-elevated transition-colors text-left ${
                        (item.data as Bookmark).collectionId === col.id ? 'text-deck-accent font-semibold' : ''
                      }`}
                    >
                      <span className="truncate">{CollectionRepository.getFullPathName(collections, col.id)}</span>
                    </button>
                  ))}
                {onNewCollection && (
                  <>
                    <div className="border-t border-deck-border my-1" />
                    <button
                      onClick={() => {
                        onNewCollection();
                        onClose();
                      }}
                      className="w-full flex items-center gap-1.5 px-2 py-1.5 rounded-lg text-deck-accent hover:bg-deck-elevated transition-colors text-left"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>New Collection</span>
                    </button>
                  </>
                )}
              </div>
            )}
          </div>

          {/* Move to Project Submenu */}
          {projects.length > 0 && (
            <div
              className="relative"
              onMouseEnter={() => setActiveSubmenu('project')}
              onMouseLeave={() => setActiveSubmenu(null)}
            >
              <button className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg hover:bg-deck-elevated transition-colors text-left">
                <div className="flex items-center gap-2.5">
                  <Briefcase className="w-3.5 h-3.5 text-cyan-400" />
                  <span>Link to Project</span>
                </div>
                <ChevronRight className="w-3 h-3 text-deck-text-muted" />
              </button>

              {activeSubmenu === 'project' && (
                <div className={`absolute ${submenuPositionClass} w-52 max-h-64 overflow-y-auto rounded-xl bg-deck-card/95 backdrop-blur-xl border border-deck-border shadow-2xl p-1.5 space-y-1`}>
                  <button
                    onClick={() => {
                      onMoveToProject?.(item.data as Bookmark, undefined);
                      onClose();
                    }}
                    className="w-full flex items-center gap-2 px-2 py-1.5 rounded-lg hover:bg-deck-elevated transition-colors text-left text-deck-text-muted"
                  >
                    <span>None (Unassign)</span>
                  </button>
                  {projects.map(proj => (
                    <button
                      key={proj.id}
                      onClick={() => {
                        onMoveToProject?.(item.data as Bookmark, proj.id);
                        onClose();
                      }}
                      className={`w-full flex items-center justify-between px-2 py-1.5 rounded-lg hover:bg-deck-elevated transition-colors text-left ${
                        (item.data as Bookmark).projectId === proj.id ? 'text-deck-accent font-semibold' : ''
                      }`}
                    >
                      <span className="truncate">{proj.name}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </>
      )}

      {/* QuickSite Specific Pin / Hide / Category */}
      {isQuickSite && (
        <>
          <button
            onClick={() => {
              onTogglePin?.(item);
              onClose();
            }}
            className="w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg hover:bg-deck-elevated transition-colors text-left"
          >
            <Pin
              className={`w-3.5 h-3.5 ${
                (item.data as QuickSite).isPinned ? 'text-amber-400 fill-amber-400' : 'text-deck-text-muted'
              }`}
            />
            <span>{(item.data as QuickSite).isPinned ? 'Unpin from Quick Access' : 'Pin to Quick Access'}</span>
          </button>

          {onMoveQuickSiteCategory && (
            <div
              className="relative"
              onMouseEnter={() => setActiveSubmenu('qs_category')}
              onMouseLeave={() => setActiveSubmenu(null)}
            >
              <button className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg hover:bg-deck-elevated transition-colors text-left">
                <div className="flex items-center gap-2.5">
                  <Tag className="w-3.5 h-3.5 text-violet-400" />
                  <span>Change Category</span>
                </div>
                <ChevronRight className="w-3 h-3 text-deck-text-muted" />
              </button>

              {activeSubmenu === 'qs_category' && (
                <div className={`absolute ${submenuPositionClass} w-52 rounded-xl bg-deck-card/95 backdrop-blur-xl border border-deck-border shadow-2xl p-1.5 space-y-1`}>
                  {LAUNCHPAD_CATEGORIES.map(cat => {
                    const isCurr = normalizeDisplayCategory((item.data as QuickSite).category) === cat.id;
                    return (
                      <button
                        key={cat.id}
                        onClick={() => {
                          onMoveQuickSiteCategory(item.data as QuickSite, cat.id);
                          onClose();
                        }}
                        className={`w-full flex items-center justify-between px-2 py-1.5 rounded-lg hover:bg-deck-elevated text-left ${
                          isCurr ? 'text-deck-accent font-semibold' : 'text-deck-text'
                        }`}
                      >
                        <span>{cat.label}</span>
                        {isCurr && <Check className="w-3 h-3" />}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          <button
            onClick={() => {
              onToggleHide?.(item.data as QuickSite);
              onClose();
            }}
            className="w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg hover:bg-deck-elevated transition-colors text-left"
          >
            <EyeOff className="w-3.5 h-3.5 text-deck-text-muted" />
            <span>{(item.data as QuickSite).isHidden ? 'Show on Home' : 'Hide from Home'}</span>
          </button>
        </>
      )}

      {/* Article Specific Reading Status */}
      {isArticle && (
        <>
          <button
            onClick={() => {
              const current = (item.data as Article).readingStatus;
              onSetReadingStatus?.(item.data as Article, current === 'read' ? 'unread' : 'read');
              onClose();
            }}
            className="w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg hover:bg-deck-elevated transition-colors text-left"
          >
            <CheckCircle className="w-3.5 h-3.5 text-emerald-400" />
            <span>{(item.data as Article).readingStatus === 'read' ? 'Mark Unread' : 'Mark Read'}</span>
          </button>

          <div
            className="relative"
            onMouseEnter={() => setActiveSubmenu('readingStatus')}
            onMouseLeave={() => setActiveSubmenu(null)}
          >
            <button className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg hover:bg-deck-elevated transition-colors text-left">
              <div className="flex items-center gap-2.5">
                <Clock className="w-3.5 h-3.5 text-emerald-400" />
                <span>Reading Status</span>
              </div>
              <ChevronRight className="w-3 h-3 text-deck-text-muted" />
            </button>

            {activeSubmenu === 'readingStatus' && (
              <div className={`absolute ${submenuPositionClass} w-44 rounded-xl bg-deck-card/95 backdrop-blur-xl border border-deck-border shadow-2xl p-1.5 space-y-1`}>
                {(['unread', 'reading', 'read', 'archived'] as ReadingStatus[]).map(status => (
                  <button
                    key={status}
                    onClick={() => {
                      onSetReadingStatus?.(item.data as Article, status);
                      onClose();
                    }}
                    className={`w-full flex items-center justify-between px-2 py-1.5 rounded-lg hover:bg-deck-elevated transition-colors text-left capitalize ${
                      (item.data as Article).readingStatus === status ? 'text-emerald-400 font-semibold' : ''
                    }`}
                  >
                    <span>{status}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </>
      )}

      <div className="my-1 border-t border-deck-border" />

      {/* 3. Conversions */}
      {!isQuickSite && (
        <button
          onClick={() => {
            onConvert(item, 'quick_site', false);
            onClose();
          }}
          className="w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg hover:bg-deck-elevated transition-colors text-left"
        >
          <Zap className="w-3.5 h-3.5 text-amber-400" />
          <span>Convert to Quick Link</span>
        </button>
      )}

      {!isArticle && (
        <button
          onClick={() => {
            onConvert(item, 'article', false);
            onClose();
          }}
          className="w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg hover:bg-deck-elevated transition-colors text-left"
        >
          <BookOpen className="w-3.5 h-3.5 text-emerald-400" />
          <span>Convert to Article</span>
        </button>
      )}

      {!isBookmark && (
        <button
          onClick={() => {
            onConvert(item, 'bookmark', false);
            onClose();
          }}
          className="w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg hover:bg-deck-elevated transition-colors text-left"
        >
          <Folder className="w-3.5 h-3.5 text-cyan-400" />
          <span>Convert to Bookmark</span>
        </button>
      )}

      {/* Duplicate Submenu */}
      <div
        className="relative"
        onMouseEnter={() => setActiveSubmenu('duplicate')}
        onMouseLeave={() => setActiveSubmenu(null)}
      >
        <button className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg hover:bg-deck-elevated transition-colors text-left">
          <div className="flex items-center gap-2.5">
            <Copy className="w-3.5 h-3.5 text-deck-text-muted" />
            <span>Duplicate as...</span>
          </div>
          <ChevronRight className="w-3 h-3 text-deck-text-muted" />
        </button>

        {activeSubmenu === 'duplicate' && (
          <div className={`absolute ${submenuPositionClass} w-44 rounded-xl bg-deck-card/95 backdrop-blur-xl border border-deck-border shadow-2xl p-1.5 space-y-1`}>
            <button
              onClick={() => {
                onConvert(item, 'bookmark', true);
                onClose();
              }}
              className="w-full px-2 py-1.5 rounded-lg hover:bg-deck-elevated transition-colors text-left"
            >
              Bookmark
            </button>
            <button
              onClick={() => {
                onConvert(item, 'quick_site', true);
                onClose();
              }}
              className="w-full px-2 py-1.5 rounded-lg hover:bg-deck-elevated transition-colors text-left"
            >
              Quick Link
            </button>
            <button
              onClick={() => {
                onConvert(item, 'article', true);
                onClose();
              }}
              className="w-full px-2 py-1.5 rounded-lg hover:bg-deck-elevated transition-colors text-left"
            >
              Article
            </button>
          </div>
        )}
      </div>

      <div className="my-1 border-t border-deck-border" />

      {/* 4. Edit, Archive, Delete */}
      <button
        onClick={() => {
          onEdit(item);
          onClose();
        }}
        className="w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg hover:bg-deck-elevated transition-colors text-left"
      >
        <Edit2 className="w-3.5 h-3.5 text-deck-text-muted" />
        <span>{isQuickSite ? 'Customize / Rename' : 'Edit'}</span>
      </button>

      {isBookmark && onToggleArchive && (
        <button
          onClick={() => {
            onToggleArchive(item.data as Bookmark);
            onClose();
          }}
          className="w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg hover:bg-deck-elevated transition-colors text-left"
        >
          <Archive className="w-3.5 h-3.5 text-deck-text-muted" />
          <span>{(item.data as Bookmark).isArchived ? 'Unarchive' : 'Archive'}</span>
        </button>
      )}

      <button
        onClick={() => {
          onDelete(item);
          onClose();
        }}
        className="w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg hover:bg-rose-500/15 text-rose-500 hover:text-rose-400 transition-colors text-left"
      >
        <Trash2 className="w-3.5 h-3.5" />
        <span>Delete</span>
      </button>
    </div>
  );
};
