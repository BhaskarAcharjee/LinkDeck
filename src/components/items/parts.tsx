import { useLiveQuery } from 'dexie-react-hooks';
import { Check, ExternalLink, Heart, Image as ImageIcon, MoreHorizontal, Palette, PencilLine, Pin } from 'lucide-react';
import { memo, useState, type DragEvent, type MouseEvent, type ReactNode } from 'react';
import { openItem, showDetails, toggleFlag } from '../../app/actions';
import { useLibrary } from '../../app/library';
import { useRoute } from '../../app/router';
import { getUi, ITEMS_MIME, setUi, targetsOf, toggleSelected, useUi } from '../../app/ui';
import { db } from '../../core/db/database';
import type { LibraryItem } from '../../core/types';
import { PLATFORM_LABELS } from '../../services/design/platforms';
import { GoogleAccountRouter } from '../../services/routing/GoogleAccountRouter';
import { BrandIcon } from '../common/BrandIcon';
import { ProjectToken } from '../common/Glyph';
import { STATUS_LABELS } from '../common/ItemMenu';

export interface ItemProps {
  item: LibraryItem;
  /** The project this item is shown in, which adds "remove from project". */
  projectId?: string;
  /** Present when the list can be reordered by dropping one item on another. */
  onDropBefore?: (draggedIds: string[], beforeId: string) => void;
}

const DAY = 86_400_000;
export function timeAgo(ms: number): string {
  const days = Math.floor((Date.now() - ms) / DAY);
  if (days < 1) return 'today';
  if (days === 1) return 'yesterday';
  if (days < 7) return `${days} days ago`;
  return new Date(ms).toLocaleDateString(undefined, {
    day: 'numeric',
    month: 'short',
    year: new Date(ms).getFullYear() === new Date().getFullYear() ? undefined : 'numeric'
  });
}

export function ItemIcon({ item, size = 'md' }: { item: LibraryItem; size?: 'sm' | 'md' | 'lg' | 'xl' }) {
  return <BrandIcon serviceId={item.serviceId} url={item.url} domain={item.domain} customIcon={item.customIcon ?? item.favicon} title={item.title} size={size} />;
}

function openMenu(e: MouseEvent, item: LibraryItem, projectId?: string) {
  e.preventDefault();
  e.stopPropagation();
  const box = e.currentTarget.getBoundingClientRect();
  // Keyboard-triggered menus have no pointer position.
  const point = e.type === 'contextmenu' && e.clientX ? { x: e.clientX, y: e.clientY } : { x: box.left, y: box.bottom + 4 };
  setUi({ menu: { ...point, target: { kind: 'item', id: item.id, projectId } } });
}

/** Selection, drag, context menu and ordering, shared by every item shape. */
function useItemShell({ item, projectId, onDropBefore }: ItemProps) {
  const selected = useUi(s => s.selection.has(item.id));
  const selecting = useUi(s => s.selection.size > 0);
  const [over, setOver] = useState(false);
  const accept = (e: DragEvent) => !!onDropBefore && e.dataTransfer.types.includes(ITEMS_MIME);
  return {
    selected,
    selecting,
    over,
    shell: {
      'data-item-id': item.id,
      'data-project-id': projectId,
      draggable: true,
      onDragStart: (e: DragEvent) => {
        e.dataTransfer.setData(ITEMS_MIME, JSON.stringify(targetsOf(item.id)));
        e.dataTransfer.setData('text/uri-list', item.url);
        e.dataTransfer.effectAllowed = 'all';
      },
      onDragOver: (e: DragEvent) => {
        if (!accept(e)) return;
        e.preventDefault();
        setOver(true);
      },
      onDragLeave: () => setOver(false),
      onDrop: (e: DragEvent) => {
        setOver(false);
        if (!accept(e)) return;
        e.preventDefault();
        e.stopPropagation();
        onDropBefore!(JSON.parse(e.dataTransfer.getData(ITEMS_MIME)), item.id);
      },
      onContextMenu: (e: MouseEvent) => openMenu(e, item, projectId),
      onClickCapture: (e: MouseEvent) => {
        // Modified clicks select, and so does any click while a selection is open.
        const control = (e.target as HTMLElement).closest('[data-control]');
        if (control || !(e.ctrlKey || e.metaKey || e.shiftKey || getUi().selection.size > 0)) return;
        e.preventDefault();
        e.stopPropagation();
        toggleSelected(item.id, e.shiftKey);
      }
    }
  };
}

