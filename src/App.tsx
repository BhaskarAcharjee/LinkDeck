import { BookOpen, FolderTree, Home, Menu as MenuIcon, Palette, Plus, Search } from 'lucide-react';
import { useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { showDetails, toggleFlag } from './app/actions';
import { LibraryProvider, useLibrary } from './app/library';
import { href, useRoute, type Route } from './app/router';
import {
  attempt, clearSelection, COLLECTION_MIME, getUi, ITEMS_MIME, notify, openDialog, selectAllVisible, setUi, toggleSelected, useUi
} from './app/ui';
import { IconSourceContext } from './components/common/BrandIcon';
import { ContextMenu } from './components/common/ItemMenu';
import { DialogHost } from './components/dialogs/Dialogs';
import { BulkBar } from './components/items/BulkBar';
import { ItemPanel } from './components/layout/ItemPanel';
import { Sidebar } from './components/layout/Sidebar';
import { HomePage, looksLikeUrl } from './components/pages/Home';
import {
  ArticlesPage, CollectionPage, CollectionsPage, DesignPage, LibraryPage, ProjectPage, ProjectsPage
} from './components/pages/pages';
import { SettingsPage } from './components/pages/SettingsPage';
import { seedInitialDataIfNeeded } from './core/db/database';
import type { LibraryItem, UndoAction } from './core/types';
import { readSavedPage } from './services/previews/previewService';
import { UndoManager } from './services/undo/undoManager';

export default function App() {
  const [failure, setFailure] = useState('');
  useEffect(() => {
    seedInitialDataIfNeeded().catch((e: unknown) => setFailure(e instanceof Error ? e.message : String(e)));
  }, []);

  if (failure) {
    return (
      <main className="mx-auto max-w-lg px-6 py-24">
        <h1 className="text-xl font-semibold">LinkDeck could not open its library</h1>
        <p className="mt-2 text-deck-text-secondary">
          Your data has not been changed. Close other LinkDeck tabs, then reload. If you are in a private window, use a normal one.
        </p>
        <p className="mt-4 font-mono text-[13px] text-deck-text-muted">{failure}</p>
        <button type="button" className="btn btn-primary mt-6" onClick={() => window.location.reload()}>
          Reload
        </button>
      </main>
    );
  }
  return (
    <LibraryProvider fallback={<div className="min-h-dvh" aria-busy="true" aria-label="Loading" />}>
      <Shell />
    </LibraryProvider>
  );
}

const darkQuery = window.matchMedia('(prefers-color-scheme: dark)');
const watchDark = (l: () => void) => {
  darkQuery.addEventListener('change', l);
  return () => darkQuery.removeEventListener('change', l);
};

function Shell() {
  const { settings } = useLibrary();
  const route = useRoute();
  const drawer = useUi(s => s.drawer);
  const systemDark = useSyncExternalStore(watchDark, () => darkQuery.matches);
  const theme = settings?.theme ?? 'dark';
  const dark = theme === 'system' ? systemDark : theme === 'dark';

  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark);
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? '#121416' : '#f9fafa');
  }, [dark]);

  const key = 'id' in route ? `${route.page}/${route.id}` : route.page;
  useEffect(() => {
    clearSelection();
    window.scrollTo(0, 0);
  }, [key]);

  useCapture();
  useShortcuts(settings?.keyboardShortcutsEnabled ?? true);

  return (
    <IconSourceContext value={settings?.siteIcons ?? 'site'}>
      <a href="#content" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:rounded focus:bg-deck-card focus:p-3" onClick={e => { e.preventDefault(); document.getElementById('content')?.focus(); }}>
        Skip to content
      </a>
      <aside className="fixed inset-y-0 left-0 z-20 hidden w-60 border-r border-deck-border md:block">
        <Sidebar dark={dark} />
      </aside>
      {drawer && (
        <div className="fixed inset-0 z-40 bg-black/50 md:hidden" onClick={e => e.target === e.currentTarget && setUi({ drawer: false })}>
          <aside className="h-full w-[min(20rem,86vw)] shadow-2xl">
            <Sidebar dark={dark} />
          </aside>
        </div>
      )}

      <div className="md:pl-60">
        <header className="sticky top-0 z-10 flex h-14 items-center gap-2 border-b border-deck-border bg-deck-bg px-4 sm:px-8 md:justify-end">
          <button type="button" className="icon-btn -ml-2 md:hidden" aria-label="Open navigation" onClick={() => setUi({ drawer: true })}>
            <MenuIcon size={20} />
          </button>
          <button type="button" className="input flex max-w-md flex-1 items-center gap-2 text-left text-deck-text-muted md:mr-auto" onClick={() => openDialog({ kind: 'palette' })}>
            <Search size={16} /> <span className="flex-1 truncate">Search everything</span>
            <kbd className="hidden text-xs sm:block">Ctrl K</kbd>
          </button>
          <button type="button" className="btn btn-primary max-sm:hidden" onClick={() => openDialog({ kind: 'add', defaults: defaultsFor(route) })}>
            <Plus size={16} /> Add
          </button>
        </header>
        <main id="content" tabIndex={-1} className="focus:outline-none">
          <CurrentPage key={key} route={route} />
        </main>
      </div>

      <TabBar route={route} />
      <BulkBar />
      <ItemPanel />
      <ContextMenu />
      <DialogHost />
      <Toasts />
    </IconSourceContext>
  );
}

