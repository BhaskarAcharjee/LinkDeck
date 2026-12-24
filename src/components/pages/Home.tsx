import { ArrowRight, Import, Plus, Search, Sparkles } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { useLibrary } from '../../app/library';
import { href, type Route } from '../../app/router';
import { attempt, openDialog } from '../../app/ui';
import { seedInitialDataIfNeeded } from '../../core/db/database';
import type { LibraryItem } from '../../core/types';
import { GoogleAccountRouter } from '../../services/routing/GoogleAccountRouter';
import { rankQuickLinks } from '../../services/search/searchEngine';
import { ProjectToken } from '../common/Glyph';
import { ItemList } from '../items/ItemBrowser';
import { DesignCard, ItemIcon, OpenLink, timeAgo } from '../items/parts';
import { plural } from './Page';

/** Text with a dot and no spaces is treated as an address. */
export const looksLikeUrl = (text: string) => /^\S+\.\S{2,}$/.test(text.trim()) && GoogleAccountRouter.isValidUrl(text.trim());

export function HomePage() {
  const lib = useLibrary();
  const [text, setText] = useState('');
  if (lib.items.length === 0) return <Welcome />;

  const quick = rankQuickLinks(lib.items);
  const pinned = quick.filter(i => i.isPinned).length;
  const launcher = quick.slice(0, Math.max(pinned, lib.settings?.quickAccessLimit ?? 20));
  const active = lib.items.filter(i => !i.isArchived);
  const articles = active
    .filter(i => i.type === 'article' && ['unread', 'reading'].includes(i.readingStatus ?? 'unread'))
    .sort((a, b) => Number(b.readingStatus === 'reading') - Number(a.readingStatus === 'reading') || b.createdAt - a.createdAt)
    .slice(0, 5);
  const used = active.filter(i => i.lastOpenedAt).sort((a, b) => b.lastOpenedAt! - a.lastOpenedAt!).slice(0, 6);
  const saved = active.filter(i => i.type === 'bookmark' && !i.design).sort((a, b) => b.createdAt - a.createdAt).slice(0, 6);
  const designs = active
    .filter(i => i.design)
    .sort((a, b) => (b.design!.lastViewedAt ?? 0) - (a.design!.lastViewedAt ?? 0) || b.createdAt - a.createdAt)
    .slice(0, 5);

  return (
    <div className="mx-auto w-full max-w-[1240px] px-4 pb-32 pt-6 sm:px-8 sm:pt-10">
      <h1 className="sr-only">Home</h1>
      <form
        className="relative mb-9"
        onSubmit={e => {
          e.preventDefault();
          openDialog(looksLikeUrl(text) ? { kind: 'add', page: { url: text.trim() } } : { kind: 'palette', query: text });
          setText('');
        }}
      >
        <Search size={20} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-deck-text-muted" />
        <input
          className="input !h-[52px] !rounded-lg !pl-12 !pr-28 !text-base"
          value={text}
          placeholder="Search, or paste a link to save it"
          aria-label="Search, or paste a link to save it"
          onChange={e => setText(e.target.value)}
          onPaste={e => {
            const pasted = e.clipboardData.getData('text').trim();
            if (!looksLikeUrl(pasted)) return;
            e.preventDefault();
            openDialog({ kind: 'add', page: { url: pasted } });
          }}
        />
        <button type="submit" className="btn absolute right-2 top-1/2 -translate-y-1/2">
          {looksLikeUrl(text) ? 'Save link' : 'Search'}
        </button>
      </form>

      {launcher.length > 0 && (
        <Section title="Quick Links" page="library" more="All items">
          <ItemList items={launcher} shape="quick_link" />
        </Section>
      )}

      {lib.projects.length > 0 && (
        <Section title="Projects" page="projects" more="All projects">
          <div className="grid gap-x-3 gap-y-1 [grid-template-columns:repeat(auto-fill,minmax(min(13rem,46%),1fr))]">
            {lib.projects.slice(0, 12).map(p => (
              <a key={p.id} href={href('project', p.id)} className="-ml-2 flex items-center gap-3 rounded-lg p-2 hover:bg-deck-elevated">
                <ProjectToken project={p} size={34} />
                <span className="min-w-0">
                  <span className="block truncate font-medium">{p.name}</span>
                  <span className="block text-[13px] text-deck-text-muted">{plural(lib.linksByProject.get(p.id)?.length ?? 0, 'item')}</span>
                </span>
              </a>
            ))}
          </div>
        </Section>
      )}

      {designs.length > 0 && (
        <Section title="Design references" page="design" more="Open gallery">
          <div className="scroll-x -mx-4 grid auto-cols-[minmax(13.5rem,1fr)] grid-flow-col gap-4 px-4 pb-1 pt-0.5 sm:-mx-1 sm:px-1">
            {designs.map(i => (
              <DesignCard key={i.id} item={i} />
            ))}
          </div>
        </Section>
      )}

      <div className="grid gap-x-12 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
        {articles.length > 0 && (
          <Section title="Continue reading" page="articles" more="All articles">
            <ItemList items={articles} shape="article" />
          </Section>
        )}
        <div className="min-w-0">
          {used.length > 0 && (
            <Section title="Recently used">
              <Compact items={used} time={i => i.lastOpenedAt!} />
            </Section>
          )}
          {saved.length > 0 && (
            <Section title="Recently saved bookmarks" page="library" more="All items">
              <Compact items={saved} time={i => i.createdAt} />
            </Section>
          )}
        </div>
      </div>
    </div>
  );
}