function SelectBox({ item, selected, className = '' }: { item: LibraryItem; selected: boolean; className?: string }) {
  return (
    <button
      type="button"
      data-control
      role="checkbox"
      aria-checked={selected}
      aria-label={`Select ${item.title}`}
      onClick={e => {
        e.stopPropagation();
        toggleSelected(item.id, e.shiftKey);
      }}
      className={`flex h-5 w-5 shrink-0 items-center justify-center rounded border ${
        selected ? 'border-deck-accent bg-deck-accent text-deck-onaccent' : 'border-deck-borderLight bg-deck-card text-transparent hover:border-deck-accent'
      } ${className}`}
    >
      <Check size={13} strokeWidth={3} />
    </button>
  );
}

/** A real link, so middle-click and "copy address" work. A plain click applies account routing. */
export function OpenLink({ item, children, className, label }: { item: LibraryItem; children: ReactNode; className?: string; label?: string }) {
  const { accounts } = useLibrary();
  return (
    <a
      href={GoogleAccountRouter.isValidUrl(item.url) ? item.url : undefined}
      target="_blank"
      rel="noopener noreferrer"
      draggable={false}
      aria-label={label}
      className={className}
      onClick={e => {
        e.preventDefault();
        openItem(item, accounts);
      }}
    >
      {children}
    </a>
  );
}

export function ProjectChips({ itemId, except, max = 2 }: { itemId: string; except?: string; max?: number }) {
  const { linksByItem, projectsById } = useLibrary();
  const projects = (linksByItem.get(itemId) ?? []).flatMap(l => (l.projectId === except ? [] : (projectsById.get(l.projectId) ?? [])));
  if (projects.length === 0) return null;
  return (
    <span className={`flex items-center gap-2 ${max === 1 ? 'max-w-[60%] shrink-0' : 'min-w-0'}`}>
      {projects.slice(0, max).map(p => (
        <span key={p.id} className="flex min-w-0 items-center gap-1.5 text-[13px] text-deck-text-secondary">
          <ProjectToken project={p} size={14} />
          <span className="truncate">{p.name}</span>
        </span>
      ))}
      {projects.length > max && <span className="text-[13px] text-deck-text-muted">+{projects.length - max}</span>}
    </span>
  );
}

function Flags({ item }: { item: LibraryItem }) {
  return (
    <>
      {item.isPinned && <Pin size={13} className="shrink-0 fill-current text-deck-accent" aria-label="Pinned" />}
      {item.isFavorite && <Heart size={13} className="shrink-0 fill-current text-deck-danger" aria-label="Favorite" />}
    </>
  );
}

function CollectionName({ item }: { item: LibraryItem }) {
  const { collections } = useLibrary();
  return <>{collections.find(c => c.id === item.collectionId)?.name ?? 'Unsorted'}</>;
}

// ------------------------------------------------------------------ row

/** Dense, scannable line. The default for bookmarks and for mixed lists. */
export const ItemRow = memo(function ItemRow(props: ItemProps) {
  const { item, projectId } = props;
  const { selected, over, shell } = useItemShell(props);
  const route = useRoute();
  const showCollection = !(route.page === 'collection' && route.id === (item.collectionId ?? 'unsorted'));
  return (
    <div
      {...shell}
      className={`lazy-row group flex min-h-12 items-center gap-3 border-b border-deck-border/70 px-2 py-1.5 ${
        selected ? 'bg-deck-accent/10' : 'hover:bg-deck-elevated/60'
      } ${over ? 'shadow-[inset_0_2px_0_rgb(var(--deck-accent))]' : ''}`}
    >
      <SelectBox item={item} selected={selected} className={selected ? '' : 'reveal'} />
      <ItemIcon item={item} size="sm" />
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <OpenLink item={item} className="truncate font-medium hover:underline">
            {item.title}
          </OpenLink>
          <Flags item={item} />
          {item.design && <Palette size={13} className="shrink-0 text-deck-text-muted" aria-label="Design reference" />}
        </div>
        <div className="flex items-center gap-1.5 truncate text-[13px] text-deck-text-muted">
          <span className="truncate">{item.domain}</span>
          {showCollection && (
            <>
              <span aria-hidden>·</span>
              <span className="truncate">
                <CollectionName item={item} />
              </span>
            </>
          )}
        </div>
      </div>
      <div className="hidden max-w-[34%] shrink lg:block">
        <ProjectChips itemId={item.id} except={projectId} />
      </div>
      <span className="hidden w-24 shrink-0 text-right text-[13px] tabular-nums text-deck-text-muted md:block">{timeAgo(item.createdAt)}</span>
      <RowActions {...props} />
    </div>
  );
});

