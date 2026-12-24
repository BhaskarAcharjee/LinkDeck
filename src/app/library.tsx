import { useLiveQuery } from 'dexie-react-hooks';
import { createContext, useContext, useMemo, type ReactNode } from 'react';
import { db } from '../core/db/database';
import { AccountRepository } from '../core/repositories/AccountRepository';
import type {
  AccountProfile,
  AppSettings,
  Collection,
  LibraryItem,
  Project,
  ProjectItem,
  ViewPreference
} from '../core/types';
import { SettingsRepository } from '../core/repositories/SettingsRepository';
import { SearchIndex } from '../services/search/searchEngine';

export interface Library {
  items: LibraryItem[];
  itemsById: Map<string, LibraryItem>;
  collections: Collection[];
  projects: Project[];
  projectsById: Map<string, Project>;
  projectItems: ProjectItem[];
  linksByItem: Map<string, ProjectItem[]>;
  linksByProject: Map<string, ProjectItem[]>;
  /** Direct item counts. The key 'unsorted' holds items without a collection. */
  collectionCounts: Map<string, number>;
  tags: string[];
  accounts: AccountProfile[];
  settings?: AppSettings;
  index: SearchIndex;
}

const LibraryContext = createContext<Library | undefined>(undefined);

function groupBy<T>(rows: T[], key: (row: T) => string): Map<string, T[]> {
  const map = new Map<string, T[]>();
  for (const row of rows) {
    const list = map.get(key(row));
    if (list) list.push(row);
    else map.set(key(row), [row]);
  }
  return map;
}

export function LibraryProvider({ children, fallback }: { children: ReactNode; fallback: ReactNode }) {
  const items = useLiveQuery(() => db.items.toArray());
  const collections = useLiveQuery(() => db.collections.orderBy('sortOrder').toArray());
  const projects = useLiveQuery(() => db.projects.orderBy('sortOrder').toArray());
  const projectItems = useLiveQuery(() => db.projectItems.toArray());
  const accounts = useLiveQuery(() => AccountRepository.getAll());
  const settings = useLiveQuery(() => db.settings.get('current'));

  const library = useMemo((): Library | undefined => {
    if (!items || !collections || !projects || !projectItems || !accounts) return undefined;
    // A collection that no longer exists counts as Unsorted, so nothing is unreachable.
    const known = new Set(collections.map(c => c.id));
    const placed = items.map(i => (i.collectionId && !known.has(i.collectionId) ? { ...i, collectionId: undefined } : i));
    const counts = new Map<string, number>();
    for (const i of placed) counts.set(i.collectionId ?? 'unsorted', (counts.get(i.collectionId ?? 'unsorted') ?? 0) + 1);
    const bySort = [...projectItems].sort((a, b) => a.sortOrder - b.sortOrder);
    const source = { items: placed, collections, projects, projectItems };
    return {
      ...source,
      itemsById: new Map(placed.map(i => [i.id, i])),
      projectsById: new Map(projects.map(p => [p.id, p])),
      linksByItem: groupBy(bySort, l => l.itemId),
      linksByProject: groupBy(bySort, l => l.projectId),
      collectionCounts: counts,
      tags: [...new Set(placed.flatMap(i => i.tags))].sort((a, b) => a.localeCompare(b)),
      accounts,
      settings,
      index: new SearchIndex(source, settings?.searchIncludeNotes ?? true)
    };
  }, [items, collections, projects, projectItems, accounts, settings]);

  return library ? <LibraryContext.Provider value={library}>{children}</LibraryContext.Provider> : fallback;
}

export function useLibrary(): Library {
  const library = useContext(LibraryContext);
  if (!library) throw new Error('useLibrary needs LibraryProvider');
  return library;
}

export function useViewPreference(key: string): [ViewPreference, (changes: ViewPreference) => void] {
  const { settings } = useLibrary();
  const current = settings?.viewPrefs?.[key] ?? {};
  return [
    current,
    changes =>
      void SettingsRepository.update({
        viewPrefs: { ...settings?.viewPrefs, [key]: { ...current, ...changes } }
      })
  ];
}
