import {
  Archive, ArrowDown, ArrowUp, BookOpen, Bookmark, Compass, Copy, Download, ExternalLink, EyeOff, FolderInput, FolderPlus,
  GitMerge, Heart, Palette, Pencil, Pin, Plus, Tag, Trash2, Unlink, User, Zap
} from 'lucide-react';
import { copyLink, openItem, setDesignReference, showDetails, toggleFlag } from '../../app/actions';
import { useLibrary } from '../../app/library';
import { attempt, clearSelection, openDialog, setUi, targetsOf, useUi } from '../../app/ui';
import { Collections, Items, Projects } from '../../core/repositories/LibraryRepository';
import type { ItemType, LibraryItem, ReadingStatus } from '../../core/types';
import { Menu, type MenuEntry } from './Menu';

export const TYPE_LABELS: Record<ItemType, string> = { quick_link: 'Quick Link', bookmark: 'Bookmark', article: 'Article' };
export const STATUS_LABELS: Record<ReadingStatus, string> = {
  unread: 'Unread',
  reading: 'Reading',
  read: 'Read',
  archived: 'Archived'
};

const S = 15;
const close = () => setUi({ menu: undefined });

/** Swaps a row with its neighbor and returns the new id order. */
export function shifted(ids: string[], id: string, by: 1 | -1): string[] {
  const from = ids.indexOf(id);
  const to = from + by;
  if (from < 0 || to < 0 || to >= ids.length) return ids;
  const next = [...ids];
  [next[from], next[to]] = [next[to], next[from]];
  return next;
}