function RowActions({ item, projectId }: ItemProps) {
  return (
    <div className="flex shrink-0 items-center" data-control>
      <button type="button" className="icon-btn reveal hidden sm:inline-flex" title="Edit details" aria-label={`Edit ${item.title}`} onClick={() => showDetails(item, projectId)}>
        <PencilLine size={16} />
      </button>
      <button type="button" className="icon-btn reveal" title="More actions" aria-label={`Actions for ${item.title}`} onClick={e => openMenu(e, item, projectId)}>
        <MoreHorizontal size={16} />
      </button>
    </div>
  );
}

// ------------------------------------------------------------- launcher

export const LauncherTile = memo(function LauncherTile(props: ItemProps) {
  const { item, projectId } = props;
  const { selected, selecting, over, shell } = useItemShell(props);
  return (
    <div
      {...shell}
      className={`group relative rounded-lg transition-colors ${selected ? 'bg-deck-accent/15' : 'hover:bg-deck-elevated'} ${
        over ? 'shadow-[inset_2px_0_0_rgb(var(--deck-accent))]' : ''
      } ${item.isHidden ? 'opacity-60' : ''}`}
    >
      <OpenLink item={item} className="flex h-full flex-col items-center gap-2 rounded-lg px-0.5 pb-2.5 pt-3.5 text-center">
        <span className="flex h-9 w-9 items-center justify-center">
          <ItemIcon item={item} size="lg" />
        </span>
        <span className="line-clamp-2 w-full break-words text-xs leading-tight text-deck-text-secondary group-hover:text-deck-text" title={item.title}>
          {item.shortLabel || item.title}
        </span>
      </OpenLink>
      {item.isPinned && !selecting && <Pin size={11} className="absolute left-2 top-2 fill-current text-deck-accent" aria-label="Pinned" />}
      {selecting && <SelectBox item={item} selected={selected} className="absolute left-1 top-1" />}
      <button
        type="button"
        data-control
        className="icon-btn reveal absolute right-0 top-0 !h-7 !min-h-0 !w-7 !min-w-0 [@media(hover:none)]:hidden"
        aria-label={`Actions for ${item.title}`}
        onClick={e => openMenu(e, item, projectId)}
      >
        <MoreHorizontal size={14} />
      </button>
    </div>
  );
});

// -------------------------------------------------------------- article

/** Editorial line: title and source first, reading time and state beside it. */
export const ArticleRow = memo(function ArticleRow(props: ItemProps) {
  const { item, projectId } = props;
  const { selected, over, shell } = useItemShell(props);
  const status = item.readingStatus ?? 'unread';
  return (
    <article
      {...shell}
      className={`lazy-row group flex items-start gap-3 border-b border-deck-border/70 px-2 py-4 ${selected ? 'bg-deck-accent/10' : ''} ${
        over ? 'shadow-[inset_0_2px_0_rgb(var(--deck-accent))]' : ''
      }`}
    >
      <SelectBox item={item} selected={selected} className={`mt-0.5 ${selected ? '' : 'reveal'}`} />
      <div className="min-w-0 flex-1">
        <OpenLink item={item} className={`text-balance text-[17px] font-semibold leading-snug hover:underline ${status === 'read' ? 'text-deck-text-secondary' : ''}`}>
          {item.title}
        </OpenLink>
        {item.description && <p className="mt-1 line-clamp-2 max-w-[70ch] text-deck-text-secondary">{item.description}</p>}
        <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] text-deck-text-muted">
          <span>{item.source || item.domain}</span>
          {!!item.estimatedReadingTime && <span>{item.estimatedReadingTime} min read</span>}
          <span className={status === 'reading' ? 'font-medium text-deck-accent' : ''}>{STATUS_LABELS[status]}</span>
          <Flags item={item} />
          <ProjectChips itemId={item.id} except={projectId} />
        </div>
      </div>
      <RowActions {...props} />
    </article>
  );
});

// --------------------------------------------------------------- design

