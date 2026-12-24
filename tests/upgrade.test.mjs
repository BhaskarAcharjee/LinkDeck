import assert from 'node:assert';
import fs from 'node:fs';
import { test } from 'node:test';
import 'fake-indexeddb/auto';
import Dexie from 'dexie';

const REAL = 'local-data/entire-linkdeck-library-2026-12-20.json';
const sample = {
  bookmarks: [
    { id: 'b1', title: 'B', url: 'https://b.com/?x=1&utm_source=q', cleanUrl: 'https://b.com/?x=1', domain: 'b.com', collectionId: 'c1', tags: ['t'], isFavorite: true, isPinned: false, isArchived: false, openCount: 3, sortOrder: 1, createdAt: 5, updatedAt: 6 }
  ],
  quickSites: [{ id: 'q1', title: 'Q', url: 'https://q.com', cleanUrl: 'https://q.com', domain: 'q.com', category: 'ai', isPinned: true, isHidden: false, openCount: 1, sortOrder: 1, createdAt: 5, updatedAt: 6 }],
  articles: [{ id: 'a1', title: 'A', url: 'https://a.com', cleanUrl: 'https://a.com', domain: 'a.com', readingStatus: 'reading', isFavorite: false, savedAt: 9, updatedAt: 10 }],
  collections: [{ id: 'c1', name: 'C', slug: 'c', sortOrder: 1, createdAt: 1 }],
  projects: [{ id: 'p1', name: 'P', slug: 'p', color: '#000', tags: [], sortOrder: 1, createdAt: 1, updatedAt: 1 }],
  projectResources: [{ id: 'r1', bookmarkId: 'b1', projectId: 'p1', purpose: 'design', isPinned: false, sortOrder: 1, createdAt: 1 }],
  accountProfiles: []
};

test('a version 3 database upgrades in place and stays recoverable', async () => {
  const data = fs.existsSync(REAL) ? JSON.parse(fs.readFileSync(REAL, 'utf8')) : sample;
  const old = new Dexie('LinkDeckDB');
  old.version(3).stores({
    bookmarks: 'id', projects: 'id', collections: 'id, parentId, sortOrder, createdAt', accountProfiles: 'id', settings: 'id', quickSites: 'id', articles: 'id', projectResources: 'id'
  });
  await old.open();
  for (const t of ['bookmarks', 'quickSites', 'articles', 'collections', 'projects', 'projectResources', 'accountProfiles']) await old.table(t).bulkPut(data[t]);
  old.close();

  const { db } = await import('../src/core/db/database.ts');
  const { parseBackup } = await import('../src/services/import-export/backup.ts');
  await db.open();
  const originals = [...data.bookmarks, ...data.quickSites, ...data.articles];
  assert.equal(await db.items.count(), originals.length);
  for (const o of originals) {
    const now = await db.items.get(o.id);
    assert.equal(now.url, o.url);
    assert.equal(now.title, o.title);
    assert.equal(now.createdAt, o.createdAt ?? o.savedAt);
    assert.equal(now.collectionId, o.collectionId);
  }
  assert.equal(await db.projectItems.count(), data.projectResources.length);
  const [snapshot] = await db.snapshots.toArray();
  assert.ok(snapshot.id.startsWith('snap_pre_v4_'));
  assert.equal(parseBackup(snapshot.json).library.items.length, originals.length);
  // The old tables are the second way back.
  assert.equal(await db.table('bookmarks').count(), data.bookmarks.length);
});
