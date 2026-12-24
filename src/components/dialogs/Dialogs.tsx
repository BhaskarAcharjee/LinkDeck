import { useRef, useState } from 'react';
import { deleteItems, openItem } from '../../app/actions';
import { useLibrary } from '../../app/library';
import { navigate } from '../../app/router';
import { attempt, clearSelection, closeDialog, notify, useUi } from '../../app/ui';
import { Collections, Items, Projects } from '../../core/repositories/LibraryRepository';
import type { LibraryItem } from '../../core/types';
import { clearLibrary } from '../../services/import-export/libraryStore';
import { getDescendantIds } from '../../services/library/collectionTree';
import { compressImage } from '../../services/previews/previewService';
import { AccountProfilesModal } from '../accounts/AccountProfilesModal';
import { AccountRoutingLab } from '../accounts/AccountRoutingLab';
import { AccountBadge } from '../common/AccountBadge';
import { Dialog } from '../common/Dialog';
import { CollectionPicker, CollectionSelect, Field, nextColor, PROJECT_COLORS, ProjectPicker, TagInput } from '../common/fields';
import { GLYPHS, ProjectToken } from '../common/Glyph';
import { ItemIcon } from '../items/parts';
import { AddDialog } from './AddDialog';
import { CommandPalette } from './CommandPalette';
import { TransferDialog } from './TransferDialog';

const plural = (n: number, one: string) => `${n} ${one}${n === 1 ? '' : 's'}`;
const done = (action: Promise<unknown>) => {
  attempt(action.then(clearSelection));
  closeDialog();
};

export function DialogHost() {
  const dialog = useUi(s => s.dialog);
  const { accounts } = useLibrary();
  if (!dialog) return null;
  switch (dialog.kind) {
    case 'add':
      return <AddDialog page={dialog.page} defaults={dialog.defaults} />;
    case 'collection':
      return <CollectionDialog id={dialog.id} parentId={dialog.parentId} />;
    case 'project':
      return <ProjectDialog id={dialog.id} />;
    case 'delete-items':
      return <DeleteItems ids={dialog.ids} />;
    case 'delete-collection':
      return <DeleteCollection id={dialog.id} />;
    case 'delete-project':
      return <DeleteProject id={dialog.id} />;
    case 'merge-collection':
      return <MergeCollection id={dialog.id} />;
    case 'move':
      return <MoveItems ids={dialog.ids} />;
    case 'assign':
      return <AssignProjects ids={dialog.ids} />;
    case 'tag':
      return <TagItems ids={dialog.ids} />;
    case 'add-existing':
      return <AddExisting projectId={dialog.projectId} />;
    case 'transfer':
      return <TransferDialog initialTab={dialog.tab} initialScope={dialog.scope} initialFile={dialog.file} />;
    case 'pick-account':
      return <PickAccount item={dialog.item} />;
    case 'palette':
      return <CommandPalette initialQuery={dialog.query} />;
    case 'accounts':
      return <AccountProfilesModal isOpen onClose={closeDialog} accounts={accounts} onRefresh={() => {}} />;
    case 'routing-lab':
      return <AccountRoutingLab isOpen onClose={closeDialog} accounts={accounts} />;
    case 'shortcuts':
      return <Shortcuts />;
    case 'clear-library':
      return <ClearLibrary />;
  }
}

function Confirm({ title, children, action, onConfirm }: { title: string; children: React.ReactNode; action: string; onConfirm: () => void }) {
  return (
    <Dialog
      title={title}
      onClose={closeDialog}
      width="max-w-md"
      footer={
        <>
          <button type="button" className="btn btn-quiet" onClick={closeDialog}>
            Cancel
          </button>
          <button type="button" autoFocus className="btn btn-danger" onClick={onConfirm}>
            {action}
          </button>
        </>
      }
    >
      <div className="space-y-3 text-deck-text-secondary">{children}</div>
    </Dialog>
  );
}

// --------------------------------------------------------------- items

function useItems(ids: string[]): LibraryItem[] {
  const { itemsById } = useLibrary();
  return ids.map(id => itemsById.get(id)).filter((i): i is LibraryItem => !!i);
}

