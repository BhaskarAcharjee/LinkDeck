import { useSyncExternalStore } from 'react';

export type Route =
  | { page: 'home' | 'library' | 'collections' | 'projects' | 'design' | 'articles' | 'settings' }
  | { page: 'collection' | 'project'; id: string };

const PAGES = ['home', 'library', 'collections', 'projects', 'design', 'articles', 'settings'] as const;

export function parseRoute(hash: string): Route {
  const [page, id] = hash.replace(/^#\/?/, '').split('/');
  if ((page === 'collection' || page === 'project') && id) return { page, id: decodeURIComponent(id) };
  return { page: PAGES.find(p => p === page) ?? 'home' };
}

export function href(page: Route['page'], id?: string): string {
  return `#/${page === 'home' ? '' : page}${id ? `/${encodeURIComponent(id)}` : ''}`;
}

export function navigate(page: Route['page'], id?: string): void {
  window.location.hash = href(page, id);
}

const subscribe = (listener: () => void) => {
  window.addEventListener('hashchange', listener);
  return () => window.removeEventListener('hashchange', listener);
};

export function useRoute(): Route {
  return parseRoute(useSyncExternalStore(subscribe, () => window.location.hash));
}
