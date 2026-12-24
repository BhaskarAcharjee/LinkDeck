import { FolderPlus, Import, Keyboard, Plus, Search, Settings } from 'lucide-react';
import { useDeferredValue, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { openItem, showDetails } from '../../app/actions';
import { useLibrary } from '../../app/library';
import { navigate } from '../../app/router';
import { closeDialog, openDialog } from '../../app/ui';
import { PLATFORM_LABELS } from '../../services/design/platforms';
import { getPathName } from '../../services/library/collectionTree';
import { SEARCH_PREFIXES } from '../../services/search/searchEngine';
import { CollectionGlyph, ProjectToken } from '../common/Glyph';
import { TYPE_LABELS } from '../common/ItemMenu';
import { ItemIcon } from '../items/parts';
import { looksLikeUrl } from '../pages/Home';

interface Row {
  key: string;
  icon: ReactNode;
  title: string;
  detail?: string;
  run: () => void;
  /** Alternative action for Ctrl+Enter. */
  edit?: () => void;
}

export function CommandPalette({ initialQuery = '' }: { initialQuery?: string }) {
  const lib = useLibrary();
  const [query, setQuery] = useState(initialQuery);
  const deferred = useDeferredValue(query);
  const [active, setActive] = useState(0);
  const ref = useRef<HTMLDialogElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (el && !el.open) el.showModal();
    return () => el?.close();
  }, []);
  useEffect(() => {
    listRef.current?.querySelector('[data-active="true"]')?.scrollIntoView({ block: 'nearest' });
  }, [active]);

  const rows = useMemo((): Row[] => {
    const q = deferred.trim();
    const commands: Row[] = [
      { key: 'c:add', icon: <Plus size={18} />, title: 'Add a link', run: () => openDialog({ kind: 'add' }) },
      { key: 'c:col', icon: <FolderPlus size={18} />, title: 'New collection', run: () => openDialog({ kind: 'collection' }) },
      { key: 'c:proj', icon: <Plus size={18} />, title: 'New project', run: () => openDialog({ kind: 'project' }) },
      { key: 'c:io', icon: <Import size={18} />, title: 'Import and export', run: () => openDialog({ kind: 'transfer', tab: 'import' }) },
      { key: 'c:set', icon: <Settings size={18} />, title: 'Settings', run: () => navigate('settings') },
      { key: 'c:keys', icon: <Keyboard size={18} />, title: 'Keyboard shortcuts', run: () => openDialog({ kind: 'shortcuts' }) }
    ];
    if (looksLikeUrl(q)) {
      const save = { key: 'c:save', icon: <Plus size={18} />, title: 'Save this link', detail: q, run: () => openDialog({ kind: 'add', page: { url: q } }) };
      return [save, ...hits(q)];
    }
    if (!q) {
      const recent = lib.items.filter(i => i.lastOpenedAt).sort((a, b) => b.lastOpenedAt! - a.lastOpenedAt!);
      return [...recent.slice(0, 6).map(itemRow), ...commands];
    }
    return [...hits(q), ...commands.filter(c => c.title.toLowerCase().includes(q.toLowerCase()))];

    function itemRow(item: (typeof lib.items)[number]): Row {
      const projects = (lib.linksByItem.get(item.id) ?? []).flatMap(l => lib.projectsById.get(l.projectId)?.name ?? []);
      return {
        key: item.id,
        icon: <ItemIcon item={item} size="sm" />,
        title: item.title,
        detail: [item.design ? (item.design.platform === 'other' ? 'Design reference' : `${PLATFORM_LABELS[item.design.platform]} reference`) : TYPE_LABELS[item.type], getPathName(lib.collections, item.collectionId) || 'Unsorted', ...projects].join(' · '),
        run: () => openItem(item, lib.accounts),
        edit: () => showDetails(item)
      };
    }
    function hits(text: string): Row[] {
      return lib.index.universal(text, 40).map(h =>
        h.kind === 'item'
          ? itemRow(h.item)
          : h.kind === 'project'
            ? { key: h.project.id, icon: <ProjectToken project={h.project} size={20} />, title: h.project.name, detail: 'Project', run: () => navigate('project', h.project.id) }
            : {
                key: h.collection.id,
                icon: <CollectionGlyph icon={h.collection.icon} size={18} />,
                title: getPathName(lib.collections, h.collection.id),
                detail: 'Collection',
                run: () => navigate('collection', h.collection.id)
              }
      );
    }
  }, [deferred, lib]);

  const pick = (row: Row | undefined, edit = false) => {
    if (!row) return;
    closeDialog();
    if (edit && row.edit) row.edit();
    else row.run();
  };

  return (
    <dialog
      ref={ref}
      aria-label="Search"
      className="m-0 h-dvh max-h-none w-full max-w-none bg-transparent p-0 text-deck-text backdrop:bg-black/50 sm:px-6 sm:pt-[12vh]"
      onCancel={e => {
        e.preventDefault();
        closeDialog();
      }}
      onMouseDown={e => e.target === ref.current && closeDialog()}
    >
      <div className="anim-rise mx-auto flex h-full w-full max-w-2xl flex-col overflow-hidden border-deck-border bg-deck-card shadow-2xl sm:h-auto sm:max-h-[70vh] sm:rounded-xl sm:border">
        <div className="flex items-center gap-3 border-b border-deck-border px-4">
          <Search size={18} className="shrink-0 text-deck-text-muted" />
          <input
            autoFocus
            role="combobox"
            aria-expanded
            aria-controls="palette-results"
            aria-activedescendant={rows[active] ? `palette-${active}` : undefined}
            className="h-14 min-w-0 flex-1 bg-transparent text-base placeholder:text-deck-text-muted focus:outline-none"
            placeholder="Title, address, tag, project, platform or note"
            value={query}
            onChange={e => {
              setQuery(e.target.value);
              setActive(0);
            }}
            onKeyDown={e => {
              if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
                e.preventDefault();
                if (rows.length) setActive(a => (a + (e.key === 'ArrowDown' ? 1 : rows.length - 1)) % rows.length);
              } else if (e.key === 'Enter') {
                e.preventDefault();
                pick(rows[active], e.ctrlKey || e.metaKey);
              }
            }}
          />
          <button type="button" className="btn btn-quiet sm:hidden" onClick={closeDialog}>
            Close
          </button>
        </div>
        {query.startsWith('@') && !query.includes(' ') && (
          <div className="flex flex-wrap gap-1 border-b border-deck-border px-3 py-2">
            {SEARCH_PREFIXES.filter(p => p.startsWith(query.slice(1).toLowerCase())).map(p => (
              <button key={p} type="button" className="chip h-7 bg-deck-elevated" onClick={() => setQuery(`@${p} `)}>
                @{p}
              </button>
            ))}
          </div>
        )}
        <div ref={listRef} id="palette-results" role="listbox" aria-label="Results" className="min-h-0 flex-1 overflow-y-auto p-1.5">
          {rows.map((row, i) => (
            <button
              key={row.key}
              id={`palette-${i}`}
              type="button"
              role="option"
              tabIndex={-1}
              aria-selected={i === active}
              data-active={i === active}
              onMouseMove={() => active !== i && setActive(i)}
              onClick={e => pick(row, e.ctrlKey || e.metaKey)}
              className="flex w-full items-center gap-3 rounded-md px-3 py-2 text-left data-[active=true]:bg-deck-elevated"
            >
              <span className="flex w-6 shrink-0 justify-center text-deck-text-muted">{row.icon}</span>
              <span className="min-w-0 flex-1">
                <span className="block truncate">{row.title}</span>
                {row.detail && <span className="block truncate text-[13px] text-deck-text-muted">{row.detail}</span>}
              </span>
            </button>
          ))}
          {rows.length === 0 && <p className="px-3 py-10 text-center text-deck-text-muted">No results for "{query}"</p>}
        </div>
        <p className="hidden border-t border-deck-border px-4 py-2 text-[13px] text-deck-text-muted sm:block">Enter opens. Ctrl Enter shows details. Type @ to filter.</p>
      </div>
    </dialog>
  );
}