function DeleteItems({ ids }: { ids: string[] }) {
  const items = useItems(ids);
  const { linksByItem } = useLibrary();
  const linked = items.filter(i => linksByItem.has(i.id)).length;
  return (
    <Confirm
      title={items.length === 1 ? `Delete "${items[0].title}"?` : `Delete ${items.length} items?`}
      action="Delete"
      onConfirm={() => {
        deleteItems(ids);
        closeDialog();
      }}
    >
      <p>
        {items.length === 1 ? 'It is' : 'They are'} removed from the library
        {linked > 0 && ' and from every project'}. You can undo this right after.
      </p>
    </Confirm>
  );
}

function MoveItems({ ids }: { ids: string[] }) {
  const items = useItems(ids);
  const shared = items.every(i => i.collectionId === items[0]?.collectionId) ? items[0]?.collectionId : null;
  return (
    <Dialog title={`Move ${plural(items.length, 'item')}`} description="Projects, tags and notes stay as they are." onClose={closeDialog} width="max-w-md">
      <CollectionPicker autoFocus value={shared} onChange={id => done(Items.move(ids, id))} />
    </Dialog>
  );
}

function AssignProjects({ ids }: { ids: string[] }) {
  const items = useItems(ids);
  const { linksByItem } = useLibrary();
  // Checked means every selected item is already in the project.
  const counts = new Map<string, number>();
  for (const i of items) for (const l of linksByItem.get(i.id) ?? []) counts.set(l.projectId, (counts.get(l.projectId) ?? 0) + 1);
  const all = [...counts].filter(([, n]) => n === items.length).map(([id]) => id);
  return (
    <Dialog
      title={items.length === 1 ? 'Projects' : `Projects for ${items.length} items`}
      description="Choose any number. Items stay in their collections."
      onClose={closeDialog}
      width="max-w-md"
      footer={
        <button type="button" className="btn btn-primary" onClick={closeDialog}>
          Done
        </button>
      }
    >
      <ProjectPicker autoFocus value={all} onToggle={(id, on) => attempt(on ? Projects.assign(ids, id) : Projects.unassign(ids, id))} />
    </Dialog>
  );
}

function TagItems({ ids }: { ids: string[] }) {
  const items = useItems(ids);
  const shared = [...new Set(items.flatMap(i => i.tags))].filter(t => items.every(i => i.tags.includes(t)));
  const [tags, setTags] = useState(shared);
  return (
    <Dialog
      title={items.length === 1 ? 'Tags' : `Tags on all ${items.length} items`}
      description={items.length > 1 ? 'Tags that only some of them have are left alone.' : undefined}
      onClose={closeDialog}
      width="max-w-md"
      footer={
        <button type="button" className="btn btn-primary" onClick={() => done(Items.tag(ids, tags, shared.filter(t => !tags.includes(t))))}>
          Save tags
        </button>
      }
    >
      <TagInput value={tags} onChange={setTags} />
    </Dialog>
  );
}

function AddExisting({ projectId }: { projectId: string }) {
  const lib = useLibrary();
  const project = lib.projectsById.get(projectId);
  const [query, setQuery] = useState('');
  const [chosen, setChosen] = useState<string[]>([]);
  if (!project) return null;
  const linked = new Set(lib.linksByProject.get(projectId)?.map(l => l.itemId));
  const matches = lib.index.items(query).filter(i => !linked.has(i.id));
  return (
    <Dialog
      title={`Add to ${project.name}`}
      onClose={closeDialog}
      footer={
        <button type="button" className="btn btn-primary" disabled={!chosen.length} onClick={() => done(Projects.assign(chosen, projectId))}>
          Add {plural(chosen.length, 'item')}
        </button>
      }
    >
      <input type="search" autoFocus className="input" placeholder="Search your library" aria-label="Search your library" value={query} onChange={e => setQuery(e.target.value)} />
      <ul className="mt-2">
        {matches.slice(0, 80).map(i => (
          <li key={i.id}>
            <label className="flex cursor-pointer items-center gap-3 rounded-md px-2 py-2 hover:bg-deck-elevated">
              <input
                type="checkbox"
                className="h-4 w-4 shrink-0 accent-[rgb(var(--deck-accent))]"
                checked={chosen.includes(i.id)}
                onChange={e => setChosen(e.target.checked ? [...chosen, i.id] : chosen.filter(c => c !== i.id))}
              />
              <ItemIcon item={i} size="sm" />
              <span className="min-w-0 flex-1 truncate">{i.title}</span>
              <span className="hidden shrink-0 text-[13px] text-deck-text-muted sm:block">{i.domain}</span>
            </label>
          </li>
        ))}
      </ul>
      {matches.length > 80 && <p className="px-2 py-2 text-[13px] text-deck-text-muted">{matches.length - 80} more. Search to narrow the list.</p>}
      {matches.length === 0 && <p className="py-8 text-center text-deck-text-muted">Nothing else matches.</p>}
    </Dialog>
  );
}

