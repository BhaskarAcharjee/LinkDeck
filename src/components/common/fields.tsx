import { Check, ChevronsUpDown, Plus, X } from 'lucide-react';
import { useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { useLibrary } from '../../app/library';
import { Collections, Projects } from '../../core/repositories/LibraryRepository';
import { buildTree, flattenTree, getPathName } from '../../services/library/collectionTree';
import { CollectionGlyph, ProjectToken } from './Glyph';

export function Field({ label, hint, children }: { label: string; hint?: ReactNode; children: (id: string) => ReactNode }) {
  const id = useId();
  return (
    <div>
      <label className="label" htmlFor={id}>
        {label}
      </label>
      {children(id)}
      {hint && <p className="mt-1.5 text-[13px] text-deck-text-muted">{hint}</p>}
    </div>
  );
}

/** A text field that saves when you leave it, or on Enter. */
export function AutosaveText({
  id, value, onSave, multiline, required, ...rest
}: {
  id?: string;
  value: string;
  onSave: (value: string) => void;
  multiline?: boolean;
  required?: boolean;
  placeholder?: string;
  'aria-label'?: string;
  className?: string;
  type?: string;
}) {
  const [draft, setDraft] = useState(value);
  const [saved, setSaved] = useState(value);
  if (saved !== value) {
    setSaved(value);
    setDraft(value);
  }
  const commit = () => {
    const next = draft.trim();
    if (required && !next) setDraft(value);
    else if (next !== value) onSave(next);
  };
  const { className = '', type, ...props } = rest;
  return multiline ? (
    <textarea id={id} className={`input ${className}`} value={draft} onChange={e => setDraft(e.target.value)} onBlur={commit} {...props} />
  ) : (
    <input
      id={id}
      type={type}
      className={`input ${className}`}
      value={draft}
      onChange={e => setDraft(e.target.value)}
      onBlur={commit}
      onKeyDown={e => {
        if (e.key === 'Enter') e.currentTarget.blur();
      }}
      {...props}
    />
  );
}

export function Segmented<T extends string>({ label, value, options, onChange }: {
  label: string;
  value: T;
  options: { value: T; label: string; icon?: ReactNode }[];
  onChange: (value: T) => void;
}) {
  return (
    <div role="radiogroup" aria-label={label} className="flex gap-0.5 rounded-md bg-deck-elevated p-0.5">
      {options.map(o => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={value === o.value}
          onClick={() => onChange(o.value)}
          className={`flex h-8 min-w-0 flex-1 items-center justify-center gap-1.5 rounded px-2.5 text-[13px] font-medium transition-colors ${
            value === o.value ? 'bg-deck-card text-deck-text shadow-sm' : 'text-deck-text-muted hover:text-deck-text'
          }`}
        >
          {o.icon}
          <span className="truncate">{o.label}</span>
        </button>
      ))}
    </div>
  );
}

export function Toggle({ label, hint, checked, onChange }: { label: string; hint?: string; checked: boolean; onChange: (on: boolean) => void }) {
  return (
    <label className="flex cursor-pointer items-start gap-3 py-1">
      <input type="checkbox" checked={checked} onChange={e => onChange(e.target.checked)} className="mt-0.5 h-4 w-4 accent-[rgb(var(--deck-accent))]" />
      <span>
        <span className="font-medium">{label}</span>
        {hint && <span className="block text-[13px] text-deck-text-muted">{hint}</span>}
      </span>
    </label>
  );
}