function Compact({ items, time }: { items: LibraryItem[]; time: (i: LibraryItem) => number }) {
  return (
    <ul>
      {items.map(i => (
        <li key={i.id}>
          <OpenLink item={i} className="-mx-2 flex items-center gap-3 rounded-md px-2 py-2 hover:bg-deck-elevated">
            <ItemIcon item={i} size="sm" />
            <span className="min-w-0 flex-1 truncate">{i.title}</span>
            <span className="shrink-0 text-[13px] text-deck-text-muted">{timeAgo(time(i))}</span>
          </OpenLink>
        </li>
      ))}
    </ul>
  );
}

function Section({ title, page, more, children }: { title: string; page?: Route['page']; more?: string; children: ReactNode }) {
  return (
    <section className="mb-9 min-w-0">
      <div className="mb-2.5 flex items-baseline justify-between gap-4">
        <h2 className="text-base font-semibold">{title}</h2>
        {page && (
          <a href={href(page)} className="flex items-center gap-1 text-[13px] text-deck-text-muted hover:text-deck-text">
            {more} <ArrowRight size={13} />
          </a>
        )}
      </div>
      {children}
    </section>
  );
}

function Welcome() {
  const choice = (icon: ReactNode, title: string, text: string, onClick: () => void) => (
    <button type="button" onClick={onClick} className="flex w-full items-center gap-4 border-b border-deck-border py-4 text-left hover:bg-deck-elevated sm:px-3">
      <span className="text-deck-accent">{icon}</span>
      <span>
        <span className="block font-medium">{title}</span>
        <span className="block text-deck-text-secondary">{text}</span>
      </span>
    </button>
  );
  return (
    <div className="mx-auto max-w-xl px-4 py-16 sm:py-24">
      <h1 className="text-3xl font-semibold tracking-[-0.02em]">Your links, in one place on this device</h1>
      <p className="mt-3 text-base text-deck-text-secondary">
        Collections say where a link lives. Projects say what it is for. A link has one collection and can belong to any number of projects.
      </p>
      <div className="mt-8 border-t border-deck-border">
        {choice(<Import size={20} />, 'Import a library', 'A LinkDeck backup, or a bookmarks file from your browser.', () => openDialog({ kind: 'transfer', tab: 'import' }))}
        {choice(<Plus size={20} />, 'Add your first link', 'Paste an address and LinkDeck suggests where it belongs.', () => openDialog({ kind: 'add' }))}
        {choice(<Sparkles size={20} />, 'Load the developer starter pack', 'Common consoles, AI tools and a sample project.', () => attempt(seedInitialDataIfNeeded(true)))}
      </div>
    </div>
  );
}
