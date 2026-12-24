import { useLiveQuery } from 'dexie-react-hooks';
import { Download, FileUp, RotateCcw } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useLibrary } from '../../app/library';
import { closeDialog, notify } from '../../app/ui';
import { db } from '../../core/db/database';
import type { ItemType, LibraryData, LibrarySnapshot } from '../../core/types';
import { parseBackup, type ParsedBackup } from '../../services/import-export/backup';
import { exportHtml, exportJson, previewExport, type ExportScope } from '../../services/import-export/exportService';
import { buildLibraryFromHtml } from '../../services/import-export/htmlImport';
import { mergeIntoLibrary, readLibrary, replaceLibrary, restoreSnapshot, takeSnapshot } from '../../services/import-export/libraryStore';
import { NetscapeParser, type ParsedBookmarkItem } from '../../services/import-export/netscapeParser';
import { planMerge, type DuplicateMode, type MergeSummary } from '../../services/library/mergeLibrary';
import { validateLibrary } from '../../services/library/validateLibrary';
import { saveLearnedRules } from '../../services/organization/learnedRules';
import { Dialog } from '../common/Dialog';
import { Field, Segmented, useCollectionOptions } from '../common/fields';
import { TYPE_LABELS } from '../common/ItemMenu';

type Tab = 'import' | 'export' | 'snapshots';

export function TransferDialog({ initialTab, initialScope, initialFile }: { initialTab: Tab; initialScope?: ExportScope; initialFile?: File }) {
  const [tab, setTab] = useState(initialTab);
  return (
    <Dialog title="Import and export" description="Files are read and written on this device only." onClose={closeDialog} width="max-w-2xl">
      <Segmented
        label="Section"
        value={tab}
        onChange={setTab}
        options={[
          { value: 'import', label: 'Import' },
          { value: 'export', label: 'Export' },
          { value: 'snapshots', label: 'Snapshots' }
        ]}
      />
      <div className="mt-5">
        {tab === 'import' && <ImportTab initialFile={initialFile} />}
        {tab === 'export' && <ExportTab initialScope={initialScope} />}
        {tab === 'snapshots' && <SnapshotsTab />}
      </div>
    </Dialog>
  );
}

// --------------------------------------------------------------- import

type Source =
  | { kind: 'json'; name: string; backup: ParsedBackup }
  | { kind: 'html'; name: string; bookmarks: (ParsedBookmarkItem & { selectedType?: ItemType })[] };

const MODES: Record<DuplicateMode, { label: string; hint: string }> = {
  skip: { label: 'Keep mine', hint: 'Links you already have stay exactly as they are.' },
  fill: { label: 'Fill gaps', hint: 'Adds missing notes, tags and details to links you already have.' },
  overwrite: { label: 'Use the file', hint: 'The file replaces the details of links you already have.' },
  keep_both: { label: 'Keep both', hint: 'Saves a second copy of links you already have.' }
};

const message = (e: unknown, fallback: string) => (e instanceof Error ? e.message : fallback);