function CurrentPage({ route }: { route: Route }) {
  switch (route.page) {
    case 'home':
      return <HomePage />;
    case 'library':
      return <LibraryPage />;
    case 'collections':
      return <CollectionsPage />;
    case 'collection':
      return <CollectionPage id={route.id} />;
    case 'projects':
      return <ProjectsPage />;
    case 'project':
      return <ProjectPage id={route.id} />;
    case 'design':
      return <DesignPage />;
    case 'articles':
      return <ArticlesPage />;
    case 'settings':
      return <SettingsPage />;
  }
}

/** Adding from a view files the link into that view. */
function defaultsFor(route: Route) {
  if (route.page === 'collection') return route.id === 'unsorted' ? {} : { collectionId: route.id };
  if (route.page === 'project') return { projectId: route.id };
  if (route.page === 'design') return { design: true };
  if (route.page === 'articles') return { type: 'article' as const };
  return {};
}

function TabBar({ route }: { route: Route }) {
  const tab = (page: Route['page'], label: string, icon: React.ReactNode, also?: Route['page']) => {
    const on = route.page === page || route.page === also;
    return (
      <a href={href(page)} aria-current={on ? 'page' : undefined} className={`flex flex-1 flex-col items-center gap-0.5 py-2 text-xs ${on ? 'font-semibold text-deck-text' : 'text-deck-text-muted'}`}>
        {icon}
        {label}
      </a>
    );
  };
  return (
    <nav aria-label="Sections" className="fixed inset-x-0 bottom-0 z-20 flex items-center border-t border-deck-border bg-deck-card pb-[env(safe-area-inset-bottom)] md:hidden">
      {tab('home', 'Home', <Home size={20} />)}
      {tab('collections', 'Collections', <FolderTree size={20} />, 'collection')}
      <button type="button" aria-label="Add link" className="mx-1 flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-deck-accent text-deck-onaccent" onClick={() => openDialog({ kind: 'add', defaults: defaultsFor(route) })}>
        <Plus size={22} />
      </button>
      {tab('design', 'Design', <Palette size={20} />)}
      {tab('articles', 'Articles', <BookOpen size={20} />)}
    </nav>
  );
}

function Toasts() {
  const message = useUi(s => s.message);
  const [undo, setUndo] = useState<UndoAction | null>(null);
  useEffect(() => UndoManager.subscribe(setUndo), []);
  if (!message && !undo) return null;
  return (
    <div className="fixed inset-x-4 bottom-[calc(8.5rem+env(safe-area-inset-bottom))] z-50 flex flex-col items-center gap-2 md:bottom-20 md:left-64" role="status" aria-live="polite">
      {message && (
        <div className={`anim-rise max-w-lg rounded-lg border bg-deck-card px-4 py-2.5 shadow-xl ${message.tone === 'error' ? 'border-deck-danger' : 'border-deck-border'}`}>{message.text}</div>
      )}
      {undo && (
        <div key={undo.id} className="anim-rise flex max-w-full items-center gap-3 rounded-lg bg-deck-text py-1.5 pl-4 pr-1.5 text-deck-bg shadow-xl">
          <span className="truncate">{undo.description}</span>
          <button type="button" className="rounded px-2.5 py-1.5 font-semibold underline-offset-2 hover:underline" onClick={undoLast}>
            Undo
          </button>
        </div>
      )}
    </div>
  );
}

function undoLast(): void {
  attempt(UndoManager.undo().then(what => notify(what ? `Undone: ${what}` : 'Nothing to undo')));
}

