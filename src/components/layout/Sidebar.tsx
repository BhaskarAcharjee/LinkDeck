import { BookOpen, ChevronRight, Home, Library, MoreHorizontal, Moon, Palette, Plus, Settings, Sun } from 'lucide-react';
import { useState, type DragEvent, type MouseEvent, type ReactNode } from 'react';
import { dropOnCollection, dropOnProject } from '../../app/actions';
import { useLibrary } from '../../app/library';
import { href, useRoute, type Route } from '../../app/router';
import { attempt, COLLECTION_MIME, ITEMS_MIME, notify, openDialog, setUi } from '../../app/ui';
import { Collections } from '../../core/repositories/LibraryRepository';
import { SettingsRepository } from '../../core/repositories/SettingsRepository';
import type { Collection } from '../../core/types';
import { buildTree, type CollectionTreeNode } from '../../services/library/collectionTree';
import { CollectionGlyph, ProjectToken } from '../common/Glyph';

/** Drop behavior for a target. Returns props plus whether something hovers over it. */
export function useDrop(types: string[], onDrop: (type: string, data: string) => void) {
  const [over, setOver] = useState(false);
  const typeOf = (e: DragEvent) => types.find(t => e.dataTransfer.types.includes(t));
  return {
    over,
    drop: {
      onDragOver: (e: DragEvent) => {
        if (!typeOf(e)) return;
        e.preventDefault();
        e.stopPropagation();
        setOver(true);
      },
      onDragLeave: () => setOver(false),
      onDrop: (e: DragEvent) => {
        const type = typeOf(e);
        setOver(false);
        if (!type) return;
        e.preventDefault();
        e.stopPropagation();
        onDrop(type, e.dataTransfer.getData(type));
      }
    }
  };
}

export function moveCollection(id: string, parentId: string | undefined): void {
  if (id === parentId) return;
  attempt(
    Collections.move(id, parentId).then(ok => {
      if (!ok) notify('A collection cannot go inside itself.', 'error');
    })
  );
}

export function openTargetMenu(e: MouseEvent, kind: 'collection' | 'project', id: string): void {
  e.preventDefault();
  e.stopPropagation();
  const box = e.currentTarget.getBoundingClientRect();
  const point = e.type === 'contextmenu' && e.clientX ? { x: e.clientX, y: e.clientY } : { x: box.left, y: box.bottom + 4 };
  setUi({ menu: { ...point, target: { kind, id } } });
}

const OPEN_KEY = 'linkdeck_open_collections';
function readOpen(): string[] {
  try {
    return JSON.parse(localStorage.getItem(OPEN_KEY) ?? '[]');
  } catch {
    return [];
  }
}

export function Sidebar({ dark }: { dark: boolean }) {
  const lib = useLibrary();
  const route = useRoute();
  const [open, setOpen] = useState(() => new Set(readOpen()));
  const on = (page: Route['page'], id?: string) => route.page === page && (!id || ('id' in route && route.id === id));
  const toggle = (id: string) => {
    const next = new Set(open);
    if (!next.delete(id)) next.add(id);
    setOpen(next);
    localStorage.setItem(OPEN_KEY, JSON.stringify([...next]));
  };
  const unread = lib.items.filter(i => i.type === 'article' && (i.readingStatus ?? 'unread') === 'unread').length;
  const designs = lib.items.filter(i => i.design).length;
  const rootDrop = useDrop([COLLECTION_MIME], (_, id) => moveCollection(id, undefined));

  const nav = (page: Route['page'], label: string, icon: ReactNode, count?: number) => (
    <a href={href(page)} aria-current={on(page) ? 'page' : undefined} className={`nav-row ${on(page) ? 'nav-row-on' : ''}`}>
      {icon}
      <span className="flex-1">{label}</span>
      {!!count && <span className="w-6 text-center text-xs font-normal tabular-nums text-deck-text-muted">{count}</span>}
    </a>
  );

  return (
    <div className="flex h-full flex-col bg-deck-bg" onClick={e => (e.target as HTMLElement).closest('a') && setUi({ drawer: false })}>
      <a href={href('home')} className="flex h-14 shrink-0 items-center gap-2.5 px-4 text-[15px] font-semibold">
        <img src="/logo.svg" alt="" className="h-6 w-6" />
        LinkDeck
      </a>
      <nav aria-label="Main" className="min-h-0 flex-1 overflow-y-auto px-2 pb-4">
        {nav('home', 'Home', <Home size={16} />)}
        {nav('library', 'All items', <Library size={16} />, lib.items.length)}
        {nav('articles', 'Articles', <BookOpen size={16} />, unread)}
        {nav('design', 'Design references', <Palette size={16} />, designs)}

        <Heading page="collections" label="Collections" add="New collection" onAdd={() => openDialog({ kind: 'collection' })} over={rootDrop.over} drop={rootDrop.drop} />
        {buildTree(lib.collections).map(n => (
          <CollectionNode key={n.collection.id} node={n} open={open} toggle={toggle} active={id => on('collection', id)} counts={lib.collectionCounts} />
        ))}
        <UnsortedRow active={on('collection', 'unsorted')} count={lib.collectionCounts.get('unsorted') ?? 0} />

        <Heading page="projects" label="Projects" add="New project" onAdd={() => openDialog({ kind: 'project' })} />
        {lib.projects.map(p => (
          <ProjectRow key={p.id} id={p.id} active={on('project', p.id)} />
        ))}
        {lib.projects.length === 0 && <p className="px-2 py-1 text-[13px] text-deck-text-muted">Group links from any collection around a project.</p>}
      </nav>
      <div className="flex shrink-0 items-center gap-1 border-t border-deck-border p-2">
        <a href={href('settings')} className={`nav-row flex-1 ${on('settings') ? 'nav-row-on' : ''}`}>
          <Settings size={16} /> Settings
        </a>
        <button
          type="button"
          className="icon-btn"
          aria-label={dark ? 'Use light theme' : 'Use dark theme'}
          title={dark ? 'Use light theme' : 'Use dark theme'}
          onClick={() => attempt(SettingsRepository.update({ theme: dark ? 'light' : 'dark' }))}
        >
          {dark ? <Sun size={16} /> : <Moon size={16} />}
        </button>
      </div>
    </div>
  );
}

