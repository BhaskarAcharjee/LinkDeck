import assert from 'node:assert';
import { beforeEach, test } from 'node:test';
import { byId, collection, item, library, link, plain, project } from './helpers.mjs';
import { db } from '../src/core/db/database.ts';
import { Collections, DuplicateItemError, Items, Projects } from '../src/core/repositories/LibraryRepository.ts';
import { parseBackup, serializeBackup } from '../src/services/import-export/backup.ts';
import { clearLibrary, mergeIntoLibrary, readLibrary, replaceLibrary, restoreSnapshot } from '../src/services/import-export/libraryStore.ts';
import { validateLibrary } from '../src/services/library/validateLibrary.ts';
import { UndoManager } from '../src/services/undo/undoManager.ts';

const seed = library({
  items: [
    item('a', 'https://a.com/x', { collectionId: 'c1', tags: ['t'], notes: 'keep' }),
    item('b', 'https://b.com', { type: 'quick_link', collectionId: 'c2' }),
    item('c', 'https://c.com', { type: 'article', collectionId: 'c2' }),
    item('d', 'https://dribbble.com/shots/5-Paywall', { collectionId: 'c1', design: { platform: 'dribbble' } })
  ],
  collections: [collection('c1', 'One'), collection('c2', 'Two', 'c1'), collection('c3', 'Three', 'c2')],
  projects: [project('p1', 'Alpha'), project('p2', 'Beta')],
  projectItems: [link('l1', 'p1', 'a', { notes: 'only here' }), link('l2', 'p2', 'a')],
  previews: [{ id: 'd', dataUrl: 'data:image/webp;base64,AAAA', width: 4, height: 3, updatedAt: 1 }],
  settings: { id: 'current', theme: 'light', viewPrefs: { design: { sort: 'title', layout: 'grid' } } }
});
const state = async () => {
  const l = plain(await readLibrary());
  return { ...l, items: byId(l.items), collections: byId(l.collections), projectItems: byId(l.projectItems) };
};

beforeEach(async () => {
  await replaceLibrary(plain(seed), 'test');
});

/** Runs a change, checks it did something, then checks undo restores every table exactly. */
async function reversible(change) {
  const before = await state();
  await change();
  const after = await state();
  assert.notDeepEqual(after, before);
  assert.deepEqual(validateLibrary(after), []);
  await UndoManager.undo();
  assert.deepEqual(await state(), before);
  return after;
}

test('moving an item keeps its id and its projects', async () => {
  const after = await reversible(() => Items.move(['a'], 'c3'));
  assert.equal(after.items[0].collectionId, 'c3');
  assert.equal(after.projectItems.length, 2);
  assert.equal(after.items.length, 4);
});

test('a duplicate address is refused in every type, before anything is saved', async () => {
  await assert.rejects(() => Items.create({ url: 'https://www.a.com/x/?utm_source=n', title: 'again', type: 'article' }), DuplicateItemError);
  await assert.rejects(() => Items.update('b', { url: 'https://a.com/x' }), DuplicateItemError);
  assert.equal(await db.items.count(), 4);
});

test('one item belongs to many projects without being copied', async () => {
  await Projects.assign(['d'], 'p1', { purpose: 'design', customGroup: 'Paywall' });
  await Projects.assign(['d'], 'p2');
  await Projects.assign(['d'], 'p2');
  assert.equal(await db.items.count(), 4);
  assert.equal(await db.projectItems.where('itemId').equals('d').count(), 2);
  await Projects.unassign(['d'], 'p1');
  assert.ok(await db.items.get('d'));
  assert.equal((await db.projectItems.where('itemId').equals('d').toArray())[0].purpose, 'design');
});

test('deleting a project never deletes items', async () => {
  const after = await reversible(() => Projects.remove('p1'));
  assert.equal(after.items.length, 4);
  assert.deepEqual(after.projectItems.map(l => l.id), ['l2']);
});

test('deleting a collection keeps its content unless asked', async () => {
  const kept = await reversible(() => Collections.remove('c2'));
  assert.equal(kept.items.find(i => i.id === 'b').collectionId, 'c1');
  assert.equal(kept.collections.find(c => c.id === 'c3').parentId, 'c1');
  const gone = await reversible(() => Collections.remove('c1', { deleteContents: true }));
  assert.deepEqual([gone.items.length, gone.collections.length, gone.projectItems.length, gone.previews.length], [0, 0, 0, 0]);
});

test('deleting items removes associations and undo restores them', async () => {
  const after = await reversible(() => Items.remove(['a', 'd']));
  assert.deepEqual([after.items.length, after.projectItems.length, after.previews.length], [2, 0, 0]);
});

test('other changes are reversible too', async () => {
  await reversible(() => Items.convert(['a', 'b'], 'article'));
  await reversible(() => Items.tag(['a', 'b'], ['new'], ['t']));
  await reversible(() => Items.patch(['a'], { isPinned: true }, 'Pinned'));
  await reversible(() => Items.reorder(['c', 'b', 'a', 'd']));
  await reversible(() => Items.setReadingStatus(['c'], 'read'));
  await reversible(() => Items.create({ url: 'https://new.com', title: 'n', type: 'bookmark' }, [{ projectId: 'p1' }]));
  await reversible(() => Collections.merge('c1', 'c3'));
  await reversible(() => Projects.updateLink('l1', { notes: 'changed' }));
  await reversible(() => Projects.reorderLinks(['l1']).then(() => Projects.reorder(['p2', 'p1'])).then(() => db.projects.get('p1')));
});

test('a collection cannot move inside itself', async () => {
  assert.equal(await Collections.move('c1', 'c3'), false);
  assert.equal(await Collections.move('c1', 'c1'), false);
  assert.equal(await Collections.move('c3', undefined), true);
});

test('JSON export and restore is lossless', async () => {
  const before = await state();
  const file = serializeBackup(await readLibrary());
  await clearLibrary();
  assert.equal(await db.items.count(), 0);
  assert.equal(await db.collections.count(), 0);
  await replaceLibrary(parseBackup(file).library, 'restore');
  assert.deepEqual(await state(), before);
});

test('merging the same backup twice changes nothing', async () => {
  const file = serializeBackup(await readLibrary());
  for (const mode of ['skip', 'fill', 'overwrite']) {
    const before = await state();
    const summary = await mergeIntoLibrary(parseBackup(file).library, mode);
    assert.equal(summary.added, 0, mode);
    assert.deepEqual(await state(), before, mode);
  }
});

test('a snapshot brings the library back', async () => {
  const before = await state();
  await clearLibrary();
  const snapshot = (await db.snapshots.toArray()).filter(s => s.reason === 'Before clearing the library').at(-1);
  await restoreSnapshot(snapshot.id);
  assert.deepEqual(await state(), before);
});

test('a broken backup is refused and nothing changes', async () => {
  const before = await state();
  await assert.rejects(() => replaceLibrary(library({ projectItems: [link('x', 'none', 'none')] }), 'bad'));
  assert.deepEqual(await state(), before);
  assert.throws(() => parseBackup('{"version":2}'), /no items/);
  assert.throws(() => parseBackup('nope'), /not valid JSON/);
  assert.throws(() => parseBackup('{"version":99,"items":[]}'), /newer version/);
});