function PickAccount({ item }: { item: LibraryItem }) {
  const { accounts } = useLibrary();
  const pick = (account: (typeof accounts)[number] | 'browser') => {
    closeDialog();
    openItem(item, accounts, account);
  };
  return (
    <Dialog title={`Open ${item.title} with`} onClose={closeDialog} width="max-w-sm">
      <div
        onKeyDown={e => {
          const n = Number(e.key);
          if (e.key === '0') pick('browser');
          else if (n >= 1 && n <= accounts.length) pick(accounts[n - 1]);
        }}
      >
        {accounts.map((a, n) => (
          <button key={a.id} type="button" autoFocus={n === 0} className="flex w-full items-center gap-3 rounded-md px-2 py-2.5 text-left hover:bg-deck-elevated" onClick={() => pick(a)}>
            <AccountBadge account={a} size="md" />
            <span className="min-w-0 flex-1 truncate font-medium">{a.name}</span>
            <kbd className="text-xs text-deck-text-muted">{n + 1}</kbd>
          </button>
        ))}
        <button type="button" className="flex w-full items-center gap-3 rounded-md px-2 py-2.5 text-left hover:bg-deck-elevated" onClick={() => pick('browser')}>
          <span className="flex-1">Browser default</span>
          <kbd className="text-xs text-deck-text-muted">0</kbd>
        </button>
      </div>
    </Dialog>
  );
}

// ---------------------------------------------------------- collections

function IconPicker({ value, onChange }: { value?: string; onChange: (icon: string | undefined) => void }) {
  return (
    <div className="flex max-h-32 flex-wrap gap-1 overflow-y-auto" role="radiogroup" aria-label="Icon">
      {Object.entries(GLYPHS).map(([name, Icon]) => (
        <button
          key={name}
          type="button"
          role="radio"
          aria-checked={value === name}
          aria-label={name.replace(/([a-z])([A-Z0-9])/g, '$1 $2')}
          className={`icon-btn ${value === name ? 'bg-deck-hover !text-deck-text ring-1 ring-deck-accent' : ''}`}
          onClick={() => onChange(value === name ? undefined : name)}
        >
          <Icon size={17} />
        </button>
      ))}
    </div>
  );
}

