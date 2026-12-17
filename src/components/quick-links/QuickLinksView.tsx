import React, { useState, useMemo } from 'react';
import { Zap, Plus, Search, EyeOff, Pin } from 'lucide-react';
import type { QuickSite, QuickSiteCategory, AccountProfile } from '../../core/types';
import { LAUNCHPAD_CATEGORIES, normalizeDisplayCategory } from '../../core/categories';
import { QuickSiteRepository } from '../../core/repositories/QuickSiteRepository';
import { QuickLauncherTile } from './QuickLauncherTile';

interface QuickLinksViewProps {
  quickSites: QuickSite[];
  accounts: AccountProfile[];
  initialCategory?: QuickSiteCategory | 'all' | 'pinned' | 'hidden';
  onOpenSite: (site: QuickSite, account?: AccountProfile) => void;
  onAddQuickSite: (category?: QuickSiteCategory) => void;
  onContextMenu: (e: React.MouseEvent, site: QuickSite) => void;
}

export const QuickLinksView: React.FC<QuickLinksViewProps> = ({
  quickSites,
  accounts,
  initialCategory = 'all',
  onOpenSite,
  onAddQuickSite,
  onContextMenu
}) => {
  const [activeCategory, setActiveCategory] = useState<QuickSiteCategory | 'all' | 'pinned' | 'hidden'>(initialCategory);
  const [searchQuery, setSearchQuery] = useState('');
  const [draggingSiteId, setDraggingSiteId] = useState<string | null>(null);

  const accountsMap = useMemo(() => new Map(accounts.map(a => [a.id, a])), [accounts]);

  const hiddenCount = quickSites.filter(s => s.isHidden).length;
  const pinnedCount = quickSites.filter(s => s.isPinned && !s.isHidden).length;

  const filteredSites = useMemo(() => {
    let list = quickSites;
    if (activeCategory === 'pinned') {
      list = list.filter(s => s.isPinned && !s.isHidden);
    } else if (activeCategory === 'hidden') {
      list = list.filter(s => s.isHidden);
    } else if (activeCategory === 'all') {
      list = list.filter(s => !s.isHidden);
    } else {
      list = list.filter(s => !s.isHidden && normalizeDisplayCategory(s.category) === activeCategory);
    }

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      list = list.filter(
        s =>
          s.title.toLowerCase().includes(q) ||
          (s.shortLabel || '').toLowerCase().includes(q) ||
          s.domain.toLowerCase().includes(q)
      );
    }

    return QuickSiteRepository.rankSites(list, 'all');
  }, [quickSites, activeCategory, searchQuery]);

  const groupedByCategory = useMemo(() => {
    if (activeCategory !== 'all' || searchQuery.trim()) return null;
    return LAUNCHPAD_CATEGORIES.map(meta => ({
      meta,
      items: filteredSites.filter(s => normalizeDisplayCategory(s.category) === meta.id)
    })).filter(g => g.items.length > 0);
  }, [filteredSites, activeCategory, searchQuery]);

  const handleTogglePin = async (site: QuickSite) => {
    await QuickSiteRepository.togglePin(site.id);
  };

  const handleReorderDrop = async (targetSiteId: string) => {
    if (!draggingSiteId || draggingSiteId === targetSiteId) return;
    const ordered = [...filteredSites];
    const fromIdx = ordered.findIndex(s => s.id === draggingSiteId);
    const toIdx = ordered.findIndex(s => s.id === targetSiteId);
    if (fromIdx === -1 || toIdx === -1) return;

    const [moved] = ordered.splice(fromIdx, 1);
    ordered.splice(toIdx, 0, moved);
    const remaining = quickSites.filter(s => !ordered.some(o => o.id === s.id));
    await QuickSiteRepository.reorder([...ordered, ...remaining].map(s => s.id));
    setDraggingSiteId(null);
  };

  return (
    <div className="space-y-6 pb-10">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-deck-border">
        <div>
          <div className="flex items-center gap-2.5">
            <Zap className="w-5 h-5 text-deck-accent" />
            <h1 className="text-xl font-bold text-deck-text tracking-tight">Quick Links</h1>
            <span className="px-2.5 py-0.5 text-xs font-mono rounded-full bg-deck-elevated border border-deck-border text-deck-text-secondary">
              {quickSites.filter(s => !s.isHidden).length}
            </span>
          </div>
          <p className="text-xs text-deck-text-muted mt-1">
            Right-click or drag tiles to pin, reorder, change categories, customize icons, and bind Google accounts.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="relative w-52 sm:w-64">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-deck-text-muted" />
            <input
              type="text"
              placeholder="Filter launchers..."
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-3 py-1.5 text-xs rounded-xl bg-deck-card border border-deck-border text-deck-text placeholder:text-deck-text-muted focus:outline-none focus:border-deck-accent"
            />
          </div>

          <button
            onClick={() => onAddQuickSite(activeCategory !== 'all' && activeCategory !== 'pinned' && activeCategory !== 'hidden' ? activeCategory : undefined)}
            className="px-3.5 py-1.5 rounded-xl bg-deck-accent hover:opacity-90 text-white text-xs font-semibold flex items-center gap-1.5 shadow-sm transition shrink-0"
          >
            <Plus size={14} />
            <span>Add Launcher</span>
          </button>
        </div>
      </div>

      {/* Category Filter Bar */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none">
        <button
          onClick={() => setActiveCategory('all')}
          className={`px-3 py-1.5 rounded-full text-xs font-medium transition shrink-0 ${
            activeCategory === 'all'
              ? 'bg-deck-accent text-white font-semibold'
              : 'bg-deck-card border border-deck-border text-deck-text-secondary hover:text-deck-text'
          }`}
        >
          All Categories
        </button>
        <button
          onClick={() => setActiveCategory('pinned')}
          className={`px-3 py-1.5 rounded-full text-xs font-medium transition shrink-0 flex items-center gap-1.5 ${
            activeCategory === 'pinned'
              ? 'bg-amber-500 text-slate-950 font-semibold'
              : 'bg-deck-card border border-deck-border text-deck-text-secondary hover:text-deck-text'
          }`}
        >
          <Pin size={12} />
          <span>Pinned ({pinnedCount})</span>
        </button>

        {LAUNCHPAD_CATEGORIES.map(cat => {
          const count = quickSites.filter(
            s => !s.isHidden && normalizeDisplayCategory(s.category) === cat.id
          ).length;
          if (count === 0) return null;
          return (
            <button
              key={cat.id}
              onClick={() => setActiveCategory(cat.id)}
              className={`px-3 py-1.5 rounded-full text-xs font-medium transition shrink-0 flex items-center gap-1.5 ${
                activeCategory === cat.id
                  ? 'bg-deck-accent text-white font-semibold'
                  : 'bg-deck-card border border-deck-border text-deck-text-secondary hover:text-deck-text'
              }`}
            >
              <span>{cat.label}</span>
              <span className="text-[10px] font-mono opacity-80">{count}</span>
            </button>
          );
        })}

        {hiddenCount > 0 && (
          <button
            onClick={() => setActiveCategory('hidden')}
            className={`px-3 py-1.5 rounded-full text-xs font-medium transition shrink-0 flex items-center gap-1.5 ${
              activeCategory === 'hidden'
                ? 'bg-rose-500 text-white font-semibold'
                : 'bg-deck-card border border-deck-border text-deck-text-secondary hover:text-deck-text'
            }`}
          >
            <EyeOff size={12} />
            <span>Hidden ({hiddenCount})</span>
          </button>
        )}
      </div>

      {/* Grouped Categories or Flat Grid */}
      {groupedByCategory ? (
        <div className="space-y-6">
          {groupedByCategory.map(({ meta, items }) => (
            <div key={meta.id} className="rounded-2xl bg-deck-card border border-deck-border p-5 space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: meta.accentColor }} />
                  <h2 className="text-sm font-bold text-deck-text">{meta.label}</h2>
                  <span className="text-xs font-mono text-deck-text-muted">{items.length}</span>
                </div>
                <button
                  onClick={() => onAddQuickSite(meta.id)}
                  className="text-xs font-medium text-deck-accent hover:underline flex items-center gap-1"
                >
                  <Plus size={12} />
                  <span>Add</span>
                </button>
              </div>

              <div className="grid grid-cols-4 sm:grid-cols-6 md:grid-cols-8 lg:grid-cols-10 gap-4 sm:gap-5">
                {items.map(site => (
                  <QuickLauncherTile
                    key={site.id}
                    site={site}
                    account={site.accountProfileId ? accountsMap.get(site.accountProfileId) : undefined}
                    size="lg"
                    onOpen={s => onOpenSite(s)}
                    onTogglePin={handleTogglePin}
                    onContextMenu={onContextMenu}
                    onDragStartSite={id => setDraggingSiteId(id)}
                    onDropOnSite={handleReorderDrop}
                  />
                ))}
              </div>
            </div>
          ))}
        </div>
      ) : filteredSites.length > 0 ? (
        <div className="rounded-2xl bg-deck-card border border-deck-border p-5">
          <div className="grid grid-cols-4 sm:grid-cols-6 md:grid-cols-8 lg:grid-cols-10 gap-4 sm:gap-5">
            {filteredSites.map(site => (
              <QuickLauncherTile
                key={site.id}
                site={site}
                account={site.accountProfileId ? accountsMap.get(site.accountProfileId) : undefined}
                size="lg"
                onOpen={s => onOpenSite(s)}
                onTogglePin={handleTogglePin}
                onContextMenu={onContextMenu}
                onDragStartSite={id => setDraggingSiteId(id)}
                onDropOnSite={handleReorderDrop}
              />
            ))}
          </div>
        </div>
      ) : (
        <div className="p-12 text-center rounded-2xl bg-deck-card border border-dashed border-deck-border text-sm text-deck-text-muted">
          No Quick Links match this filter.
        </div>
      )}
    </div>
  );
};
