import { useEffect, useRef, type ReactNode } from 'react';
import { useLibrary } from '../../app/library';
import { attempt, notify, openDialog } from '../../app/ui';
import { seedInitialDataIfNeeded } from '../../core/db/database';
import { AccountRepository } from '../../core/repositories/AccountRepository';
import { Items } from '../../core/repositories/LibraryRepository';
import { SettingsRepository } from '../../core/repositories/SettingsRepository';
import type { AppSettings } from '../../core/types';
import { bookmarkletCode } from '../../services/previews/previewService';
import { AccountBadge } from '../common/AccountBadge';
import { Field, Segmented, Toggle } from '../common/fields';
import { Page } from './Page';

export function SettingsPage() {
  const { settings, accounts, items } = useLibrary();
  const save = (changes: Partial<AppSettings>) => attempt(SettingsRepository.update(changes));
  const hidden = items.filter(i => i.isHidden);

  return (
    <Page title="Settings">
      <div className="max-w-3xl">
        <Group title="Appearance">
          <Segmented
            label="Theme"
            value={settings?.theme ?? 'dark'}
            options={[
              { value: 'light', label: 'Light' },
              { value: 'dark', label: 'Dark' },
              { value: 'system', label: 'Match device' }
            ]}
            onChange={theme => save({ theme })}
          />
          <Field label="Quick Links on Home" hint="Pinned links are always shown.">
            {id => (
              <select id={id} className="input sm:w-60" value={settings?.quickAccessLimit ?? 20} onChange={e => save({ quickAccessLimit: Number(e.target.value) })}>
                {[...new Set([10, 20, 30, 40, 1000, settings?.quickAccessLimit ?? 20])].sort((a, b) => a - b).map(n => (
                  <option key={n} value={n}>
                    {n === 1000 ? 'All' : n}
                  </option>
                ))}
              </select>
            )}
          </Field>
          {hidden.length > 0 && (
            <button type="button" className="btn" onClick={() => attempt(Items.patch(hidden.map(i => i.id), { isHidden: false }, 'Showed'))}>
              Show {hidden.length} hidden Quick Links
            </button>
          )}
        </Group>

        <Group title="Privacy">
          <Field
            label="Icons for sites LinkDeck does not know"
            hint={
              settings?.siteIcons === 'google'
                ? 'Sharper icons, but Google receives the domain of each site you saved.'
                : settings?.siteIcons === 'off'
                  ? 'Shows a colored letter instead. Nothing is requested.'
                  : 'Each site is asked for its own icon. No other service is involved.'
            }
          >
            {id => (
              <select id={id} className="input sm:w-60" value={settings?.siteIcons ?? 'site'} onChange={e => save({ siteIcons: e.target.value as AppSettings['siteIcons'] })}>
                <option value="site">From each site</option>
                <option value="google">From Google</option>
                <option value="off">Letters only</option>
              </select>
            )}
          </Field>
        </Group>

        <Group title="Search and keyboard">
          <Toggle label="Search inside notes" checked={settings?.searchIncludeNotes ?? true} onChange={searchIncludeNotes => save({ searchIncludeNotes })} />
          <Toggle label="Keyboard shortcuts" checked={settings?.keyboardShortcutsEnabled ?? true} onChange={keyboardShortcutsEnabled => save({ keyboardShortcutsEnabled })} />
          <button type="button" className="btn" onClick={() => openDialog({ kind: 'shortcuts' })}>
            Show shortcuts
          </button>
        </Group>

        <Group title="Save from any page" lead="Drag this button to your bookmarks bar. On any page, click it to save the page with its title and preview image, including Dribbble and Behance.">
          <Bookmarklet />
        </Group>

        <Group title="Google accounts" lead="Google links open signed in to the account you choose for them, or to the default.">
          <div>
            {accounts.map(a => (
              <label key={a.id} className="flex cursor-pointer items-center gap-3 border-b border-deck-border py-2.5">
                <input type="radio" name="default-account" className="h-4 w-4 accent-[rgb(var(--deck-accent))]" checked={!!a.isDefault} onChange={() => attempt(AccountRepository.setDefault(a.id))} />
                <AccountBadge account={a} size="md" />
                <span className="min-w-0 flex-1 truncate font-medium">{a.name}</span>
                {a.isDefault && <span className="text-[13px] text-deck-text-muted">Default</span>}
              </label>
            ))}
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="button" className="btn" onClick={() => openDialog({ kind: 'accounts' })}>
              Manage accounts
            </button>
            <button type="button" className="btn" onClick={() => openDialog({ kind: 'routing-lab' })}>
              Test account routing
            </button>
          </div>
        </Group>

        <Group title="Your data" lead="Everything is stored in this browser. Clearing site data deletes it, so export a backup now and then.">
          <div className="flex flex-wrap gap-2">
            <button type="button" className="btn btn-primary" onClick={() => openDialog({ kind: 'transfer', tab: 'export' })}>
              Export
            </button>
            <button type="button" className="btn" onClick={() => openDialog({ kind: 'transfer', tab: 'import' })}>
              Import
            </button>
            <button type="button" className="btn" onClick={() => openDialog({ kind: 'transfer', tab: 'snapshots' })}>
              Snapshots
            </button>
            <button type="button" className="btn" onClick={() => attempt(seedInitialDataIfNeeded(true).then(() => notify('Starter pack added')))}>
              Add starter pack
            </button>
            <button type="button" className="btn !text-deck-danger" onClick={() => openDialog({ kind: 'clear-library' })}>
              Clear library
            </button>
          </div>
        </Group>
      </div>
    </Page>
  );
}

function Group({ title, lead, children }: { title: string; lead?: string; children: ReactNode }) {
  return (
    <section className="grid gap-x-8 gap-y-3 border-t border-deck-border py-6 sm:grid-cols-[13rem_minmax(0,1fr)]">
      <h2 className="font-semibold">{title}</h2>
      <div className="space-y-4">
        {lead && <p className="text-deck-text-secondary">{lead}</p>}
        {children}
      </div>
    </section>
  );
}

function Bookmarklet() {
  const ref = useRef<HTMLAnchorElement>(null);
  const code = bookmarkletCode(window.location.origin);
  // React refuses javascript: addresses, so this one is set directly.
  useEffect(() => ref.current?.setAttribute('href', code), [code]);
  return (
    <div className="flex flex-wrap gap-2">
      <a
        ref={ref}
        className="btn cursor-grab"
        onClick={e => {
          e.preventDefault();
          notify('Drag this button to your bookmarks bar.');
        }}
      >
        Save to LinkDeck
      </a>
      <button type="button" className="btn btn-quiet" onClick={() => attempt(navigator.clipboard.writeText(code).then(() => notify('Bookmarklet copied')))}>
        Copy instead
      </button>
    </div>
  );
}
