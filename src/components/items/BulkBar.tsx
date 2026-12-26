import { Copy, Download, FolderInput, FolderKanban, Heart, Pin, Tag, Trash2, X } from 'lucide-react';
import { copyLinks, toggleFlag } from '../../app/actions';
import { useLibrary } from '../../app/library';
import { attempt, clearSelection, openDialog, selectAllVisible, useUi } from '../../app/ui';
import { Items } from '../../core/repositories/LibraryRepository';
import type { ItemType, LibraryItem } from '../../core/types';
import { TYPE_LABELS } from '../common/ItemMenu';

export function BulkBar() {
  const selection = useUi(s => s.selection);
  const { itemsById } = useLibrary();
  const ids = [...selection];
  const items = ids.map(id => itemsById.get(id)).filter((i): i is LibraryItem => !!i);
  if (items.length === 0) return null;

  const button = (label: string, icon: React.ReactNode, onClick: () => void, danger = false) => (
    <button type="button" className={`btn btn-quiet px-2.5 ${danger ? '!text-deck-danger' : ''}`} title={label} onClick={onClick}>
      {icon}
      <span className="hidden xl:inline">{label}</span>
      <span className="sr-only xl:hidden">{label}</span>
    </button>
  );
  return (
    <div role="toolbar" aria-label="Actions for selected items" className="anim-rise fixed inset-x-2 bottom-[calc(4.25rem+env(safe-area-inset-bottom))] z-30 mx-auto flex w-fit max-w-[calc(100%-1rem)] items-center gap-0.5 rounded-lg border border-deck-border bg-deck-card p-1.5 shadow-xl md:bottom-5 md:left-64">
      <span className="whitespace-nowrap px-2 font-medium tabular-nums">{items.length} selected</span>
      <div className="scroll-x flex items-center gap-0.5">
        <button type="button" className="btn btn-quiet px-2.5" onClick={selectAllVisible}>
          Select all
        </button>
        {button('Move', <FolderInput size={16} />, () => openDialog({ kind: 'move', ids }))}
        {button('Projects', <FolderKanban size={16} />, () => openDialog({ kind: 'assign', ids }))}
        {button('Tags', <Tag size={16} />, () => openDialog({ kind: 'tag', ids }))}
        {button('Pin', <Pin size={16} />, () => toggleFlag(items, 'isPinned'))}
        {button('Favorite', <Heart size={16} />, () => toggleFlag(items, 'isFavorite'))}
        <select className="input w-auto" aria-label="Change type" value="" onChange={e => attempt(Items.convert(ids, e.target.value as ItemType))}>
          <option value="" disabled>
            Change type
          </option>
          {(Object.keys(TYPE_LABELS) as ItemType[]).map(t => (
            <option key={t} value={t}>
              {TYPE_LABELS[t]}
            </option>
          ))}
        </select>
        {button('Copy URLs', <Copy size={16} />, () => copyLinks(items))}
        {button('Export', <Download size={16} />, () => openDialog({ kind: 'transfer', tab: 'export', scope: { type: 'selection', itemIds: ids } }))}
        {button('Delete', <Trash2 size={16} />, () => openDialog({ kind: 'delete-items', ids }), true)}
      </div>
      <button type="button" className="icon-btn" aria-label="Clear selection" onClick={clearSelection}>
        <X size={16} />
      </button>
    </div>
  );
}