export function ContextMenu() {
  const menu = useUi(s => s.menu);
  const lib = useLibrary();
  if (!menu) return null;
  const { target } = menu;

  let entries: MenuEntry[] = [];
  let label = '';

  if (target.kind === 'item') {
    const item = lib.itemsById.get(target.id);
    if (!item) return null;
    const ids = targetsOf(item.id);
    const items = ids.map(id => lib.itemsById.get(id)).filter((i): i is LibraryItem => !!i);
    const many = items.length > 1;
    const project = target.projectId ? lib.projectsById.get(target.projectId) : undefined;
    label = many ? `${items.length} items` : item.title;
    entries = [
      ...(many
        ? []
        : ([
            { label: 'Open', icon: <ExternalLink size={S} />, onSelect: () => openItem(item, lib.accounts) },
            {
              label: 'Open with account',
              icon: <User size={S} />,
              submenu: [
                ...lib.accounts.map(a => ({ label: a.name, onSelect: () => openItem(item, lib.accounts, a) })),
                { label: 'Browser default', onSelect: () => openItem(item, lib.accounts, 'browser') }
              ]
            },
            { label: 'Copy link', icon: <Copy size={S} />, onSelect: () => copyLink(item.url) },
            { label: 'Edit details', icon: <Pencil size={S} />, hint: 'E', onSelect: () => showDetails(item, target.projectId) },
            'divider'
          ] satisfies MenuEntry[])),
      { label: items.every(i => i.isPinned) ? 'Unpin' : 'Pin', icon: <Pin size={S} />, hint: 'P', onSelect: () => toggleFlag(items, 'isPinned') },
      { label: items.every(i => i.isFavorite) ? 'Remove favorite' : 'Favorite', icon: <Heart size={S} />, hint: 'F', onSelect: () => toggleFlag(items, 'isFavorite') },
      { label: 'Move to collection…', icon: <FolderInput size={S} />, hint: 'M', onSelect: () => openDialog({ kind: 'move', ids }) },
      { label: 'Projects…', icon: <Plus size={S} />, onSelect: () => openDialog({ kind: 'assign', ids }) },
      { label: 'Tags…', icon: <Tag size={S} />, onSelect: () => openDialog({ kind: 'tag', ids }) },
      ...(items.every(i => i.type === 'article')
        ? [{
            label: 'Reading status',
            icon: <BookOpen size={S} />,
            submenu: (Object.keys(STATUS_LABELS) as ReadingStatus[]).map(s => ({
              label: STATUS_LABELS[s],
              checked: items.every(i => i.readingStatus === s),
              onSelect: () => attempt(Items.setReadingStatus(ids, s))
            }))
          }]
        : []),
      {
        label: 'Change type',
        icon: <Compass size={S} />,
        submenu: [
          ...([['quick_link', <Zap size={S} />], ['bookmark', <Bookmark size={S} />], ['article', <BookOpen size={S} />]] as const).map(
            ([type, icon]) => ({
              label: TYPE_LABELS[type],
              icon,
              checked: items.every(i => i.type === type),
              onSelect: () => attempt(Items.convert(ids, type))
            })
          ),
          'divider' as const,
          {
            label: 'Design reference',
            icon: <Palette size={S} />,
            checked: items.every(i => i.design),
            onSelect: () => setDesignReference(items, !items.every(i => i.design))
          }
        ]
      },
      ...(items.every(i => i.type === 'quick_link')
        ? [{
            label: items.every(i => i.isHidden) ? 'Show on Home' : 'Hide from Home',
            icon: <EyeOff size={S} />,
            onSelect: () => toggleFlag(items, 'isHidden')
          }]
        : []),
      'divider',
      ...(project
        ? [{ label: `Remove from ${project.name}`, icon: <Unlink size={S} />, onSelect: () => attempt(Projects.unassign(ids, project.id).then(clearSelection)) }]
        : []),
      { label: many ? `Delete ${items.length} items` : 'Delete', icon: <Trash2 size={S} />, hint: 'Del', danger: true, onSelect: () => openDialog({ kind: 'delete-items', ids }) }
    ];
  } else if (target.kind === 'collection') {
    const c = lib.collections.find(x => x.id === target.id);
    if (!c) return null;
    label = c.name;
    const siblings = lib.collections.filter(x => (x.parentId ?? '') === (c.parentId ?? '')).map(x => x.id);
    // Siblings share the positions they already hold, so other levels are unaffected.
    const shift = (by: 1 | -1) => () => {
      const order = shifted(siblings, c.id, by);
      const all = lib.collections.map(x => x.id);
      let n = 0;
      attempt(Collections.reorder(all.map(id => (siblings.includes(id) ? order[n++] : id))));
    };
    entries = [
      { label: 'Edit collection', icon: <Pencil size={S} />, onSelect: () => openDialog({ kind: 'collection', id: c.id }) },
      { label: 'New collection inside', icon: <FolderPlus size={S} />, onSelect: () => openDialog({ kind: 'collection', parentId: c.id }) },
      { label: 'Add link here', icon: <Plus size={S} />, onSelect: () => openDialog({ kind: 'add', defaults: { collectionId: c.id } }) },
      { label: 'Move up', icon: <ArrowUp size={S} />, onSelect: shift(-1) },
      { label: 'Move down', icon: <ArrowDown size={S} />, onSelect: shift(1) },
      { label: 'Duplicate folder', icon: <Copy size={S} />, onSelect: () => attempt(Collections.duplicate(c.id)) },
      { label: 'Merge into…', icon: <GitMerge size={S} />, onSelect: () => openDialog({ kind: 'merge-collection', id: c.id }) },
      { label: 'Export', icon: <Download size={S} />, onSelect: () => openDialog({ kind: 'transfer', tab: 'export', scope: { type: 'collection', collectionId: c.id } }) },
      'divider',
      { label: 'Delete collection', icon: <Trash2 size={S} />, danger: true, onSelect: () => openDialog({ kind: 'delete-collection', id: c.id }) }
    ];
  } else {
    const p = lib.projectsById.get(target.id);
    if (!p) return null;
    label = p.name;
    const ids = lib.projects.map(x => x.id);
    entries = [
      { label: 'Edit project', icon: <Pencil size={S} />, onSelect: () => openDialog({ kind: 'project', id: p.id }) },
      { label: 'Add new link', icon: <Plus size={S} />, onSelect: () => openDialog({ kind: 'add', defaults: { projectId: p.id } }) },
      { label: 'Add from library', icon: <Archive size={S} />, onSelect: () => openDialog({ kind: 'add-existing', projectId: p.id }) },
      { label: 'Move up', icon: <ArrowUp size={S} />, onSelect: () => attempt(Projects.reorder(shifted(ids, p.id, -1))) },
      { label: 'Move down', icon: <ArrowDown size={S} />, onSelect: () => attempt(Projects.reorder(shifted(ids, p.id, 1))) },
      { label: 'Export', icon: <Download size={S} />, onSelect: () => openDialog({ kind: 'transfer', tab: 'export', scope: { type: 'project', projectId: p.id } }) },
      'divider',
      { label: 'Delete project', icon: <Trash2 size={S} />, danger: true, onSelect: () => openDialog({ kind: 'delete-project', id: p.id }) }
    ];
  }

  return <Menu key={`${menu.x},${menu.y},${target.id}`} x={menu.x} y={menu.y} entries={entries} onClose={close} label={label} />;
}
