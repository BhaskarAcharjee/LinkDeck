import { AlignJustify, ArrowUpDown, Columns3, Filter, LayoutDashboard, LayoutGrid, Search, X } from 'lucide-react';
import { useDeferredValue, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useLibrary, useViewPreference } from '../../app/library';
import { attempt, clearSelection, setVisibleIds } from '../../app/ui';
import { Items, Projects } from '../../core/repositories/LibraryRepository';
import type { DesignPlatform, ItemType, LibraryItem, ReadingStatus, SortKey } from '../../core/types';
import { PLATFORM_LABELS } from '../../services/design/platforms';
import { getDescendantIds } from '../../services/library/collectionTree';
import { groupLabel } from '../../services/library/projectPurpose';
import { useCollectionOptions } from '../common/fields';
import { STATUS_LABELS } from '../common/ItemMenu';
import { ArticleRow, DesignCard, ItemRow, LauncherTile, placeBefore, type ItemProps } from './parts';

/** How an item is drawn when the view adapts to its content. */
type Shape = 'quick_link' | 'design' | 'bookmark' | 'article';
export const shapeOf = (i: LibraryItem): Shape => (i.design ? 'design' : i.type);
const SHAPE_LABELS: Record<Shape, string> = {
  quick_link: 'Quick Links',
  design: 'Design references',
  bookmark: 'Bookmarks',
  article: 'Articles'
};
const SHAPES = Object.keys(SHAPE_LABELS) as Shape[];

const SORTS: Record<SortKey, string> = {
  manual: 'My order',
  recent: 'Newest',
  opened: 'Last opened',
  most_used: 'Most used',
  title: 'Title',
  domain: 'Website'
};

export function sortItems(items: LibraryItem[], sort: SortKey): LibraryItem[] {
  const by: Record<SortKey, (a: LibraryItem, b: LibraryItem) => number> = {
    manual: (a, b) => a.sortOrder - b.sortOrder,
    recent: (a, b) => b.createdAt - a.createdAt,
    opened: (a, b) => (b.lastOpenedAt ?? 0) - (a.lastOpenedAt ?? 0),
    most_used: (a, b) => b.openCount - a.openCount,
    title: (a, b) => a.title.localeCompare(b.title),
    domain: (a, b) => a.domain.localeCompare(b.domain) || a.title.localeCompare(b.title)
  };
  return [...items].sort((a, b) => Number(b.isPinned) - Number(a.isPinned) || by[sort](a, b));
}

type FilterName = 'type' | 'platform' | 'project' | 'collection' | 'tag' | 'status';

interface ItemBrowserProps {
  items: LibraryItem[];
  /** Key the sort and layout are remembered under. */
  viewKey: string;
  filters: FilterName[];
  empty: ReactNode;
  projectId?: string;
  defaultSort?: SortKey;
  /** 'auto' groups by kind and draws each its own way. */
  mode?: 'auto' | 'design' | 'article';
}

const PAGE = 120;