function ImportTab({ initialFile }: { initialFile?: File }) {
  const lib = useLibrary();
  const [source, setSource] = useState<Source>();
  const [error, setError] = useState('');
  const [mode, setMode] = useState<DuplicateMode>('fill');
  const [replace, setReplace] = useState(false);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<MergeSummary | 'replaced'>();
  const [current, setCurrent] = useState<LibraryData>();
  const input = useRef<HTMLInputElement>(null);

  const load = async (file: File) => {
    setError('');
    setResult(undefined);
    try {
      const text = await file.text();
      setCurrent(await readLibrary());
      if (text.trimStart().startsWith('{')) {
        const backup = parseBackup(text);
        setSource({ kind: 'json', name: file.name, backup });
        setReplace(backup.scope === 'all' && lib.items.length === 0);
      } else {
        const bookmarks = NetscapeParser.parse(text);
        if (bookmarks.length === 0) throw new Error('No bookmarks were found in this file.');
        setSource({ kind: 'html', name: file.name, bookmarks });
        setReplace(false);
      }
    } catch (e) {
      setSource(undefined);
      setError(message(e, 'This file could not be read.'));
    }
  };

  const started = useRef(false);
  useEffect(() => {
    if (!initialFile || started.current) return;
    started.current = true;
    void load(initialFile);
  });

  const incoming = useMemo(
    () => (source?.kind === 'json' ? source.backup.library : source ? buildLibraryFromHtml(source.bookmarks, lib.accounts) : undefined),
    [source, lib.accounts]
  );
  const plan = useMemo(() => (incoming && current && !replace ? planMerge(current, incoming, mode).summary : undefined), [incoming, current, mode, replace]);
  const problems = useMemo(() => (incoming ? validateLibrary(incoming) : []), [incoming]);

  const run = async () => {
    if (!incoming) return;
    setBusy(true);
    setError('');
    try {
      if (replace) {
        await replaceLibrary(incoming, 'Before replacing the library');
        if (source?.kind === 'json' && source.backup.learnedRules) saveLearnedRules(source.backup.learnedRules);
        setResult('replaced');
      } else setResult(await mergeIntoLibrary(incoming, mode));
      setSource(undefined);
    } catch (e) {
      setError(message(e, 'The import did not finish. Nothing was changed.'));
    }
    setBusy(false);
  };

  if (result) {
    return (
      <div role="status">
        <h3 className="text-base font-semibold">{result === 'replaced' ? 'Library restored' : 'Import finished'}</h3>
        <p className="mt-1 text-deck-text-secondary">
          {result === 'replaced'
            ? `You now have ${lib.items.length} items, ${lib.collections.length} collections and ${lib.projects.length} projects.`
            : `${result.added} added, ${result.updated} updated, ${result.unchanged} already up to date. ${result.collectionsAdded} collections, ${result.projectsAdded} projects and ${result.associationsAdded} project links added.`}
        </p>
        <p className="mt-1 text-deck-text-secondary">Your previous library is under Snapshots.</p>
        <div className="mt-4 flex gap-2">
          <button type="button" className="btn btn-primary" onClick={closeDialog}>
            Done
          </button>
          <button type="button" className="btn" onClick={() => setResult(undefined)}>
            Import another file
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div
        onDragOver={e => e.preventDefault()}
        onDrop={e => {
          e.preventDefault();
          e.stopPropagation();
          if (e.dataTransfer.files[0]) void load(e.dataTransfer.files[0]);
        }}
        className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-dashed border-deck-borderLight p-4"
      >
        <div className="min-w-0">
          <p className="truncate font-medium">{source ? source.name : 'Drop a file here'}</p>
          <p className="text-[13px] text-deck-text-muted">LinkDeck JSON from any version, or a browser bookmarks HTML file</p>
        </div>
        <button type="button" className={`btn ${source ? '' : 'btn-primary'}`} onClick={() => input.current?.click()}>
          <FileUp size={16} /> Choose file
        </button>
        <input
          ref={input}
          type="file"
          accept=".json,.html,.htm,application/json,text/html"
          hidden
          onChange={e => {
            if (e.target.files?.[0]) void load(e.target.files[0]);
            e.target.value = '';
          }}
        />
      </div>

      {incoming && (
        <>
          <Counts data={incoming} />
          {source?.kind === 'json' && source.backup.migration && (
            <p className="text-deck-text-secondary">
              This backup is from an older version and was converted. Every record is kept
              {source.backup.migration.duplicates.length > 0 && `, including ${source.backup.migration.duplicates.length} repeated addresses`}.
            </p>
          )}
          {source?.kind === 'html' && <HtmlReview source={source} onChange={bookmarks => setSource({ ...source, bookmarks })} />}
          <div>
            <span className="label">How to import</span>
            <Segmented
              label="How to import"
              value={replace ? 'replace' : 'merge'}
              options={[
                { value: 'merge', label: 'Add to my library' },
                { value: 'replace', label: 'Replace my library' }
              ]}
              onChange={v => setReplace(v === 'replace')}
            />
          </div>
          {replace ? (
            <p className="text-deck-text-secondary">
              Your current {lib.items.length} items, collections and projects are swapped for the ones in this file. A snapshot is saved first, so you can go back.
            </p>
          ) : (
            <div>
              <Field label="When a link is already saved" hint={MODES[mode].hint}>
                {id => (
                  <select id={id} className="input" value={mode} onChange={e => setMode(e.target.value as DuplicateMode)}>
                    {Object.entries(MODES).map(([v, m]) => (
                      <option key={v} value={v}>
                        {m.label}
                      </option>
                    ))}
                  </select>
                )}
              </Field>
              {plan && (
                <p className="mt-3">
                  This will add {plan.added} items, update {plan.updated} and leave {plan.unchanged} unchanged.
                </p>
              )}
            </div>
          )}
          {problems.length > 0 && (
            <p role="alert" className="text-deck-warn">
              This file has {problems.length} broken references, for example: {problems[0]}.
            </p>
          )}
          <button type="button" className="btn btn-primary" disabled={busy} onClick={() => void run()}>
            {busy ? 'Importing…' : replace ? 'Replace library' : 'Import'}
          </button>
        </>
      )}
      {error && (
        <p role="alert" className="text-deck-danger">
          {error}
        </p>
      )}
    </div>
  );
}

function Counts({ data }: { data: LibraryData }) {
  const type = (t: ItemType) => data.items.filter(i => i.type === t).length;
  const rows: [string, number][] = [
    ['Quick Links', type('quick_link')],
    ['Bookmarks', type('bookmark')],
    ['Articles', type('article')],
    ['Design references', data.items.filter(i => i.design).length],
    ['Collections', data.collections.length],
    ['Projects', data.projects.length]
  ];
  return (
    <dl className="grid grid-cols-2 gap-x-6 gap-y-1 sm:grid-cols-3">
      {rows.map(([label, n]) => (
        <div key={label} className="flex justify-between border-b border-deck-border py-1.5">
          <dt className="text-deck-text-secondary">{label}</dt>
          <dd className="font-medium tabular-nums">{n}</dd>
        </div>
      ))}
    </dl>
  );
}

/** Lets people correct the detected type before a browser file is imported. */
function HtmlReview({ source, onChange }: { source: Extract<Source, { kind: 'html' }>; onChange: (b: Extract<Source, { kind: 'html' }>['bookmarks']) => void }) {
  const [query, setQuery] = useState('');
  const [limit, setLimit] = useState(100);
  const rows = source.bookmarks
    .map((b, index) => ({ b, index }))
    .filter(({ b }) => `${b.title} ${b.url} ${b.folderPath.join(' ')}`.toLowerCase().includes(query.trim().toLowerCase()));
  return (
    <details className="rounded-md border border-deck-border">
      <summary className="cursor-pointer px-3 py-2.5 font-medium">Review types for {source.bookmarks.length} links</summary>
      <div className="border-t border-deck-border p-3">
        <input type="search" className="input" placeholder="Filter" aria-label="Filter links" value={query} onChange={e => setQuery(e.target.value)} />
        <ul className="mt-2 max-h-72 overflow-y-auto">
          {rows.slice(0, limit).map(({ b, index }) => (
            <li key={index} className="flex items-center gap-3 border-b border-deck-border/60 py-1.5">
              <span className="min-w-0 flex-1">
                <span className="block truncate">{b.title}</span>
                <span className="block truncate text-[13px] text-deck-text-muted">{b.folderPath.join(' / ') || b.domain}</span>
              </span>
              <select
                className="input w-auto"
                aria-label={`Type for ${b.title}`}
                value={b.selectedType ?? b.suggestedType}
                onChange={e => onChange(source.bookmarks.map((x, i) => (i === index ? { ...x, selectedType: e.target.value as ItemType } : x)))}
              >
                {Object.entries(TYPE_LABELS).map(([v, l]) => (
                  <option key={v} value={v}>
                    {l}
                  </option>
                ))}
              </select>
            </li>
          ))}
        </ul>
        {rows.length > limit && (
          <button type="button" className="btn mt-2" onClick={() => setLimit(n => n + 200)}>
            Show more
          </button>
        )}
      </div>
    </details>
  );
}

// --------------------------------------------------------------- export

export function downloadFile(name: string, content: string, type: string): void {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

const encodeScope = (s: ExportScope): string =>
  s.type === 'collection' ? `collection:${s.collectionId}` : s.type === 'project' ? `project:${s.projectId}` : s.type;

function ExportTab({ initialScope }: { initialScope?: ExportScope }) {
  const lib = useLibrary();
  const collections = useCollectionOptions();
  const [scope, setScope] = useState<ExportScope>(initialScope ?? { type: 'all' });
  const [format, setFormat] = useState<'json' | 'html'>('json');
  const [error, setError] = useState('');
  const preview = useMemo(
    () => previewExport(scope, { ...lib, accountProfiles: lib.accounts, previews: [], settings: lib.settings }),
    [scope, lib]
  );

  const decode = (value: string): ExportScope => {
    const [type, ...rest] = value.split(':');
    const id = rest.join(':');
    if (type === 'collection') return { type, collectionId: id };
    if (type === 'project') return { type, projectId: id };
    if (type === 'selection' && initialScope) return initialScope;
    return { type } as ExportScope;
  };

  const download = async () => {
    try {
      const data = await readLibrary();
      const slug = preview.label.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
      const name = `${slug}-${new Date().toLocaleDateString('en-CA')}`;
      if (format === 'json') downloadFile(`${name}.json`, exportJson(scope, data), 'application/json');
      else downloadFile(`${name}.html`, exportHtml(scope, data), 'text/html');
      setError('');
    } catch (e) {
      setError(message(e, 'The export did not finish.'));
    }
  };

  return (
    <div className="space-y-5">
      <Field label="What to export">
        {id => (
          <select id={id} className="input" value={encodeScope(scope)} onChange={e => setScope(decode(e.target.value))}>
            <option value="all">Entire library</option>
            {initialScope?.type === 'selection' && <option value="selection">{initialScope.itemIds.length} selected items</option>}
            <option value="articles">Articles</option>
            <option value="design">Design references</option>
            <optgroup label="Collections">
              {collections.map(c => (
                <option key={c.id} value={`collection:${c.id}`}>
                  {c.path}
                </option>
              ))}
              <option value="collection:unsorted">Unsorted</option>
            </optgroup>
            <optgroup label="Projects">
              {lib.projects.map(p => (
                <option key={p.id} value={`project:${p.id}`}>
                  {p.name}
                </option>
              ))}
            </optgroup>
          </select>
        )}
      </Field>
      <div>
        <span className="label">Format</span>
        <Segmented
          label="Format"
          value={format}
          onChange={setFormat}
          options={[
            { value: 'json', label: 'LinkDeck backup (JSON)' },
            { value: 'html', label: 'Browser bookmarks (HTML)' }
          ]}
        />
        <p className="mt-1.5 text-[13px] text-deck-text-muted">
          {format === 'json'
            ? 'Keeps everything: hierarchy, projects, notes, previews, order and settings. Use this to back up or move LinkDeck.'
            : 'Opens in any browser. Keeps the folder hierarchy; LinkDeck can also read back tags, notes and projects. Preview images are not included.'}
        </p>
      </div>
      <div>
        <p className="font-medium">
          {preview.quickLinks} Quick Links, {preview.bookmarks} bookmarks, {preview.articles} articles
        </p>
        <ul className="mt-2 max-h-44 overflow-y-auto text-[13px] text-deck-text-secondary">
          {preview.outline.map((o, i) => (
            <li key={i} className="flex justify-between border-b border-deck-border/60 py-1" style={{ paddingLeft: o.depth * 16 }}>
              <span>{o.name}</span>
              <span className="tabular-nums">{o.count}</span>
            </li>
          ))}
        </ul>
      </div>
      <button type="button" className="btn btn-primary" onClick={() => void download()}>
        <Download size={16} /> Download
      </button>
      {error && (
        <p role="alert" className="text-deck-danger">
          {error}
        </p>
      )}
    </div>
  );
}

// ------------------------------------------------------------ snapshots

function SnapshotsTab() {
  const snapshots = useLiveQuery(() => db.snapshots.orderBy('createdAt').reverse().toArray());
  const [confirming, setConfirming] = useState<string>();
  const [error, setError] = useState('');
  const act = async (work: Promise<unknown>, done: string) => {
    try {
      await work;
      notify(done);
      setConfirming(undefined);
      setError('');
    } catch (e) {
      setError(message(e, 'That did not work.'));
    }
  };
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="max-w-md text-deck-text-secondary">Copies kept in this browser. One is saved before every import, restore or clear. For safekeeping, also export a file.</p>
        <button type="button" className="btn" onClick={() => void act(takeSnapshot('Saved by you'), 'Snapshot saved')}>
          Save one now
        </button>
      </div>
      <ul>
        {snapshots?.map((s: LibrarySnapshot) => (
          <li key={s.id} className="flex flex-wrap items-center gap-3 border-t border-deck-border py-3">
            <div className="min-w-0 flex-1 basis-52">
              <p className="font-medium">{s.reason}</p>
              <p className="text-[13px] text-deck-text-muted">
                {new Date(s.createdAt).toLocaleString()} · {s.counts.items} items, {s.counts.collections} collections, {s.counts.projects} projects
              </p>
            </div>
            {confirming === s.id ? (
              <>
                <button type="button" className="btn btn-primary" onClick={() => void act(restoreSnapshot(s.id), 'Snapshot restored')}>
                  Replace library with this
                </button>
                <button type="button" className="btn btn-quiet" onClick={() => setConfirming(undefined)}>
                  Cancel
                </button>
              </>
            ) : (
              <>
                <button type="button" className="icon-btn" aria-label="Download snapshot" title="Download" onClick={() => downloadFile(`linkdeck-snapshot-${s.id}.json`, s.json, 'application/json')}>
                  <Download size={16} />
                </button>
                <button type="button" className="btn" onClick={() => setConfirming(s.id)}>
                  <RotateCcw size={15} /> Restore
                </button>
              </>
            )}
          </li>
        ))}
      </ul>
      {snapshots?.length === 0 && <p className="py-6 text-center text-deck-text-muted">No snapshots yet.</p>}
      {error && (
        <p role="alert" className="text-deck-danger">
          {error}
        </p>
      )}
    </div>
  );
}