function CollectionDialog({ id, parentId }: { id?: string; parentId?: string }) {
  const { collections } = useLibrary();
  const current = collections.find(c => c.id === id);
  const [name, setName] = useState(current?.name ?? '');
  const [description, setDescription] = useState(current?.description ?? '');
  const [icon, setIcon] = useState(current?.icon);
  const [parent, setParent] = useState(current ? current.parentId : parentId);
  const inside = id ? [id, ...getDescendantIds(collections, id)] : [];

  const save = async () => {
    const fields = { name: name.trim(), description: description.trim() || undefined, icon, parentId: parent };
    if (current) await Collections.update(current.id, fields);
    else navigate('collection', (await Collections.create(fields)).id);
  };
  return (
    <Dialog
      title={current ? 'Edit collection' : 'New collection'}
      onClose={closeDialog}
      footer={
        <button type="submit" form="collection-form" className="btn btn-primary" disabled={!name.trim()}>
          {current ? 'Save' : 'Create'}
        </button>
      }
    >
      <form
        id="collection-form"
        className="space-y-5"
        onSubmit={e => {
          e.preventDefault();
          if (!name.trim()) return;
          attempt(save());
          closeDialog();
        }}
      >
        <Field label="Name">{fid => <input id={fid} autoFocus className="input" value={name} onChange={e => setName(e.target.value)} />}</Field>
        <div>
          <span className="label">Inside</span>
          <CollectionPicker value={parent} onChange={setParent} noneLabel="Top level" exclude={inside} allowCreate={false} />
        </div>
        <div>
          <span className="label">Icon</span>
          <IconPicker value={icon} onChange={setIcon} />
        </div>
        <Field label="Description">{fid => <input id={fid} className="input" value={description} onChange={e => setDescription(e.target.value)} />}</Field>
      </form>
    </Dialog>
  );
}

function DeleteCollection({ id }: { id: string }) {
  const { collections, items } = useLibrary();
  const [withContents, setWithContents] = useState(false);
  const c = collections.find(x => x.id === id);
  if (!c) return null;
  const nested = getDescendantIds(collections, id);
  const inside = items.filter(i => i.collectionId && [id, ...nested].includes(i.collectionId)).length;
  const parent = collections.find(x => x.id === c.parentId)?.name ?? (nested.length ? 'the top level and Unsorted' : 'Unsorted');
  return (
    <Confirm
      title={`Delete ${c.name}?`}
      action={withContents ? `Delete collection and ${plural(inside, 'item')}` : 'Delete collection'}
      onConfirm={() => {
        attempt(Collections.remove(id, { deleteContents: withContents }));
        closeDialog();
      }}
    >
      {inside > 0 || nested.length > 0 ? (
        <>
          <p>
            Its contents are kept and move up to {parent}.
          </p>
          <label className="flex cursor-pointer items-start gap-3 text-deck-text">
            <input type="checkbox" className="mt-0.5 h-4 w-4 accent-[rgb(var(--deck-danger))]" checked={withContents} onChange={e => setWithContents(e.target.checked)} />
            <span>
              Also delete everything inside: {plural(inside, 'item')}
              {nested.length > 0 && ` and ${plural(nested.length, 'subcollection')}`}
            </span>
          </label>
        </>
      ) : (
        <p>This collection is empty.</p>
      )}
    </Confirm>
  );
}

function MergeCollection({ id }: { id: string }) {
  const { collections } = useLibrary();
  const [target, setTarget] = useState<string>();
  const c = collections.find(x => x.id === id);
  if (!c) return null;
  return (
    <Dialog
      title={`Merge ${c.name} into`}
      description="Its items and subcollections move there, then this collection is removed."
      onClose={closeDialog}
      width="max-w-md"
      footer={
        <button
          type="button"
          className="btn btn-primary"
          disabled={!target}
          onClick={() => {
            attempt(Collections.merge(id, target!).then(() => navigate('collection', target)));
            closeDialog();
          }}
        >
          Merge
        </button>
      }
    >
      <CollectionSelect value={target} onChange={t => setTarget(t === id ? undefined : t)} />
    </Dialog>
  );
}

// ------------------------------------------------------------- projects