export function TagInput({ id, value, onChange }: { id?: string; value: string[]; onChange: (tags: string[]) => void }) {
  const { tags } = useLibrary();
  const [text, setText] = useState('');
  const query = text.trim().toLowerCase();
  const matches = query ? tags.filter(t => t.toLowerCase().includes(query) && !value.includes(t)).slice(0, 6) : [];

  const add = (raw: string) => {
    const next = raw.split(',').map(t => t.trim().replace(/^#/, '')).filter(t => t && !value.includes(t));
    if (next.length) onChange([...value, ...new Set(next)]);
    setText('');
  };

  return (
    <div>
      <div className="flex min-h-9 flex-wrap items-center gap-1.5 rounded-md border border-deck-border bg-deck-card px-2 py-1 focus-within:border-deck-accent focus-within:ring-1 focus-within:ring-deck-accent">
        {value.map(t => (
          <span key={t} className="flex items-center gap-1 rounded bg-deck-elevated py-0.5 pl-2 pr-1 text-[13px]">
            {t}
            <button type="button" aria-label={`Remove tag ${t}`} className="rounded p-0.5 text-deck-text-muted hover:text-deck-text" onClick={() => onChange(value.filter(x => x !== t))}>
              <X size={12} />
            </button>
          </span>
        ))}
        <input
          id={id}
          value={text}
          placeholder={value.length ? '' : 'Add tags'}
          onChange={e => (e.target.value.endsWith(',') ? add(e.target.value) : setText(e.target.value))}
          onKeyDown={e => {
            if (e.key === 'Enter' && query) {
              e.preventDefault();
              add(text);
            } else if (e.key === 'Backspace' && !text && value.length) onChange(value.slice(0, -1));
          }}
          onBlur={() => query && add(text)}
          className="h-7 min-w-20 flex-1 bg-transparent px-1 placeholder:text-deck-text-muted focus:outline-none"
        />
      </div>
      {matches.length > 0 && (
        <div className="mt-1.5 flex flex-wrap gap-1">
          {matches.map(t => (
            <button key={t} type="button" className="chip h-7 bg-deck-elevated" onMouseDown={e => e.preventDefault()} onClick={() => add(t)}>
              {t}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

interface Option {
  id: string;
  label: string;
  path?: string;
  depth?: number;
  icon: ReactNode;
}

/** Searchable list with keyboard selection and a "create" row. */
export function OptionList({ options, selected, onPick, onCreate, noun, autoFocus }: {
  options: Option[];
  selected: (id: string) => boolean;
  onPick: (id: string) => void;
  onCreate?: (name: string) => Promise<string>;
  noun: string;
  autoFocus?: boolean;
}) {
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const listRef = useRef<HTMLDivElement>(null);
  const q = query.trim().toLowerCase();
  const shown = q ? options.filter(o => (o.path ?? o.label).toLowerCase().includes(q)) : options;
  const canCreate = !!onCreate && !!q && !options.some(o => o.label.toLowerCase() === q);
  const total = shown.length + (canCreate ? 1 : 0);
  const create = async () => {
    const id = await onCreate!(query.trim());
    setQuery('');
    onPick(id);
  };

  useEffect(() => {
    listRef.current?.querySelector('[data-active="true"]')?.scrollIntoView({ block: 'nearest' });
  }, [active]);

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      setActive(a => (total ? (a + (e.key === 'ArrowDown' ? 1 : total - 1)) % total : 0));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      e.stopPropagation();
      if (active < shown.length) onPick(shown[active].id);
      else if (canCreate) void create();
    }
  };

  const row = 'flex w-full items-center gap-2 px-3 py-2 text-left hover:bg-deck-elevated data-[active=true]:bg-deck-elevated';
  return (
    <div onKeyDown={onKeyDown}>
      <input
        autoFocus={autoFocus}
        className="input rounded-b-none"
        placeholder={onCreate ? `Search or create a ${noun}` : `Search ${noun}s`}
        aria-label={`Search ${noun}s`}
        value={query}
        onChange={e => {
          setQuery(e.target.value);
          setActive(0);
        }}
      />
      <div ref={listRef} className="max-h-60 overflow-y-auto rounded-b-md border border-t-0 border-deck-border bg-deck-card" role="listbox" aria-label={`${noun}s`}>
        {shown.map((o, i) => (
          <button
            key={o.id}
            type="button"
            role="option"
            aria-selected={selected(o.id)}
            data-active={i === active}
            onClick={() => onPick(o.id)}
            className={row}
            style={{ paddingLeft: q ? undefined : 12 + (o.depth ?? 0) * 18 }}
          >
            {o.icon}
            <span className="min-w-0 flex-1 truncate">{q ? (o.path ?? o.label) : o.label}</span>
            {selected(o.id) && <Check size={16} className="shrink-0 text-deck-accent" />}
          </button>
        ))}
        {canCreate && (
          <button type="button" data-active={active === shown.length} className={`${row} font-medium text-deck-accent`} onClick={() => void create()}>
            <Plus size={16} />
            Create "{query.trim()}"
          </button>
        )}
        {total === 0 && <p className="px-3 py-4 text-deck-text-muted">No {noun}s yet. Type a name to create one.</p>}
      </div>
    </div>
  );
}

export function useCollectionOptions(exclude: string[] = []): Option[] {
  const { collections } = useLibrary();
  return flattenTree(buildTree(collections))
    .filter(n => !exclude.includes(n.collection.id))
    .map(({ collection: c, depth }) => ({
      id: c.id,
      label: c.name,
      path: getPathName(collections, c.id),
      depth,
      icon: <CollectionGlyph icon={c.icon} />
    }));
}

const NONE = 'none';

export function CollectionPicker({ value, onChange, noneLabel = 'Unsorted', exclude, autoFocus, allowCreate = true }: {
  value: string | undefined | null;
  onChange: (id: string | undefined) => void;
  noneLabel?: string;
  exclude?: string[];
  autoFocus?: boolean;
  allowCreate?: boolean;
}) {
  const options = useCollectionOptions(exclude);
  return (
    <OptionList
      autoFocus={autoFocus}
      noun="collection"
      options={[{ id: NONE, label: noneLabel, icon: <CollectionGlyph icon="Inbox" /> }, ...options]}
      selected={id => (id === NONE ? value === undefined : id === value)}
      onPick={id => onChange(id === NONE ? undefined : id)}
      onCreate={allowCreate ? async name => (await Collections.create({ name })).id : undefined}
    />
  );
}

/** Shows the current value and opens the picker underneath. */
export function CollectionSelect({ id, value, onChange }: { id?: string; value: string | undefined; onChange: (id: string | undefined) => void }) {
  const { collections } = useLibrary();
  const [open, setOpen] = useState(false);
  const current = collections.find(c => c.id === value);
  if (open) {
    return (
      <CollectionPicker
        autoFocus
        value={value}
        onChange={next => {
          onChange(next);
          setOpen(false);
        }}
      />
    );
  }
  return (
    <button id={id} type="button" className="input flex items-center gap-2 text-left" onClick={() => setOpen(true)}>
      <CollectionGlyph icon={current?.icon ?? (value ? undefined : 'Inbox')} />
      <span className="min-w-0 flex-1 truncate">{current ? getPathName(collections, current.id) : 'Unsorted'}</span>
      <ChevronsUpDown size={14} className="text-deck-text-muted" />
    </button>
  );
}

export function ProjectPicker({ value, onToggle, autoFocus }: {
  value: string[];
  onToggle: (id: string, on: boolean) => void;
  autoFocus?: boolean;
}) {
  const { projects } = useLibrary();
  return (
    <OptionList
      autoFocus={autoFocus}
      noun="project"
      options={projects.map(p => ({ id: p.id, label: p.name, icon: <ProjectToken project={p} size={18} /> }))}
      selected={id => value.includes(id)}
      onPick={id => onToggle(id, !value.includes(id))}
      onCreate={async name => (await Projects.create({ name, color: nextColor(projects.length) })).id}
    />
  );
}

export const PROJECT_COLORS = [
  '#0F8B8D', '#E5484D', '#E8A317', '#7A5CFA', '#2D8CFF', '#17A673', '#D6457F', '#E4572E', '#64748B', '#8B5E3C'
];
export const nextColor = (index: number) => PROJECT_COLORS[index % PROJECT_COLORS.length];