function Heading({ page, label, add, onAdd, over, drop }: {
  page: Route['page'];
  label: string;
  add: string;
  onAdd: () => void;
  over?: boolean;
  drop?: object;
}) {
  return (
    <div {...drop} className={`mb-0.5 mt-5 flex items-center rounded-md pl-2 ${over ? 'drop-on' : ''}`}>
      <a href={href(page)} className="flex-1 py-1 text-[13px] font-semibold text-deck-text hover:underline">
        {label}
      </a>
      <button type="button" className="icon-btn !h-7 !w-8" aria-label={add} title={add} onClick={onAdd}>
        <Plus size={15} />
      </button>
    </div>
  );
}

function CollectionNode({ node, open, toggle, active, counts }: {
  node: CollectionTreeNode;
  open: Set<string>;
  toggle: (id: string) => void;
  active: (id: string) => boolean;
  counts: Map<string, number>;
}) {
  const c: Collection = node.collection;
  const expanded = open.has(c.id);
  const { over, drop } = useDrop([ITEMS_MIME, COLLECTION_MIME], (type, data) =>
    type === ITEMS_MIME ? dropOnCollection(JSON.parse(data), c.id) : moveCollection(data, c.id)
  );
  return (
    <>
      <div
        {...drop}
        draggable
        onDragStart={e => {
          e.stopPropagation();
          e.dataTransfer.setData(COLLECTION_MIME, c.id);
        }}
        onContextMenu={e => openTargetMenu(e, 'collection', c.id)}
        className={`nav-row group !gap-0 !px-0 ${active(c.id) ? 'nav-row-on' : ''} ${over ? 'drop-on' : ''}`}
      >
        <span style={{ width: node.depth * 14 }} className="shrink-0" />
        {node.children.length > 0 ? (
          <button
            type="button"
            className="flex h-8 w-6 shrink-0 items-center justify-center text-deck-text-muted"
            aria-label={`${expanded ? 'Collapse' : 'Expand'} ${c.name}`}
            aria-expanded={expanded}
            onClick={() => toggle(c.id)}
          >
            <ChevronRight size={14} className={`transition-transform ${expanded ? 'rotate-90' : ''}`} />
          </button>
        ) : (
          <span className="w-6 shrink-0" />
        )}
        <a href={href('collection', c.id)} draggable={false} aria-current={active(c.id) ? 'page' : undefined} className="flex h-full min-w-0 flex-1 items-center gap-2">
          <CollectionGlyph icon={c.icon} />
          <span className="truncate" title={c.name}>
            {c.name}
          </span>
        </a>
        <RowEnd count={counts.get(c.id)} label={c.name} onMenu={e => openTargetMenu(e, 'collection', c.id)} />
      </div>
      {expanded && node.children.map(n => <CollectionNode key={n.collection.id} node={n} open={open} toggle={toggle} active={active} counts={counts} />)}
    </>
  );
}

function RowEnd({ count, label, onMenu }: { count?: number; label: string; onMenu: (e: MouseEvent) => void }) {
  return (
    <span className="relative flex h-8 w-8 shrink-0 items-center justify-center">
      <span className="text-xs font-normal tabular-nums text-deck-text-muted group-focus-within:opacity-0 group-hover:opacity-0 [@media(hover:none)]:hidden">
        {count || ''}
      </span>
      <button type="button" className="reveal absolute inset-0 flex items-center justify-center" aria-label={`Actions for ${label}`} onClick={onMenu}>
        <MoreHorizontal size={15} />
      </button>
    </span>
  );
}

function UnsortedRow({ active, count }: { active: boolean; count: number }) {
  const { over, drop } = useDrop([ITEMS_MIME], (_, data) => dropOnCollection(JSON.parse(data), undefined));
  return (
    <a
      {...drop}
      href={href('collection', 'unsorted')}
      aria-current={active ? 'page' : undefined}
      className={`nav-row !pl-6 !pr-0 ${active ? 'nav-row-on' : ''} ${over ? 'drop-on' : ''}`}
    >
      <CollectionGlyph icon="Inbox" />
      <span className="flex-1">Unsorted</span>
      <span className="w-8 text-center text-xs font-normal tabular-nums text-deck-text-muted">{count || ''}</span>
    </a>
  );
}

function ProjectRow({ id, active }: { id: string; active: boolean }) {
  const { projectsById, linksByProject } = useLibrary();
  const p = projectsById.get(id)!;
  const { over, drop } = useDrop([ITEMS_MIME], (_, data) => dropOnProject(JSON.parse(data), id));
  return (
    <div {...drop} onContextMenu={e => openTargetMenu(e, 'project', id)} className={`nav-row group !pr-0 ${active ? 'nav-row-on' : ''} ${over ? 'drop-on' : ''}`}>
      <a href={href('project', id)} aria-current={active ? 'page' : undefined} className="flex h-full min-w-0 flex-1 items-center gap-2">
        <ProjectToken project={p} size={18} />
        <span className="truncate" title={p.name}>
          {p.name}
        </span>
      </a>
      <RowEnd count={linksByProject.get(id)?.length} label={p.name} onMenu={e => openTargetMenu(e, 'project', id)} />
    </div>
  );
}
