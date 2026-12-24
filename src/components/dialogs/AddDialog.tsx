import { useLiveQuery } from 'dexie-react-hooks';
import { BookOpen, Bookmark, Zap } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { showDetails } from '../../app/actions';
import { useLibrary } from '../../app/library';
import { attempt, closeDialog, notify, type AddDefaults } from '../../app/ui';
import { Items, Projects } from '../../core/repositories/LibraryRepository';
import type { ItemType, ProjectPurpose } from '../../core/types';
import { detectDesign, PLATFORM_LABELS } from '../../services/design/platforms';
import { getPathName } from '../../services/library/collectionTree';
import { getLearnedRules, rememberChoice } from '../../services/organization/learnedRules';
import { suggest } from '../../services/organization/smartClassifier';
import { fetchMetadata, refreshPreview, setPreviewFromUrl, type SavedPage } from '../../services/previews/previewService';
import { detectService } from '../../services/routing/serviceRegistry';
import { Dialog } from '../common/Dialog';
import { CollectionSelect, Field, ProjectPicker, Segmented, TagInput, Toggle } from '../common/fields';
import { ProjectToken } from '../common/Glyph';
import { ItemIcon } from '../items/parts';
import { looksLikeUrl } from '../pages/Home';

/** What the user changed. Anything left out follows the suggestion. */
interface Choices {
  title?: string;
  type?: ItemType;
  design?: boolean;
  /** `null` is an explicit Unsorted. */
  collectionId?: string | null;
  projects?: string[];
  tags?: string[];
  notes?: string;
  accountProfileId?: string;
}

