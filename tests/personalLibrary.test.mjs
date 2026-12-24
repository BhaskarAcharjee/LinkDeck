// Checks the generated personal backup. Skipped wherever the private files are absent.
import assert from 'node:assert';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import { test } from 'node:test';
import './helpers.mjs';
import { db } from '../src/core/db/database.ts';
import { parseBackup, serializeBackup } from '../src/services/import-export/backup.ts';
import { exportHtml } from '../src/services/import-export/exportService.ts';
import { buildLibraryFromHtml } from '../src/services/import-export/htmlImport.ts';
import { mergeIntoLibrary, readLibrary, replaceLibrary } from '../src/services/import-export/libraryStore.ts';
import { NetscapeParser } from '../src/services/import-export/netscapeParser.ts';
import { getPathName } from '../src/services/library/collectionTree.ts';
import { validateLibrary } from '../src/services/library/validateLibrary.ts';

const SOURCE = 'local-data/entire-linkdeck-library-2026-12-20.json';
const OUTPUT = 'local-data/linkdeck-library-v4-2026-12-24.json';
const SEEDS = 'scripts/designSeeds.json';
const skip = ![SOURCE, OUTPUT, SEEDS].every(f => fs.existsSync(f)) && 'private files not present';

test('the personal library migrated without loss', { skip }, async () => {
  const raw = fs.readFileSync(SOURCE, 'utf8');
  assert.equal(createHash('sha256').update(raw).digest('hex'), '0d5b7936c7f0af35649708910f89d418cd84c15c4f8c99df746d054117989e6c');
  const source = JSON.parse(raw);
  const { library } = parseBackup(fs.readFileSync(OUTPUT, 'utf8'));
  const items = new Map(library.items.map(i => [i.id, i]));
  const kinds = [['bookmarks', 'bookmark'], ['quickSites', 'quick_link'], ['articles', 'article']];
  for (const [table, type] of kinds) {
    for (const old of source[table]) {
      const now = items.get(old.id);
      assert.deepEqual([now?.url, now?.title, now?.type, now?.createdAt], [old.url, old.title, type, old.createdAt ?? old.savedAt], old.id);
    }
  }
  assert.deepEqual(validateLibrary(library), []);
  assert.equal(new Set(library.items.map(i => i.urlKey)).size, library.items.length);
  assert.ok(library.items.every(i => i.collectionId));

  const seeds = JSON.parse(fs.readFileSync(SEEDS, 'utf8'));
  const projects = new Map(library.projects.map(p => [p.id, p.name]));
  for (const s of seeds) {
    const saved = library.items.filter(i => i.url === s.u);
    assert.equal(saved.length, 1, s.u);
    assert.ok(saved[0].design && library.previews.some(p => p.id === saved[0].id), s.u);
    assert.deepEqual(library.projectItems.filter(l => l.itemId === saved[0].id).map(l => projects.get(l.projectId)), [s.p], s.u);
  }

  // Load it as the app would, then re-import both files: nothing new appears.
  await replaceLibrary(library, 'test');
  const count = await db.items.count();
  assert.equal((await mergeIntoLibrary(parseBackup(serializeBackup(await readLibrary())).library, 'skip')).added, 0);
  assert.equal((await mergeIntoLibrary(parseBackup(raw).library, 'skip')).added, 0);
  assert.equal(await db.items.count(), count);

  const html = buildLibraryFromHtml(NetscapeParser.parse(exportHtml({ type: 'all' }, library)), library.accountProfiles);
  const paths = l => new Map(l.items.map(i => [i.url, getPathName(l.collections, i.collectionId)]));
  assert.deepEqual(paths(html), new Map([...paths(library)].sort((a, b) => [...paths(html).keys()].indexOf(a[0]) - [...paths(html).keys()].indexOf(b[0]))));
  assert.equal(html.projectItems.length, library.projectItems.length);
});
