import { db } from '../../core/db/database';
import type { LibraryData, LibrarySnapshot } from '../../core/types';
import { UndoManager } from '../undo/undoManager';
import { planMerge, type DuplicateMode, type MergeSummary } from '../library/mergeLibrary';
import { validateLibrary } from '../library/validateLibrary';
import { parseBackup, serializeBackup } from './backup';

const MAX_SNAPSHOTS = 8;

const tables = () => [
  db.items, db.collections, db.projects, db.projectItems, db.previews, db.accountProfiles, db.settings
];

export async function readLibrary(): Promise<LibraryData> {
  const [items, collections, projects, projectItems, previews, accountProfiles, settings] = await Promise.all([
    db.items.toArray(),
    db.collections.toArray(),
    db.projects.toArray(),
    db.projectItems.toArray(),
    db.previews.toArray(),
    db.accountProfiles.toArray(),
    db.settings.get('current')
  ]);
  return { items, collections, projects, projectItems, previews, accountProfiles, settings };
}

/** Saves a complete copy inside the database, dropping the oldest beyond the limit. */
export async function takeSnapshot(reason: string): Promise<LibrarySnapshot> {
  const data = await readLibrary();
  const now = Date.now();
  const snapshot: LibrarySnapshot = {
    id: `snap_${now}_${Math.random().toString(36).slice(2, 6)}`,
    reason,
    createdAt: now,
    counts: { items: data.items.length, collections: data.collections.length, projects: data.projects.length },
    json: serializeBackup(data)
  };
  await db.snapshots.put(snapshot);
  const all = await db.snapshots.orderBy('createdAt').toArray();
  // The copy made before the model upgrade is the way back to v3. Always keep it.
  const removable = all.filter(s => !s.id.startsWith('snap_pre_v4_'));
  await db.snapshots.bulkDelete(removable.slice(0, Math.max(0, removable.length - MAX_SNAPSHOTS)).map(s => s.id));
  return snapshot;
}

/** Swaps the whole library for `data`, after validating it and saving a snapshot. */
export async function replaceLibrary(data: LibraryData, reason: string): Promise<void> {
  const problems = validateLibrary(data);
  if (problems.length > 0) throw new Error(`This backup has broken relationships: ${problems.slice(0, 3).join('; ')}`);
  await takeSnapshot(reason);
  await db.transaction('rw', tables(), async () => {
    await Promise.all([
      db.items.clear(), db.collections.clear(), db.projects.clear(), db.projectItems.clear(), db.previews.clear()
    ]);
    await db.items.bulkPut(data.items);
    await db.collections.bulkPut(data.collections);
    await db.projects.bulkPut(data.projects);
    await db.projectItems.bulkPut(data.projectItems);
    await db.previews.bulkPut(data.previews);
    // A backup without accounts or settings must not wipe the ones in use.
    if (data.accountProfiles.length > 0) {
      await db.accountProfiles.clear();
      await db.accountProfiles.bulkPut(data.accountProfiles);
    }
    if (data.settings) await db.settings.put({ ...data.settings, id: 'current' });
  });
  UndoManager.clear();
}

export async function mergeIntoLibrary(incoming: LibraryData, mode: DuplicateMode): Promise<MergeSummary> {
  await takeSnapshot('Before import');
  return db.transaction('rw', tables(), async () => {
    const current = await readLibrary();
    const plan = planMerge(current, incoming, mode);
    await db.collections.bulkPut(plan.collections);
    await db.projects.bulkPut(plan.projects);
    await db.items.bulkPut(plan.items);
    await db.projectItems.bulkPut(plan.projectItems);
    await db.previews.bulkPut(plan.previews);
    const accounts = new Set(current.accountProfiles.map(a => a.id));
    // Only one account can be the default, and the one in use stays it.
    await db.accountProfiles.bulkPut(
      incoming.accountProfiles.filter(a => !accounts.has(a.id)).map(a => (accounts.size ? { ...a, isDefault: false } : a))
    );
    return plan.summary;
  });
}

export async function restoreSnapshot(id: string): Promise<void> {
  const snapshot = await db.snapshots.get(id);
  if (!snapshot) throw new Error('That snapshot no longer exists.');
  await replaceLibrary(parseBackup(snapshot.json).library, 'Before restoring a snapshot');
}

export async function clearLibrary(): Promise<void> {
  const data = await readLibrary();
  await replaceLibrary(
    { ...data, items: [], collections: [], projects: [], projectItems: [], previews: [] },
    'Before clearing the library'
  );
}