export function AddDialog({ page, defaults = {} }: { page?: Partial<SavedPage>; defaults?: AddDefaults }) {
  const lib = useLibrary();
  const [address, setAddress] = useState(page?.url ?? '');
  const [settled, setSettled] = useState(address);
  const [fetched, setFetched] = useState<Partial<SavedPage> | undefined>(page?.title ? page : undefined);
  const [looking, setLooking] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [choices, setChoices] = useState<Choices>({
    type: defaults.type,
    design: defaults.design,
    collectionId: defaults.collectionId
  });
  const [pickingProjects, setPickingProjects] = useState(false);
  const choose = (changes: Choices) => setChoices(c => ({ ...c, ...changes }));

  const valid = looksLikeUrl(settled);
  const url = valid ? (/^https?:\/\//i.test(settled.trim()) ? settled.trim() : `https://${settled.trim()}`) : '';
  const existing = useLiveQuery(async () => (url ? await Items.findByUrl(url) : undefined), [url]);

  useEffect(() => {
    const timer = setTimeout(() => setSettled(address), 250);
    return () => clearTimeout(timer);
  }, [address]);

  // Title and preview come from the page itself when it can be read. Failing is fine.
  useEffect(() => {
    if (!url || url === page?.url) return;
    let current = true;
    setFetched(undefined);
    setLooking(true);
    fetchMetadata(url)
      .then(meta => current && setFetched({ url, ...meta }))
      .catch(() => {})
      .finally(() => current && setLooking(false));
    return () => {
      current = false;
    };
  }, [url, page?.url]);

  const suggestion = useMemo(
    () => (url ? suggest(url, choices.title ?? fetched?.title ?? '', { ...lib, learnedRules: getLearnedRules() }) : undefined),
    [url, choices.title, fetched?.title, lib]
  );

  const design = choices.design ?? !!suggestion?.design;
  const type: ItemType = design ? 'bookmark' : (choices.type ?? suggestion?.type ?? 'bookmark');
  const title = choices.title ?? fetched?.title ?? suggestion?.title ?? '';
  const collectionId = choices.collectionId === undefined ? suggestion?.collectionId : (choices.collectionId ?? undefined);
  const suggestedProjects = suggestion?.projects.map(p => p.projectId) ?? [];
  const projects = choices.projects ?? [...new Set([...(defaults.projectId ? [defaults.projectId] : []), ...suggestedProjects])];
  const tags = choices.tags ?? suggestion?.tags ?? [];
  const isGoogle = !!detectService(url)?.domains.some(d => d.includes('google'));

  const toggleProject = (id: string, on: boolean) => {
    choose({ projects: on ? [...projects, id] : projects.filter(p => p !== id) });
    setPickingProjects(false);
  };
  const purposeFor = (id: string): ProjectPurpose | undefined =>
    design ? 'design' : (suggestion?.projects.find(p => p.projectId === id)?.purpose ?? undefined);

  const save = async () => {
    if (!url || !title.trim() || saving) return;
    setSaving(true);
    setError('');
    try {
      const item = await Items.create(
        {
          url,
          title: title.trim(),
          type,
          description: fetched?.description,
          collectionId,
          tags,
          notes: choices.notes?.trim() || undefined,
          accountProfileId: choices.accountProfileId || undefined,
          ...(design ? { design: { platform: detectDesign(url)?.platform ?? 'other', creator: fetched?.creator, previewUrl: fetched?.image } } : {})
        },
        projects.map(projectId => ({ projectId, purpose: purposeFor(projectId) }))
      );
      rememberChoice(url, { type, collectionId });
      closeDialog();
      if (design) {
        // The preview arrives after saving, so a slow site never blocks you.
        if (fetched?.image) attempt(setPreviewFromUrl(item.id, fetched.image, 'ok'));
        else void refreshPreview(item.id).then(r => !r.ok && notify(`Saved without a preview. ${r.error ?? ''}`));
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'The link could not be saved.');
      setSaving(false);
    }
  };

  const projectSection = (
    <div>
      <span className="label">Projects</span>
      <div className="flex flex-wrap items-center gap-1.5">
        {projects.map(id => {
          const p = lib.projectsById.get(id);
          return (
            p && (
              <button key={id} type="button" className="chip bg-deck-elevated" title={`Remove ${p.name}`} onClick={() => toggleProject(id, false)}>
                <ProjectToken project={p} size={16} /> {p.name} <span aria-hidden>×</span>
              </button>
            )
          );
        })}
        <button type="button" className="chip border border-deck-border" onClick={() => setPickingProjects(v => !v)}>
          {pickingProjects ? 'Done' : 'Add project'}
        </button>
      </div>
      {pickingProjects && (
        <div className="mt-2">
          <ProjectPicker autoFocus value={projects} onToggle={toggleProject} />
        </div>
      )}
      {!choices.projects && suggestion?.projects[0] && !existing && <p className="mt-1.5 text-[13px] text-deck-text-muted">{suggestion.projects[0].reason}</p>}
    </div>
  );

  return (
    <Dialog
      title={design ? 'Add design reference' : 'Add link'}
      onClose={closeDialog}
      width="max-w-xl"
      footer={
        existing ? (
          <>
            <button
              type="button"
              className="btn"
              onClick={() => {
                closeDialog();
                showDetails(existing, defaults.projectId);
              }}
            >
              Show the saved item
            </button>
            {projects.length > 0 && (
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => {
                  attempt((async () => { for (const p of projects) await Projects.assign([existing.id], p, { purpose: purposeFor(p) }); })());
                  closeDialog();
                }}
              >
                Add it to {projects.length === 1 ? lib.projectsById.get(projects[0])?.name : `${projects.length} projects`}
              </button>
            )}
          </>
        ) : (
          <>
            <button type="button" className="btn btn-quiet" onClick={closeDialog}>
              Cancel
            </button>
            <button type="submit" form="add-link" className="btn btn-primary" disabled={!url || !title.trim() || saving}>
              Save
            </button>
          </>
        )
      }
    >
      <form
        id="add-link"
        className="space-y-5"
        onSubmit={e => {
          e.preventDefault();
          if (!existing) void save();
        }}
      >
        <Field label="Address">
          {id => (
            <input
              id={id}
              autoFocus={!page?.url}
              className="input"
              inputMode="url"
              autoComplete="off"
              placeholder="Paste a link"
              value={address}
              onChange={e => setAddress(e.target.value)}
            />
          )}
        </Field>

        {existing ? (
          <>
            <div className="flex items-center gap-3 rounded-md bg-deck-elevated p-3">
              <ItemIcon item={existing} />
              <div className="min-w-0">
                <p className="font-medium">You already saved this</p>
                <p className="truncate text-deck-text-secondary">
                  {existing.title}, in {getPathName(lib.collections, existing.collectionId) || 'Unsorted'}
                </p>
              </div>
            </div>
            {projectSection}
          </>
        ) : (
          url && (
            <>
              <Field label="Title" hint={looking && !title ? 'Reading the page title…' : undefined}>
                {id => <input id={id} autoFocus={!!page?.url} className="input" value={title} onChange={e => choose({ title: e.target.value })} />}
              </Field>

              <div className="space-y-2">
                <Segmented
                  label="Type"
                  value={type}
                  options={[
                    { value: 'quick_link', label: 'Quick Link', icon: <Zap size={14} /> },
                    { value: 'bookmark', label: 'Bookmark', icon: <Bookmark size={14} /> },
                    { value: 'article', label: 'Article', icon: <BookOpen size={14} /> }
                  ]}
                  onChange={value => choose({ type: value, design: value === 'bookmark' ? choices.design : false })}
                />
                {type === 'bookmark' && (
                  <Toggle
                    label="Design reference"
                    hint={suggestion?.design ? `Recognized from ${PLATFORM_LABELS[suggestion.design.platform]}` : 'Shows it in the visual gallery'}
                    checked={design}
                    onChange={on => choose({ design: on, type: 'bookmark' })}
                  />
                )}
              </div>

              <div>
                <span className="label">Collection</span>
                <CollectionSelect value={collectionId} onChange={id => choose({ collectionId: id ?? null })} />
                <p className="mt-1.5 text-[13px] text-deck-text-muted">
                  {choices.collectionId !== undefined
                    ? 'LinkDeck will suggest this for similar links.'
                    : (suggestion?.collectionReason ?? 'No clear match, so it goes to Unsorted unless you choose.')}
                </p>
              </div>

              {projectSection}
              <Field label="Tags">{id => <TagInput id={id} value={tags} onChange={t => choose({ tags: t })} />}</Field>
              <Field label="Notes">{id => <textarea id={id} className="input" value={choices.notes ?? ''} onChange={e => choose({ notes: e.target.value })} />}</Field>
              {isGoogle && lib.accounts.length > 0 && (
                <Field label="Open with account">
                  {id => (
                    <select id={id} className="input" value={choices.accountProfileId ?? ''} onChange={e => choose({ accountProfileId: e.target.value })}>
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
              )}
            </>
          )
        )}
        {error && (
          <p role="alert" className="text-deck-danger">
            {error}
          </p>
        )}
      </form>
    </Dialog>
  );
}