function ProjectDialog({ id }: { id?: string }) {
  const { projects, projectsById, accounts } = useLibrary();
  const current = id ? projectsById.get(id) : undefined;
  const [form, setForm] = useState({
    name: current?.name ?? '',
    description: current?.description ?? '',
    color: current?.color ?? nextColor(projects.length),
    icon: current?.icon,
    coverImage: current?.coverImage,
    customGroups: current?.customGroups ?? [],
    defaultAccountProfileId: current?.defaultAccountProfileId ?? ''
  });
  const file = useRef<HTMLInputElement>(null);
  const [error, setError] = useState('');
  const set = (changes: Partial<typeof form>) => setForm(f => ({ ...f, ...changes }));
  const duplicate = projects.some(p => p.id !== id && p.name.toLowerCase() === form.name.trim().toLowerCase());

  const save = async () => {
    const fields = {
      ...form,
      name: form.name.trim(),
      description: form.description.trim() || undefined,
      defaultAccountProfileId: form.defaultAccountProfileId || undefined
    };
    if (current) await Projects.update(current.id, fields);
    else navigate('project', (await Projects.create(fields)).id);
  };
  return (
    <Dialog
      title={current ? 'Edit project' : 'New project'}
      onClose={closeDialog}
      footer={
        <button type="submit" form="project-form" className="btn btn-primary" disabled={!form.name.trim() || duplicate}>
          {current ? 'Save' : 'Create'}
        </button>
      }
    >
      <form
        id="project-form"
        className="space-y-5"
        onSubmit={e => {
          e.preventDefault();
          if (!form.name.trim() || duplicate) return;
          attempt(save());
          closeDialog();
        }}
      >
        <div className="flex items-end gap-3">
          <ProjectToken project={{ ...form, name: form.name || 'P' }} size={36} />
          <div className="flex-1">
            <Field label="Name">{fid => <input id={fid} autoFocus className="input" value={form.name} onChange={e => set({ name: e.target.value })} />}</Field>
          </div>
        </div>
        {duplicate && <p className="text-[13px] text-deck-warn">You already have a project with this name.</p>}
        <Field label="Description">{fid => <input id={fid} className="input" value={form.description} onChange={e => set({ description: e.target.value })} />}</Field>
        <div>
          <span className="label">Color</span>
          <div className="flex flex-wrap items-center gap-2" role="radiogroup" aria-label="Color">
            {PROJECT_COLORS.map(c => (
              <button
                key={c}
                type="button"
                role="radio"
                aria-checked={form.color.toLowerCase() === c.toLowerCase()}
                aria-label={c}
                className={`h-7 w-7 rounded-md ${form.color.toLowerCase() === c.toLowerCase() ? 'ring-2 ring-deck-text ring-offset-2 ring-offset-deck-card' : ''}`}
                style={{ backgroundColor: c }}
                onClick={() => set({ color: c })}
              />
            ))}
            <input type="color" aria-label="Custom color" className="h-7 w-9 cursor-pointer rounded border border-deck-border bg-transparent" value={form.color} onChange={e => set({ color: e.target.value })} />
          </div>
        </div>
        <div>
          <span className="label">Icon</span>
          <IconPicker value={form.icon} onChange={icon => set({ icon })} />
        </div>
        <div>
          <span className="label">Cover image</span>
          {form.coverImage && <img src={form.coverImage} alt="" className="mb-2 h-28 w-full rounded-md object-cover" />}
          <div className="flex gap-2">
            <button type="button" className="btn" onClick={() => file.current?.click()}>
              {form.coverImage ? 'Replace image' : 'Choose image'}
            </button>
            {form.coverImage && (
              <button type="button" className="btn btn-quiet" onClick={() => set({ coverImage: undefined })}>
                Remove
              </button>
            )}
          </div>
          <input
            ref={file}
            type="file"
            accept="image/*"
            hidden
            onChange={async e => {
              const chosen = e.target.files?.[0];
              if (!chosen) return;
              try {
                set({ coverImage: (await compressImage(chosen, 1400)).dataUrl });
                setError('');
              } catch {
                setError('That file could not be read as an image.');
              }
            }}
          />
          {error && <p className="mt-1.5 text-[13px] text-deck-danger">{error}</p>}
        </div>
        <div>
          <span className="label">Groups</span>
          <GroupInput value={form.customGroups} onChange={customGroups => set({ customGroups })} />
        </div>
        {accounts.length > 0 && (
          <Field label="Google account for this project">
            {fid => (
              <select id={fid} className="input" value={form.defaultAccountProfileId} onChange={e => set({ defaultAccountProfileId: e.target.value })}>
                <option value="">None</option>
                {accounts.map(a => (
                  <option key={a.id} value={a.id}>
                    {a.name}
                  </option>
                ))}
              </select>
            )}
          </Field>
        )}
      </form>
    </Dialog>
  );
}