/** Links that arrive by paste, by drop, or from the bookmarklet. */
function useCapture(): void {
  useEffect(() => {
    const fromHash = () => {
      const page = readSavedPage(window.location.hash);
      if (!page) return;
      // The fragment holds page details, so do not leave it in the address or history.
      window.history.replaceState(null, '', '#/');
      window.dispatchEvent(new HashChangeEvent('hashchange'));
      openDialog({ kind: 'add', page });
    };
    const typing = (e: Event) => e.target instanceof HTMLElement && !!e.target.closest('input, textarea, select, [contenteditable], dialog');
    const onPaste = (e: ClipboardEvent) => {
      const text = e.clipboardData?.getData('text').trim() ?? '';
      if (typing(e) || !looksLikeUrl(text)) return;
      e.preventDefault();
      openDialog({ kind: 'add', page: { url: text } });
    };
    const internal = (e: DragEvent) => [ITEMS_MIME, COLLECTION_MIME].some(t => e.dataTransfer?.types.includes(t));
    const onDragOver = (e: DragEvent) => {
      if (!internal(e) && e.dataTransfer?.types.some(t => t === 'text/uri-list' || t === 'Files')) e.preventDefault();
    };
    const onDrop = (e: DragEvent) => {
      if (e.defaultPrevented || internal(e) || !e.dataTransfer) return;
      const file = e.dataTransfer.files[0];
      const url = e.dataTransfer.getData('text/uri-list').split('\n').find(l => l && !l.startsWith('#'))?.trim();
      if (!file && !url) return;
      e.preventDefault();
      if (url && looksLikeUrl(url)) openDialog({ kind: 'add', page: { url } });
      else if (file && /\.(json|html?)$/i.test(file.name)) openDialog({ kind: 'transfer', tab: 'import', file });
    };
    fromHash();
    window.addEventListener('hashchange', fromHash);
    window.addEventListener('paste', onPaste);
    window.addEventListener('dragover', onDragOver);
    window.addEventListener('drop', onDrop);
    return () => {
      window.removeEventListener('hashchange', fromHash);
      window.removeEventListener('paste', onPaste);
      window.removeEventListener('dragover', onDragOver);
      window.removeEventListener('drop', onDrop);
    };
  }, []);
}

function useShortcuts(enabled: boolean): void {
  const { itemsById } = useLibrary();
  const route = useRoute();
  const handler = useMemo(
    () => (e: KeyboardEvent) => {
      const { dialog, menu, panel, selection } = getUi();
      const target = e.target instanceof HTMLElement ? e.target : document.body;
      const command = e.ctrlKey || e.metaKey;
      if (command && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        openDialog({ kind: 'palette' });
        return;
      }
      if (dialog || menu || target.closest('input, textarea, select, [contenteditable]')) return;
      if (e.key === 'Escape') {
        if (selection.size) clearSelection();
        else if (panel) setUi({ panel: undefined });
        else setUi({ drawer: false });
        return;
      }
      if (!enabled || e.altKey) return;
      const run = (action: () => void) => {
        e.preventDefault();
        action();
      };
      if (command) {
        if (e.key.toLowerCase() === 'z' && !e.shiftKey) run(undoLast);
        if (e.key.toLowerCase() === 'a') run(selectAllVisible);
        return;
      }
      if (e.key === '/') return run(() => openDialog({ kind: 'palette' }));
      if (e.key === '?') return run(() => openDialog({ kind: 'shortcuts' }));
      if (e.key === 'n') return run(() => openDialog({ kind: 'add', defaults: defaultsFor(route) }));

      // Item keys: the selection, else the focused item, else the one under the pointer.
      const element =
        target.closest<HTMLElement>('[data-item-id]') ?? [...document.querySelectorAll<HTMLElement>('[data-item-id]:hover')].at(-1);
      const single = target.closest('aside') && panel ? panel.id : element?.dataset.itemId;
      const ids = selection.size ? [...selection] : single ? [single] : [];
      const items = ids.map(id => itemsById.get(id)).filter((i): i is LibraryItem => !!i);
      if (!items.length) return;
      if (e.key === 'e') run(() => showDetails(items[0], element?.dataset.projectId));
      else if (e.key === 'p') run(() => toggleFlag(items, 'isPinned'));
      else if (e.key === 'f') run(() => toggleFlag(items, 'isFavorite'));
      else if (e.key === 'm') run(() => openDialog({ kind: 'move', ids }));
      else if (e.key === 't') run(() => openDialog({ kind: 'assign', ids }));
      else if (e.key === 'x' && single) run(() => toggleSelected(single));
      else if (e.key === 'Delete') run(() => openDialog({ kind: 'delete-items', ids }));
    },
    [enabled, itemsById, route]
  );
  useEffect(() => {
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [handler]);
}
