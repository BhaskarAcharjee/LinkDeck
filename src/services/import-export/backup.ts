import type { LibraryData, LibraryItem } from '../../core/types';
import { migrateLegacy, type LegacyLibrary, type MigrationReport } from '../migration/migrateLegacy';
import { urlFields } from '../library/itemFactory';
import { getLearnedRules, type LearnedRules } from '../organization/learnedRules';

export const BACKUP_VERSION = 4;

export interface BackupFile extends LibraryData {
  format: 'linkdeck';
  version: number;
  scope: string;
  scopeLabel: string;
  exportedAt: string;
  learnedRules?: LearnedRules;
}

export interface ParsedBackup {
  version: number;
  scope: string;
  scopeLabel?: string;
  exportedAt?: string;
  library: LibraryData;
  learnedRules?: LearnedRules;
  /** Present when the file predates the current model and was converted. */
  migration?: MigrationReport;
}

const list = <T>(value: unknown): T[] => (Array.isArray(value) ? value : []);

/** Reads any LinkDeck JSON backup, converting older versions on the way in. */
export function parseBackup(json: string): ParsedBackup {
  let data: Record<string, unknown>;
  try {
    data = JSON.parse(json);
  } catch {
    throw new Error('This file is not valid JSON.');
  }
  if (!data || typeof data !== 'object' || Array.isArray(data)) throw new Error('This is not a LinkDeck backup.');

  const meta = {
    version: typeof data.version === 'number' ? data.version : 1,
    scope: typeof data.scope === 'string' ? data.scope : 'all',
    scopeLabel: typeof data.scopeLabel === 'string' ? data.scopeLabel : undefined,
    exportedAt: typeof data.exportedAt === 'string' ? data.exportedAt : undefined
  };
  if (meta.version > BACKUP_VERSION) {
    throw new Error('This backup was made by a newer version of LinkDeck. Update the app, then try again.');
  }

  if (Array.isArray(data.items)) {
    const items = list<LibraryItem>(data.items)
      .filter(i => i && i.id && i.url)
      // Matching rules can change between versions, so keys are always recomputed.
      .map(i => ({ ...i, tags: list<string>(i.tags), urlKey: urlFields(i.url).urlKey }));
    return {
      ...meta,
      library: {
        items,
        collections: list(data.collections),
        projects: list(data.projects),
        projectItems: list(data.projectItems),
        accountProfiles: list(data.accountProfiles),
        previews: list(data.previews),
        settings: data.settings as LibraryData['settings']
      },
      learnedRules: data.learnedRules as LearnedRules | undefined
    };
  }
  if (Array.isArray(data.bookmarks)) {
    const { library, report } = migrateLegacy(data as LegacyLibrary);
    return { ...meta, library, migration: report };
  }
  throw new Error('This is not a LinkDeck backup: it has no items.');
}

export function serializeBackup(library: LibraryData, scope = 'all', scopeLabel = 'Entire LinkDeck library'): string {
  const file: BackupFile = {
    format: 'linkdeck',
    version: BACKUP_VERSION,
    scope,
    scopeLabel,
    exportedAt: new Date().toISOString(),
    ...library,
    learnedRules: scope === 'all' ? getLearnedRules() : undefined
  };
  return JSON.stringify(file, null, 2);
}
