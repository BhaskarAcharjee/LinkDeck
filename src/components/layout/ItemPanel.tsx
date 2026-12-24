import { ExternalLink, Heart, ImagePlus, Link2, Pin, RefreshCw, Trash2, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { openItem, setDesignReference, toggleFlag } from '../../app/actions';
import { useLibrary } from '../../app/library';
import { attempt, notify, openDialog, setUi, useUi } from '../../app/ui';
import { LAUNCHPAD_CATEGORIES, normalizeDisplayCategory } from '../../core/categories';
import { Items, Projects } from '../../core/repositories/LibraryRepository';
import type { ItemType, LibraryItem, ProjectItem, ProjectPurpose, QuickSiteCategory, ReadingStatus } from '../../core/types';
import { PLATFORM_LABELS } from '../../services/design/platforms';
import { groupLabel, PURPOSE_LABELS, PURPOSES } from '../../services/library/projectPurpose';
import { refreshPreview, setPreviewFromFile, setPreviewFromUrl } from '../../services/previews/previewService';
import { ProjectToken } from '../common/Glyph';
import { AutosaveText, CollectionSelect, Field, ProjectPicker, Segmented, TagInput, Toggle } from '../common/fields';
import { STATUS_LABELS, TYPE_LABELS } from '../common/ItemMenu';
import { DesignPreview, ItemIcon } from '../items/parts';

const close = () => {
  // Fields save on blur, so finish the current edit first.
  if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
  setUi({ panel: undefined });
};

/** Side sheet for viewing and editing one item. The page behind stays usable. */
export function ItemPanel() {
  const panel = useUi(s => s.panel);
  const item = useLibrary().itemsById.get(panel?.id ?? '');
  if (!panel || !item) return null;
  return <Panel key={item.id} item={item} projectId={panel.projectId} />;
}

function Panel({ item, projectId }: { item: LibraryItem; projectId?: string }) {
  const lib = useLibrary();
  const ref = useRef<HTMLElement>(null);
  const [adding, setAdding] = useState(false);
  const save = (changes: Partial<LibraryItem>) => attempt(Items.update(item.id, changes));
  const links = lib.linksByItem.get(item.id) ?? [];

  useEffect(() => {
    const previous = document.activeElement;
    ref.current?.focus();
    return () => {
      if (previous instanceof HTMLElement && previous.isConnected) previous.focus();
    };
  }, []);

  return (
    <aside
      ref={ref}
      tabIndex={-1}
      aria-label={`Details for ${item.title}`}
      className="anim-slide fixed inset-0 z-40 flex flex-col border-l border-deck-border bg-deck-card shadow-2xl focus:outline-none sm:left-auto sm:w-[27rem]"
      onKeyDown={e => {
        if (e.key === 'Escape') {
          e.stopPropagation();
          close();
        }
      }}
    >
      <header className="flex items-center gap-1 border-b border-deck-border py-2 pl-4 pr-2">
        <ItemIcon item={item} size="sm" />
        <span className="ml-1.5 flex-1 text-[13px] text-deck-text-muted">{item.design ? 'Design reference' : TYPE_LABELS[item.type]}</span>
        <button type="button" className={`icon-btn ${item.isPinned ? '!text-deck-accent' : ''}`} aria-label="Pin" aria-pressed={item.isPinned} title="Pin" onClick={() => toggleFlag([item], 'isPinned')}>
          <Pin size={17} className={item.isPinned ? 'fill-current' : ''} />
        </button>
        <button type="button" className={`icon-btn ${item.isFavorite ? '!text-deck-danger' : ''}`} aria-label="Favorite" aria-pressed={item.isFavorite} title="Favorite" onClick={() => toggleFlag([item], 'isFavorite')}>
          <Heart size={17} className={item.isFavorite ? 'fill-current' : ''} />
        </button>
        <button type="button" className="icon-btn" aria-label="Delete" title="Delete" onClick={() => openDialog({ kind: 'delete-items', ids: [item.id] })}>
          <Trash2 size={17} />
        </button>
        <button type="button" className="icon-btn" aria-label="Close details" onClick={close}>
          <X size={18} />
        </button>
      </header>

      <div className="min-h-0 flex-1 space-y-5 overflow-y-auto overscroll-contain px-4 py-4">
        {item.design && <PreviewEditor item={item} />}

        <div className="space-y-2">
          <AutosaveText
            aria-label="Title"
            multiline
            required
            className="!min-h-0 resize-none border-transparent !bg-transparent !px-2 -mx-2 !w-[calc(100%+1rem)] text-lg font-semibold !leading-snug [field-sizing:content] hover:border-deck-border"
            value={item.title}
            onSave={title => save({ title })}
          />
          <button type="button" className="btn btn-primary w-full" onClick={() => openItem(item, lib.accounts)}>
            <ExternalLink size={16} /> Open {item.design && item.design.platform !== 'other' ? `on ${PLATFORM_LABELS[item.design.platform]}` : item.domain}
          </button>
        </div>

        {item.design && <DesignFields item={item} />}
        <Field label="Address">
          {id => <AutosaveText id={id} required className="font-mono !text-[13px]" value={item.url} onSave={url => save({ url })} />}
        </Field>
        <Field label="Collection">
          {id => <CollectionSelect id={id} value={item.collectionId} onChange={c => attempt(Items.move([item.id], c))} />}
        </Field>

        <section>
          <h3 className="label">Projects</h3>
          {links.map(l => (
            <LinkEditor key={l.id} link={l} open={l.projectId === projectId} />
          ))}
          {adding ? (
            <ProjectPicker
              autoFocus
              value={links.map(l => l.projectId)}
              onToggle={(id, on) => {
                attempt(on ? Projects.assign([item.id], id) : Projects.unassign([item.id], id));
                setAdding(false);
              }}
            />
          ) : (
            <button type="button" className="btn" onClick={() => setAdding(true)}>
              Add to a project
            </button>
          )}
        </section>

        <Field label="Tags">{id => <TagInput id={id} value={item.tags} onChange={tags => save({ tags })} />}</Field>
        <Field label="Notes">
          {id => <AutosaveText id={id} multiline placeholder="Saved when you click away" value={item.notes ?? ''} onSave={notes => save({ notes: notes || undefined })} />}
        </Field>
        <Field label="Description">
          {id => <AutosaveText id={id} multiline value={item.description ?? ''} onSave={d => save({ description: d || undefined })} />}
        </Field>

        <div>
          <span className="label">Type</span>
          <Segmented
            label="Type"
            value={item.type}
            options={(Object.keys(TYPE_LABELS) as ItemType[]).map(value => ({ value, label: TYPE_LABELS[value] }))}
            onChange={type => attempt(Items.convert([item.id], type))}
          />
          {item.type === 'bookmark' && (
            <div className="mt-2">
              <Toggle label="Design reference" hint="Shows it in the visual gallery" checked={!!item.design} onChange={on => setDesignReference([item], on)} />
            </div>
          )}
        </div>

        {item.type === 'article' && (
          <Field label="Reading status">
            {id => (
              <select id={id} className="input" value={item.readingStatus ?? 'unread'} onChange={e => attempt(Items.setReadingStatus([item.id], e.target.value as ReadingStatus))}>
                {Object.entries(STATUS_LABELS).map(([v, l]) => (
                  <option key={v} value={v}>
                    {l}
                  </option>
                ))}
              </select>
            )}
          </Field>
        )}
        {item.type === 'quick_link' && (
          <>
            <Field label="Short name" hint="Shown under the icon">
              {id => <AutosaveText id={id} value={item.shortLabel ?? ''} onSave={v => save({ shortLabel: v || undefined })} />}
            </Field>
            <Field label="Launcher group" hint="Used by searches such as @ai and @social">
              {id => (
                <select
                  id={id}
                  className="input"
                  value={normalizeDisplayCategory(item.launcherCategory ?? 'utilities')}
                  onChange={e => save({ launcherCategory: e.target.value as QuickSiteCategory })}
                >
                  {LAUNCHPAD_CATEGORIES.map(c => (
                    <option key={c.id} value={c.id}>
                      {c.label}
                    </option>
                  ))}
                </select>
              )}
            </Field>
            <Toggle label="Show on Home" checked={!item.isHidden} onChange={() => toggleFlag([item], 'isHidden')} />
          </>
        )}

        <Field label="Open with account" hint="Google services open signed in to this account">
          {id => (
            <select id={id} className="input" value={item.accountProfileId ?? ''} onChange={e => save({ accountProfileId: e.target.value || undefined })}>
              <option value="">Your default account</option>
              <option value="ask">Ask every time</option>
              <option value="default">Browser default</option>
              {lib.accounts.map(a => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
            </select>
          )}
        </Field>

        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 border-t border-deck-border pt-4 text-[13px] text-deck-text-muted">
          <dt>Saved</dt>
          <dd>{new Date(item.createdAt).toLocaleString()}</dd>
          {item.lastOpenedAt && (
            <>
              <dt>Last opened</dt>
              <dd>{new Date(item.lastOpenedAt).toLocaleString()}</dd>
            </>
          )}
          <dt>Opened</dt>
          <dd>
            {item.openCount} {item.openCount === 1 ? 'time' : 'times'}
          </dd>
        </dl>
      </div>
    </aside>
  );
}

/** What the item means inside one project: its group, notes and pin. */
function LinkEditor({ link, open }: { link: ProjectItem; open: boolean }) {
  const { projectsById, linksByProject } = useLibrary();
  const project = projectsById.get(link.projectId);
  if (!project) return null;
  const custom = [...new Set([...(project.customGroups ?? []), ...(linksByProject.get(project.id) ?? []).flatMap(l => l.customGroup ?? [])])];
  const save = (changes: Partial<ProjectItem>) => attempt(Projects.updateLink(link.id, changes));
  return (
    <div className="mb-1.5 flex items-start gap-1">
      <details open={open} className="min-w-0 flex-1 rounded-md border border-deck-border">
        <summary className="flex cursor-pointer items-center gap-2 px-2.5 py-2">
          <ProjectToken project={project} size={18} />
          <span className="flex-1 truncate font-medium">{project.name}</span>
          <span className="text-[13px] text-deck-text-muted">{groupLabel(link)}</span>
        </summary>
        <div className="space-y-3 border-t border-deck-border p-2.5">
          <Field label="Group">
            {id => (
              <select
                id={id}
                className="input"
                value={link.customGroup ? `g:${link.customGroup}` : link.purpose}
                onChange={e => {
                  const v = e.target.value;
                  save(v.startsWith('g:') ? { customGroup: v.slice(2) } : { purpose: v as ProjectPurpose, customGroup: undefined });
                }}
              >
                {custom.map(g => (
                  <option key={g} value={`g:${g}`}>
                    {g}
                  </option>
                ))}
                {PURPOSES.map(p => (
                  <option key={p} value={p}>
                    {PURPOSE_LABELS[p]}
                  </option>
                ))}
              </select>
            )}
          </Field>
          <Field label={`Notes for ${project.name} only`}>
            {id => <AutosaveText id={id} multiline value={link.notes ?? ''} onSave={notes => save({ notes: notes || undefined })} />}
          </Field>
          <Toggle label="Keep at the top of this project" checked={!!link.isPinned} onChange={isPinned => save({ isPinned })} />
        </div>
      </details>
      <button type="button" className="icon-btn mt-1" aria-label={`Remove from ${project.name}`} title={`Remove from ${project.name}`} onClick={() => attempt(Projects.unassign([link.itemId], project.id))}>
        <X size={15} />
      </button>
    </div>
  );
}

function PreviewEditor({ item }: { item: LibraryItem }) {
  const [busy, setBusy] = useState(false);
  const [url, setUrl] = useState<string>();
  const file = useRef<HTMLInputElement>(null);
  const design = item.design!;

  const run = async (work: () => Promise<unknown>) => {
    setBusy(true);
    try {
      await work();
    } catch (e) {
      notify(e instanceof Error ? e.message : 'That image could not be used.', 'error');
    }
    setBusy(false);
  };
  const takeFile = (blob: Blob | undefined) => {
    if (blob) void run(() => setPreviewFromFile(item.id, blob));
  };

  return (
    <section
      onPaste={e => takeFile([...e.clipboardData.files].find(f => f.type.startsWith('image/')))}
      onDragOver={e => {
        if (e.dataTransfer.types.includes('Files')) e.preventDefault();
      }}
      onDrop={e => {
        if (!e.dataTransfer.files.length) return;
        e.preventDefault();
        e.stopPropagation();
        takeFile(e.dataTransfer.files[0]);
      }}
    >
      <DesignPreview item={item} natural className="rounded-lg ring-1 ring-deck-border" />
      <div className="mt-2 flex flex-wrap items-center gap-1">
        <button type="button" className="chip bg-deck-elevated" disabled={busy} onClick={() => file.current?.click()}>
          <ImagePlus size={14} /> Replace image
        </button>
        <button type="button" className="chip" disabled={busy} onClick={() => setUrl(url === undefined ? '' : undefined)}>
          <Link2 size={14} /> Image address
        </button>
        <button
          type="button"
          className="chip"
          disabled={busy}
          onClick={() =>
            void run(async () => {
              const result = await refreshPreview(item.id);
              if (!result.ok) throw new Error(result.error);
            })
          }
        >
          <RefreshCw size={14} className={busy ? 'animate-spin' : ''} /> Fetch again
        </button>
        <input
          ref={file}
          type="file"
          accept="image/*"
          hidden
          onChange={e => {
            takeFile(e.target.files?.[0]);
            e.target.value = '';
          }}
        />
      </div>
      {url !== undefined && (
        <form
          className="mt-2 flex gap-2"
          onSubmit={e => {
            e.preventDefault();
            void run(async () => {
              const cached = await setPreviewFromUrl(item.id, url.trim());
              setUrl(undefined);
              if (!cached) notify('Image linked. The site does not allow keeping a local copy.');
            });
          }}
        >
          <input autoFocus type="url" required className="input" placeholder="https://…" aria-label="Image address" value={url} onChange={e => setUrl(e.target.value)} />
          <button type="submit" className="btn" disabled={busy}>
            Use
          </button>
        </form>
      )}
      {design.previewStatus === 'failed' && (
        <p className="mt-2 text-[13px] text-deck-warn">{design.previewError ?? 'No preview could be read.'} You can paste or drop an image here.</p>
      )}
    </section>
  );
}

function DesignFields({ item }: { item: LibraryItem }) {
  const design = item.design!;
  return (
      <div className="grid grid-cols-2 gap-3">
        <Field label="Creator">
          {id => (
            <AutosaveText id={id} value={design.creator ?? ''} onSave={creator => attempt(Items.update(item.id, { design: { ...design, creator: creator || undefined } }))} />
          )}
        </Field>
        <Field label="Platform">
          {id => (
            <select id={id} className="input" value={design.platform} onChange={e => attempt(Items.update(item.id, { design: { ...design, platform: e.target.value as typeof design.platform } }))}>
              {Object.entries(PLATFORM_LABELS).map(([v, l]) => (
                <option key={v} value={v}>
                  {l}
                </option>
              ))}
            </select>
          )}
        </Field>
      </div>
  );
}