function GroupInput({ value, onChange }: { value: string[]; onChange: (groups: string[]) => void }) {
  const [text, setText] = useState('');
  const add = () => {
    const name = text.trim();
    if (name && !value.includes(name)) onChange([...value, name]);
    setText('');
  };
  return (
    <div>
      <div className="flex gap-2">
        <input
          className="input"
          placeholder="Onboarding, Paywall…"
          aria-label="New group"
          value={text}
          onChange={e => setText(e.target.value)}
          onKeyDown={e => {
            if (e.key === 'Enter' && text.trim()) {
              e.preventDefault();
              add();
            }
          }}
          onBlur={add}
        />
        <button type="button" className="btn" onClick={add}>
          Add
        </button>
      </div>
      {value.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-1.5">
          {value.map(g => (
            <button key={g} type="button" className="chip bg-deck-elevated" title={`Remove ${g}`} onClick={() => onChange(value.filter(x => x !== g))}>
              {g} <span aria-hidden>×</span>
            </button>
          ))}
        </div>
      )}
      <p className="mt-1.5 text-[13px] text-deck-text-muted">Your own headings, next to built-in ones such as Design and Analytics.</p>
    </div>
  );
}

function DeleteProject({ id }: { id: string }) {
  const { projectsById, linksByProject } = useLibrary();
  const p = projectsById.get(id);
  if (!p) return null;
  const count = linksByProject.get(id)?.length ?? 0;
  return (
    <Confirm
      title={`Delete ${p.name}?`}
      action="Delete project"
      onConfirm={() => {
        attempt(Projects.remove(id));
        closeDialog();
      }}
    >
      <p>
        {count > 0 ? `Its ${plural(count, 'item')} stay in your library, in the collections they are in now.` : 'It has no items.'} Project notes and groupings are
        removed. You can undo this right after.
      </p>
    </Confirm>
  );
}

// ---------------------------------------------------------------- misc

function ClearLibrary() {
  const [text, setText] = useState('');
  const { items } = useLibrary();
  return (
    <Dialog
      title="Clear the whole library?"
      onClose={closeDialog}
      width="max-w-md"
      footer={
        <button
          type="button"
          className="btn btn-danger"
          disabled={text.trim().toLowerCase() !== 'clear'}
          onClick={() => {
            attempt(clearLibrary().then(() => notify('Library cleared. A snapshot is under Import and export.')));
            closeDialog();
          }}
        >
          Clear library
        </button>
      }
    >
      <div className="space-y-4 text-deck-text-secondary">
        <p>
          This removes {plural(items.length, 'item')} and every collection and project. A snapshot is saved on this device first, so you can restore it. Accounts and
          settings stay.
        </p>
        <Field label='Type "clear" to confirm'>{id => <input id={id} autoFocus className="input" value={text} onChange={e => setText(e.target.value)} />}</Field>
      </div>
    </Dialog>
  );
}

function Shortcuts() {
  const rows: [string, string][] = [
    ['/  or  Ctrl K', 'Search everything'],
    ['N', 'Add a link'],
    ['E', 'Edit the focused item'],
    ['P', 'Pin'],
    ['F', 'Favorite'],
    ['M', 'Move to a collection'],
    ['T', 'Choose projects'],
    ['X', 'Select'],
    ['Ctrl click, Shift click', 'Select several'],
    ['Ctrl A', 'Select everything shown'],
    ['Delete', 'Delete'],
    ['Ctrl Z', 'Undo'],
    ['Esc', 'Clear selection or close'],
    ['?', 'This list']
  ];
  return (
    <Dialog title="Keyboard shortcuts" description="Item keys act on the selection, or on the item under the pointer or focus." onClose={closeDialog} width="max-w-md">
      <dl>
        {rows.map(([keys, what]) => (
          <div key={keys} className="flex justify-between gap-6 border-b border-deck-border py-2 last:border-0">
            <dt className="text-deck-text-secondary">{what}</dt>
            <dd className="whitespace-nowrap font-medium">{keys}</dd>
          </div>
        ))}
      </dl>
    </Dialog>
  );
}