/** Remote images are only a fallback for references without a cached copy. */
export function DesignPreview({ item, natural, fill, className = '' }: {
  item: LibraryItem;
  /** Use the image's own proportions. */
  natural?: boolean;
  /** Take the height of the parent. */
  fill?: boolean;
  className?: string;
}) {
  const preview = useLiveQuery(async () => (await db.previews.get(item.id)) ?? null, [item.id]);
  const [failed, setFailed] = useState<string>();
  const remote = item.design?.previewUrl;
  const src = preview?.dataUrl ?? (preview === null ? remote : undefined);
  const ratio = natural && preview?.width && preview.height ? `${preview.width} / ${preview.height}` : '4 / 3';
  return (
    <div className={`relative w-full overflow-hidden bg-deck-elevated ${fill ? 'h-full' : ''} ${className}`} style={{ aspectRatio: fill ? undefined : ratio }}>
      {src && src !== failed ? (
        <img
          src={src}
          alt=""
          loading="lazy"
          decoding="async"
          draggable={false}
          referrerPolicy="no-referrer"
          onError={() => setFailed(src)}
          className="h-full w-full object-cover object-top"
        />
      ) : (
        preview !== undefined && (
          <div className="flex h-full flex-col items-center justify-center gap-2 p-4 text-center text-[13px] text-deck-text-muted">
            <ItemIcon item={item} size="lg" />
            <span className="flex items-center gap-1.5">
              <ImageIcon size={14} /> No preview
            </span>
          </div>
        )
      )}
    </div>
  );
}

export const DesignCard = memo(function DesignCard(props: ItemProps & { natural?: boolean }) {
  const { item, projectId, natural } = props;
  const { selected, selecting, over, shell } = useItemShell(props);
  // Touch screens keep only the menu over the image; it holds the other two actions.
  const overlay = 'flex h-8 w-8 items-center justify-center rounded-md bg-black/65 text-white hover:bg-black/85 [@media(hover:none)]:h-10 [@media(hover:none)]:w-10';
  return (
    <article {...shell} className={`group ${over ? 'shadow-[-3px_0_0_rgb(var(--deck-accent))]' : ''}`}>
      <div className={`relative overflow-hidden rounded-lg ring-1 ${selected ? 'ring-2 ring-deck-accent' : 'ring-deck-border'}`}>
        <button type="button" className="block w-full cursor-zoom-in text-left" aria-label={`View ${item.title}`} onClick={() => showDetails(item, projectId)}>
          <DesignPreview item={item} natural={natural} className="transition-transform duration-300 group-hover:scale-[1.015]" />
        </button>
        <SelectBox item={item} selected={selected} className={`absolute left-2 top-2 ${selected || selecting ? '' : 'reveal'}`} />
        <div className="reveal absolute right-2 top-2 flex gap-1" data-control>
          <button type="button" className={`${overlay} [@media(hover:none)]:hidden`} title={item.isFavorite ? 'Remove favorite' : 'Favorite'} aria-label={item.isFavorite ? 'Remove favorite' : 'Favorite'} aria-pressed={item.isFavorite} onClick={() => toggleFlag([item], 'isFavorite')}>
            <Heart size={15} className={item.isFavorite ? 'fill-current' : ''} />
          </button>
          <OpenLink item={item} className={`${overlay} [@media(hover:none)]:hidden`} label={`Open ${item.title} on ${PLATFORM_LABELS[item.design?.platform ?? 'other']}`}>
            <ExternalLink size={15} />
          </OpenLink>
          <button type="button" className={overlay} title="More actions" aria-label={`Actions for ${item.title}`} onClick={e => openMenu(e, item, projectId)}>
            <MoreHorizontal size={15} />
          </button>
        </div>
      </div>
      <div className="px-0.5 pb-1 pt-2">
        <div className="flex items-center gap-1.5">
          <h3 className="truncate font-medium" title={item.title}>
            {item.title}
          </h3>
          <Flags item={item} />
        </div>
        <div className="flex items-center justify-between gap-3 text-[13px] text-deck-text-muted">
          <span className="truncate">
            {item.design?.creator ? `${item.design.creator} · ` : ''}
            {PLATFORM_LABELS[item.design?.platform ?? 'other']}
          </span>
          <ProjectChips itemId={item.id} except={projectId} max={1} />
        </div>
      </div>
    </article>
  );
});

/** Moves the dragged items in front of `beforeId`. Used by manual ordering. */
export function placeBefore(ids: string[], dragged: string[], beforeId: string): string[] {
  if (dragged.includes(beforeId)) return ids;
  const moving = ids.filter(id => dragged.includes(id));
  const rest = ids.filter(id => !dragged.includes(id));
  rest.splice(rest.indexOf(beforeId), 0, ...moving);
  return rest;
}
