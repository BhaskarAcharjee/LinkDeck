import { useSyncExternalStore } from 'react';
import type { ItemType, LibraryItem } from '../core/types';
import type { ExportScope } from '../services/import-export/exportService';
import type { SavedPage } from '../services/previews/previewService';

export interface AddDefaults {
  type?: ItemType;
  collectionId?: string;
  projectId?: string;
  design?: boolean;
}

export type DialogState =
  | { kind: 'add'; page?: Partial<SavedPage>; defaults?: AddDefaults }
  | { kind: 'collection'; id?: string; parentId?: string }
  | { kind: 'project'; id?: string }
  | { kind: 'delete-items'; ids: string[] }
  | { kind: 'delete-collection'; id: string }
  | { kind: 'delete-project'; id: string }
  | { kind: 'merge-collection'; id: string }
  | { kind: 'move'; ids: string[] }
  | { kind: 'assign'; ids: string[] }
  | { kind: 'tag'; ids: string[] }
  | { kind: 'add-existing'; projectId: string }
  | { kind: 'transfer'; tab: 'import' | 'export' | 'snapshots'; scope?: ExportScope; file?: File }
  | { kind: 'pick-account'; item: LibraryItem }
  | { kind: 'palette'; query?: string }
  | { kind: 'accounts' | 'routing-lab' | 'shortcuts' | 'clear-library' };

export interface MenuState {
  x: number;
  y: number;
  target:
    | { kind: 'item'; id: string; projectId?: string }
    | { kind: 'collection'; id: string }
    | { kind: 'project'; id: string };
}

interface UiState {
  dialog?: DialogState;
  /** Item open in the details panel, and the project it was opened from. */
  panel?: { id: string; projectId?: string };
  menu?: MenuState;
  selection: ReadonlySet<string>;
  drawer: boolean;
  message?: { text: string; tone: 'info' | 'error' };
}

let state: UiState = { selection: new Set(), drawer: false };
const listeners = new Set<() => void>();

export function setUi(changes: Partial<UiState>): void {
  state = { ...state, ...changes };
  listeners.forEach(l => l());
}

export const getUi = () => state;

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => void listeners.delete(l);
};

export function useUi<T>(select: (s: UiState) => T): T {
  return useSyncExternalStore(subscribe, () => select(state));
}

export const openDialog = (dialog: DialogState) => setUi({ dialog, menu: undefined, drawer: false });
export const closeDialog = () => setUi({ dialog: undefined });

let messageTimer: ReturnType<typeof setTimeout> | undefined;
export function notify(text: string, tone: 'info' | 'error' = 'info'): void {
  clearTimeout(messageTimer);
  setUi({ message: { text, tone } });
  messageTimer = setTimeout(() => setUi({ message: undefined }), tone === 'error' ? 8000 : 4000);
}

/** Runs an action and shows its failure instead of losing it. */
export function attempt(action: Promise<unknown>): void {
  action.catch((e: unknown) => notify(e instanceof Error ? e.message : 'That did not work.', 'error'));
}

// ------------------------------------------------------------ selection

/** Ids on screen in display order. Used for select-all and shift ranges. */
let visibleIds: string[] = [];
let anchor: string | undefined;
export const setVisibleIds = (ids: string[]) => {
  visibleIds = ids;
};

export const clearSelection = () => setUi({ selection: new Set() });
export const selectAllVisible = () => setUi({ selection: new Set(visibleIds) });

export function toggleSelected(id: string, range = false): void {
  const next = new Set(state.selection);
  const from = anchor ? visibleIds.indexOf(anchor) : -1;
  const to = visibleIds.indexOf(id);
  if (range && from >= 0 && to >= 0) {
    visibleIds.slice(Math.min(from, to), Math.max(from, to) + 1).forEach(i => next.add(i));
  } else if (next.has(id)) next.delete(id);
  else next.add(id);
  anchor = id;
  setUi({ selection: next });
}

/** The whole selection when the item is part of it, otherwise just the item. */
export const targetsOf = (id: string) => (state.selection.has(id) ? [...state.selection] : [id]);

// ----------------------------------------------------------------- drag

export const ITEMS_MIME = 'application/x-linkdeck-items';
export const COLLECTION_MIME = 'application/x-linkdeck-collection';