export function ItemBrowser({ items, viewKey, filters, empty, projectId, defaultSort = 'recent', mode = 'auto' }: ItemBrowserProps) {
  const lib = useLibrary();
  const [prefs, setPrefs] = useViewPreference(viewKey);
  const sort = prefs.sort ?? defaultSort;
  const layout = prefs.layout ?? (mode === 'design' ? 'masonry' : 'auto');
  const [query, setQuery] = useState('');
  // Typing stays immediate in large libraries; the results follow.
  const search = useDeferredValue(query);
  const [shape, setShape] = useState<Shape | 'all'>('all');
  const [platform, setPlatform] = useState<DesignPlatform | 'all'>('all');
  const [status, setStatus] = useState<ReadingStatus | 'all'>('all');
  const [project, setProject] = useState('');
  const [collection, setCollection] = useState('');
  const [tag, setTag] = useState('');
  const [showFilters, setShowFilters] = useState(false);
  const [limit, setLimit] = useState(PAGE);
  const collectionOptions = useCollectionOptions();

  useEffect(() => clearSelection, []);

  // Everything but the chip rows, so the chips can show how many each would give.
  const base = useMemo(() => {
    const matches = search.trim() ? new Set(lib.index.items(search).map(i => i.id)) : undefined;
    const inCollection = collection ? new Set([collection, ...getDescendantIds(lib.collections, collection)]) : undefined;
    return items.filter(
      i =>
        (!matches || matches.has(i.id)) &&
        (!project || (project === 'none' ? !lib.linksByItem.has(i.id) : lib.linksByItem.get(i.id)?.some(l => l.projectId === project))) &&
        (!inCollection || inCollection.has(i.collectionId ?? 'unsorted')) &&
        (!tag || i.tags.includes(tag))
    );
  }, [items, search, project, collection, tag, lib]);

  const links = projectId ? lib.linksByProject.get(projectId) : undefined;
  const shown = useMemo(() => {
    const filtered = base.filter(
      i =>
        (shape === 'all' || shapeOf(i) === shape) &&
        (platform === 'all' || i.design?.platform === platform) &&
        (status === 'all' ? mode !== 'article' || i.readingStatus !== 'archived' : (i.readingStatus ?? 'unread') === status)
    );
    if (sort === 'manual' && links) {
      // Inside a project, the order and pins belong to the association.
      const rank = new Map(links.map((l, n) => [l.itemId, (l.isPinned ? 0 : 1e6) + n]));
      return filtered.sort((a, b) => rank.get(a.id)! - rank.get(b.id)!);
    }
    return sortItems(filtered, sort);
  }, [base, shape, platform, status, sort, mode, links]);

  const tags = useMemo(() => [...new Set(items.flatMap(i => i.tags))].sort((a, b) => a.localeCompare(b)), [items]);

  const sections = useMemo((): { key: string; label?: string; total?: number; shape: Shape | 'row'; items: LibraryItem[] }[] => {
    const visible = shown.slice(0, limit);
    if (mode === 'design') return [{ key: 'all', shape: layout === 'list' ? 'row' : 'design', items: visible }];
    if (mode === 'article') return [{ key: 'all', shape: 'article', items: visible }];
    if (layout === 'group' && links) {
      const groupOf = new Map(links.map(l => [l.itemId, groupLabel(l)]));
      const order = [...(lib.projectsById.get(projectId!)?.customGroups ?? []), ...new Set(groupOf.values())];
      return [...new Set(order)].flatMap(name => {
        const part = visible.filter(i => groupOf.get(i.id) === name);
        const gallery = part.length > 0 && part.every(i => i.design);
        return part.length ? [{ key: name, label: name, shape: gallery ? ('design' as const) : ('row' as const), items: part }] : [];
      });
    }
    if (layout === 'list') return [{ key: 'all', shape: 'row', items: visible }];
    // Fill one type after the other, so loading more never pushes what is already on screen.
    let room = limit;
    return SHAPES.flatMap(s => {
      const all = shown.filter(i => shapeOf(i) === s);
      const part = all.slice(0, room);
      room -= part.length;
      return part.length ? [{ key: s, label: SHAPE_LABELS[s], shape: s, items: part, total: all.length }] : [];
    });
  }, [shown, limit, mode, layout, links, lib.projectsById, projectId]);

  useEffect(() => {
    setVisibleIds(sections.flatMap(s => s.items.map(i => i.id)));
  }, [sections]);

  const onDropBefore = useMemo(() => {
    if (sort !== 'manual') return undefined;
    return (dragged: string[], before: string) => {
      if (links) {
        const ids = placeBefore(links.map(l => l.itemId), dragged, before);
        attempt(Projects.reorderLinks(ids.map(id => links.find(l => l.itemId === id)!.id)));
      } else attempt(Items.reorder(placeBefore(sortItems(items, 'manual').map(i => i.id), dragged, before)));
    };
  }, [sort, links, items]);

  if (items.length === 0) return <>{empty}</>;

  const activeFilters = [project, collection, tag].filter(Boolean).length;
  const reset = () => {
    setQuery('');
    setShape('all');
    setPlatform('all');
    setStatus('all');
    setProject('');
    setCollection('');
    setTag('');
  };
  const count = (test: (i: LibraryItem) => boolean) => base.filter(test).length;
  const shapes = SHAPES.filter(s => items.some(i => shapeOf(i) === s));
  const layouts =
    mode === 'design'
      ? [['masonry', 'Full previews', Columns3], ['grid', 'Even grid', LayoutGrid], ['list', 'List', AlignJustify]] as const
      : mode === 'article'
        ? []
        : ([
            ['auto', 'By type', LayoutDashboard],
            ...(projectId ? [['group', 'By group', Columns3] as const] : []),
            ['list', 'List', AlignJustify]
          ] as const);
  const has = (f: FilterName) => filters.includes(f);
  const secondary = has('project') || has('collection') || (has('tag') && tags.length > 0);

  return (
    <div>
      <div className="mb-4 space-y-2">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative min-w-40 flex-1 sm:max-w-xs">
            <Search size={16} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-deck-text-muted" />
            <input type="search" className="input pl-8" placeholder="Filter this view" aria-label="Filter this view" value={query} onChange={e => setQuery(e.target.value)} />
          </div>
          {secondary && (
            <button type="button" className={`btn ${showFilters || activeFilters ? 'border-deck-accent' : ''}`} aria-expanded={showFilters} onClick={() => setShowFilters(v => !v)}>
              <Filter size={15} />
              <span className="hidden sm:inline">Filters</span>
              {activeFilters > 0 && <span className="tabular-nums text-deck-accent">{activeFilters}</span>}
            </button>
          )}
          <label className="relative flex items-center">
            <ArrowUpDown size={15} className="pointer-events-none absolute left-2.5 text-deck-text-muted" />
            <span className="sr-only">Sort by</span>
            <select className="input w-auto pl-8" value={sort} onChange={e => setPrefs({ sort: e.target.value as SortKey })}>
              {Object.entries(SORTS).map(([k, label]) => (
                <option key={k} value={k}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          {layouts.length > 0 && (
            <div className="flex rounded-md border border-deck-border bg-deck-card" role="group" aria-label="Layout">
              {layouts.map(([value, label, Icon]) => (
                <button key={value} type="button" title={label} aria-label={label} aria-pressed={layout === value} onClick={() => setPrefs({ layout: value })} className={`icon-btn ${layout === value ? 'bg-deck-hover text-deck-text' : ''}`}>
                  <Icon size={16} />
                </button>
              ))}
            </div>
          )}
        </div>

        {has('type') && shapes.length > 1 && (
          <Chips
            label="Type"
            value={shape}
            onChange={setShape}
            options={[{ value: 'all', label: 'All', count: base.length }, ...shapes.map(s => ({ value: s, label: SHAPE_LABELS[s], count: count(i => shapeOf(i) === s) }))]}
          />
        )}
        {has('platform') && (
          <Chips
            label="Platform"
            value={platform}
            onChange={setPlatform}
            options={[
              { value: 'all', label: 'All', count: base.length },
              ...(Object.keys(PLATFORM_LABELS) as DesignPlatform[]).map(p => ({ value: p, label: PLATFORM_LABELS[p], count: count(i => i.design?.platform === p) }))
            ]}
          />
        )}
        {has('status') && (
          <Chips
            label="Reading status"
            value={status}
            onChange={setStatus}
            options={[
              { value: 'all', label: 'Not archived', count: count(i => i.readingStatus !== 'archived') },
              ...(Object.keys(STATUS_LABELS) as ReadingStatus[]).map(s => ({ value: s, label: STATUS_LABELS[s], count: count(i => (i.readingStatus ?? 'unread') === s) }))
            ]}
          />
        )}
        {showFilters && (
          <div className="anim-rise grid gap-2 sm:grid-cols-3">
            {has('project') && (
              <select className="input" aria-label="Project" value={project} onChange={e => setProject(e.target.value)}>
                <option value="">Any project</option>
                <option value="none">No project</option>
                {lib.projects.map(p => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            )}
            {has('collection') && (
              <select className="input" aria-label="Collection" value={collection} onChange={e => setCollection(e.target.value)}>
                <option value="">Any collection</option>
                <option value="unsorted">Unsorted</option>
                {collectionOptions.map(o => (
                  <option key={o.id} value={o.id}>
                    {o.path}
                  </option>
                ))}
              </select>
            )}
            {has('tag') && tags.length > 0 && (
              <select className="input" aria-label="Tag" value={tag} onChange={e => setTag(e.target.value)}>
                <option value="">Any tag</option>
                {tags.map(t => (
                  <option key={t}>{t}</option>
                ))}
              </select>
            )}
          </div>
        )}
      </div>

      {shown.length === 0 && (
        <div className="py-16 text-center">
          <p className="font-medium">Nothing matches these filters</p>
          <button type="button" className="btn mt-3" onClick={reset}>
            <X size={15} /> Clear filters
          </button>
        </div>
      )}

      <div className="space-y-8">
        {sections.map(s => (
          <section key={s.key}>
            {s.label && sections.length > 1 && (
              <h2 className="mb-2 flex items-baseline gap-2 font-semibold">
                {s.label}
                <span className="text-[13px] font-normal tabular-nums text-deck-text-muted">{s.total ?? s.items.length}</span>
              </h2>
            )}
            <ItemList items={s.items} shape={s.shape} natural={mode === 'design' && layout === 'masonry'} projectId={projectId} onDropBefore={onDropBefore} />
          </section>
        ))}
      </div>
      {shown.length > limit && <LoadMore onVisible={() => setLimit(n => n + PAGE)} remaining={shown.length - limit} />}
    </div>
  );
}

function Chips<T extends string>({ label, value, options, onChange }: {
  label: string;
  value: T;
  options: { value: T; label: string; count: number }[];
  onChange: (value: T) => void;
}) {
  return (
    <div className="scroll-x -mx-4 flex gap-1 px-4 sm:mx-0 sm:px-0" role="group" aria-label={label}>
      {options.map(o => (
        <button key={o.value} type="button" aria-pressed={value === o.value} className={`chip ${value === o.value ? 'chip-on' : ''}`} onClick={() => onChange(o.value)}>
          {o.label}
          <span className="font-normal tabular-nums opacity-70">{o.count}</span>
        </button>
      ))}
    </div>
  );
}

/** Adds the next page shortly before the end of the list scrolls into view. */
function LoadMore({ onVisible, remaining }: { onVisible: () => void; remaining: number }) {
  const ref = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const observer = new IntersectionObserver(entries => entries.some(e => e.isIntersecting) && onVisible(), { rootMargin: '600px' });
    observer.observe(ref.current!);
    return () => observer.disconnect();
  });
  return (
    <button ref={ref} type="button" className="btn mx-auto mt-6 flex" onClick={onVisible}>
      Show {remaining} more
    </button>
  );
}

export function ItemList({ items, shape, natural, ...rest }: { items: LibraryItem[]; shape: Shape | 'row' | ItemType; natural?: boolean } & Omit<ItemProps, 'item'>) {
  if (shape === 'quick_link') {
    return (
      <div className="grid grid-cols-[repeat(auto-fill,minmax(5.25rem,1fr))] gap-1">
        {items.map(i => (
          <LauncherTile key={i.id} item={i} {...rest} />
        ))}
      </div>
    );
  }
  if (shape === 'design') return <Gallery items={items} natural={natural} {...rest} />;
  const Row = shape === 'article' ? ArticleRow : ItemRow;
  return (
    <div className="border-t border-deck-border/70">
      {items.map(i => (
        <Row key={i.id} item={i} {...rest} />
      ))}
    </div>
  );
}

/** Columns are filled left to right, so reading order matches the sort order. */
function Gallery({ items, natural, ...rest }: { items: LibraryItem[]; natural?: boolean } & Omit<ItemProps, 'item'>) {
  const ref = useRef<HTMLDivElement>(null);
  const [columns, setColumns] = useState(3);
  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => setColumns(Math.max(entry.contentRect.width < 420 ? 1 : 2, Math.floor(entry.contentRect.width / 270))));
    observer.observe(ref.current!);
    return () => observer.disconnect();
  }, []);
  return (
    <div ref={ref} className="flex items-start gap-4">
      {Array.from({ length: columns }, (_, c) => (
        <div key={c} className="min-w-0 flex-1 space-y-5">
          {items
            .filter((_, i) => i % columns === c)
            .map(i => (
              <DesignCard key={i.id} item={i} natural={natural} {...rest} />
            ))}
        </div>
      ))}
    </div>
  );
}
