import type { Table } from 'dexie';
import { db } from '../db/database';
import type {
  Collection,
  ItemType,
  LibraryItem,
  Project,
  ProjectItem,
  ProjectPurpose
} from '../types';
import { getDescendantIds } from '../../services/library/collectionTree';
import {
  buildItem,
  convertItem,
  newId,
  slugify,
  urlFields,
  type NewItemInput
} from '../../services/library/itemFactory';
import { UrlNormalizer } from '../../services/routing/urlNormalizer';
import { UndoManager } from '../../services/undo/undoManager';

export class DuplicateItemError extends Error {
  existing: LibraryItem;
  constructor(existing: LibraryItem) {
    super(`Already in your library as "${existing.title}"`);
    this.existing = existing;
  }
}

const TRACKED = ['items', 'collections', 'projects', 'projectItems', 'previews'] as const;
type TrackedTable = (typeof TRACKED)[number];

const plural = (n: number, one: string) => `${n} ${one}${n === 1 ? '' : 's'}`;

/**
 * Runs `change` in one transaction and records how to reverse it. Undo restores
 * the original rows under their original ids, so relationships come back too.
 */
async function undoable<T>(describe: string | ((result: T) => string), change: () => Promise<T>): Promise<T> {
  const before = new Map<string, { table: TrackedTable; key: string; row: unknown }>();
  const note = (table: TrackedTable, key: string, row: unknown) => {
    const id = `${table}/${key}`;
    if (!before.has(id)) before.set(id, { table, key, row });
  };
  // Dexie reports each write as it happens, so only touched rows are kept.
  const unhook = TRACKED.map(name => {
    const table: Table<unknown, string> = db.table(name);
    const creating = (key: string) => note(name, key, undefined);
    const updating = (_mods: object, key: string, row: unknown) => note(name, key, structuredClone(row));
    const deleting = (key: string, row: unknown) => {
      if (row !== undefined) note(name, key, structuredClone(row));
    };
    table.hook('creating', creating);
    table.hook('updating', updating);
    table.hook('deleting', deleting);
    return () => {
      table.hook('creating').unsubscribe(creating);
      table.hook('updating').unsubscribe(updating);
      table.hook('deleting').unsubscribe(deleting);
    };
  });
  const tables = TRACKED.map(n => db.table(n));
  let result: T;
  try {
    result = await db.transaction('rw', tables, change);
  } finally {
    unhook.forEach(off => off());
  }
  if (before.size > 0) {
    UndoManager.push(typeof describe === 'string' ? describe : describe(result), () =>
      db.transaction('rw', tables, async () => {
        for (const { table, key, row } of before.values()) {
          if (row === undefined) await db.table(table).delete(key);
          else await db.table(table).put(row);
        }
      })
    );
  }
  return result;
}

async function patchAll<T extends { id: string }>(
  table: Table<T, string>,
  ids: string[],
  patch: (row: T) => T | undefined
): Promise<number> {
  const rows = await table.bulkGet(ids);
  const next = rows.flatMap(row => {
    const changed = row && patch(row);
    return changed && changed !== row ? [changed] : [];
  });
  await table.bulkPut(next);
  return next.length;
}

// ---------------------------------------------------------------- items

export const Items = {
  /** Finds an item with the same canonical address, in any of the three types. */
  async findByUrl(url: string, excludeId?: string): Promise<LibraryItem | undefined> {
    const matches = await db.items.where('urlKey').equals(UrlNormalizer.canonicalKey(url)).toArray();
    return matches.find(i => i.id !== excludeId);
  },

  /** Adds an item, with any projects. Throws DuplicateItemError if the URL is already saved. */
  async create(
    input: NewItemInput,
    projects: { projectId: string; purpose?: ProjectPurpose; customGroup?: string }[] = []
  ): Promise<LibraryItem> {
    return undoable(`Added "${input.title}"`, async () => {
      const existing = await this.findByUrl(input.url);
      if (existing) throw new DuplicateItemError(existing);
      const item = buildItem(input);
      await db.items.add(item);
      for (const p of projects) await link([item.id], p.projectId, p);
      return item;
    });
  },

  async update(id: string, changes: Partial<LibraryItem>): Promise<void> {
    await undoable('Edited item', async () => {
      if (changes.url) {
        const existing = await this.findByUrl(changes.url, id);
        if (existing) throw new DuplicateItemError(existing);
      }
      await patchAll(db.items, [id], item => ({
        ...item,
        ...changes,
        ...(changes.url ? urlFields(changes.url) : {}),
        id,
        updatedAt: Date.now()
      }));
    });
  },

  async remove(ids: string[]): Promise<void> {
    await undoable(`Deleted ${plural(ids.length, 'item')}`, () => removeItems(ids));
  },

  /** Changes type in place. The id, collection, projects, tags and notes all stay. */
  async convert(ids: string[], type: ItemType): Promise<void> {
    const label = { quick_link: 'Quick Link', bookmark: 'Bookmark', article: 'Article' }[type];
    await undoable(`Changed ${plural(ids.length, 'item')} to ${label}`, () =>
      patchAll(db.items, ids, item => convertItem(item, type))
    );
  },

  async move(ids: string[], collectionId: string | undefined): Promise<void> {
    const target = collectionId ? (await db.collections.get(collectionId))?.name : 'Unsorted';
    await undoable(`Moved ${plural(ids.length, 'item')} to ${target}`, () =>
      patchAll(db.items, ids, item =>
        item.collectionId === collectionId ? item : { ...item, collectionId, updatedAt: Date.now() }
      )
    );
  },

  async patch(ids: string[], changes: Partial<LibraryItem>, description: string): Promise<void> {
    await undoable(`${description} ${plural(ids.length, 'item')}`, () =>
      patchAll(db.items, ids, item => ({ ...item, ...changes, updatedAt: Date.now() }))
    );
  },

  async tag(ids: string[], add: string[], remove: string[] = []): Promise<void> {
    const text = add.length ? `Tagged ${plural(ids.length, 'item')}` : `Removed tag from ${plural(ids.length, 'item')}`;
    await undoable(text, () =>
      patchAll(db.items, ids, item => {
        const tags = [...new Set([...item.tags.filter(t => !remove.includes(t)), ...add])];
        return tags.join('\n') === item.tags.join('\n') ? item : { ...item, tags, updatedAt: Date.now() };
      })
    );
  },

  async setDesignReference(ids: string[], on: boolean, platformOf: (item: LibraryItem) => LibraryItem['design']): Promise<void> {
    await undoable(`${on ? 'Marked' : 'Unmarked'} ${plural(ids.length, 'design reference')}`, () =>
      patchAll(db.items, ids, item =>
        on
          ? { ...convertItem(item, 'bookmark'), design: item.design ?? platformOf(item), updatedAt: Date.now() }
          : { ...item, design: undefined, updatedAt: Date.now() }
      )
    );
  },

  async setReadingStatus(ids: string[], status: NonNullable<LibraryItem['readingStatus']>): Promise<void> {
    await undoable(`Marked ${plural(ids.length, 'article')} as ${status}`, () =>
      patchAll(db.items, ids, item => ({
        ...item,
        readingStatus: status,
        isArchived: status === 'archived',
        readAt: status === 'read' ? Date.now() : item.readAt,
        updatedAt: Date.now()
      }))
    );
  },

  /** Usage is not an edit: it does not touch updatedAt and is not undoable. */
  async recordOpen(id: string): Promise<void> {
    const item = await db.items.get(id);
    if (!item) return;
    await db.items.update(id, {
      openCount: item.openCount + 1,
      lastOpenedAt: Date.now(),
      ...(item.type === 'article' && item.readingStatus === 'unread' ? { readingStatus: 'reading' as const } : {})
    });
  },

  async recordDesignView(id: string): Promise<void> {
    const item = await db.items.get(id);
    if (item?.design) await db.items.update(id, { design: { ...item.design, lastViewedAt: Date.now() } });
  },

  async reorder(orderedIds: string[]): Promise<void> {
    const order = new Map(orderedIds.map((id, i) => [id, i + 1]));
    await undoable('Reordered items', () =>
      patchAll(db.items, orderedIds, item => ({ ...item, sortOrder: order.get(item.id)! }))
    );
  }
};

async function removeItems(ids: string[]): Promise<void> {
  const links = await db.projectItems.where('itemId').anyOf(ids).primaryKeys();
  await db.projectItems.bulkDelete(links);
  await db.previews.bulkDelete(ids);
  await db.items.bulkDelete(ids);
}

// ------------------------------------------------------------- projects

async function link(
  itemIds: string[],
  projectId: string,
  options: { purpose?: ProjectPurpose; customGroup?: string } = {}
): Promise<number> {
  const existing = await db.projectItems.where('projectId').equals(projectId).toArray();
  const linked = new Set(existing.map(l => l.itemId));
  const items = await db.items.bulkGet(itemIds.filter(id => !linked.has(id)));
  const added = items.flatMap((item, i): ProjectItem[] =>
    item
      ? [{
          id: newId('pi'),
          projectId,
          itemId: item.id,
          purpose: options.purpose ?? (item.design ? 'design' : 'other'),
          customGroup: options.customGroup,
          isPinned: false,
          sortOrder: existing.length + i + 1,
          createdAt: Date.now()
        }]
      : []
  );
  await db.projectItems.bulkAdd(added);
  return added.length;
}

export const Projects = {
  async create(input: Partial<Project> & { name: string }): Promise<Project> {
    return undoable(`Created project ${input.name}`, async () => {
      const now = Date.now();
      const project: Project = {
        color: '#0F8B8D',
        tags: [],
        ...input,
        id: newId('proj'),
        slug: input.slug || slugify(input.name),
        sortOrder: (await db.projects.count()) + 1,
        createdAt: now,
        updatedAt: now
      };
      await db.projects.add(project);
      return project;
    });
  },

  async update(id: string, changes: Partial<Project>): Promise<void> {
    await undoable('Edited project', () =>
      patchAll(db.projects, [id], p => ({ ...p, ...changes, id, updatedAt: Date.now() }))
    );
  },

  /** Removes the project and its associations. Library items are never touched. */
  async remove(id: string): Promise<void> {
    const project = await db.projects.get(id);
    await undoable(`Deleted project ${project?.name ?? ''}`, async () => {
      await db.projectItems.bulkDelete(await db.projectItems.where('projectId').equals(id).primaryKeys());
      await db.projects.delete(id);
    });
  },

  async assign(
    itemIds: string[],
    projectId: string,
    options?: { purpose?: ProjectPurpose; customGroup?: string }
  ): Promise<void> {
    const name = (await db.projects.get(projectId))?.name;
    await undoable(added => `Added ${plural(added, 'item')} to ${name}`, () => link(itemIds, projectId, options));
  },

  async unassign(itemIds: string[], projectId: string): Promise<void> {
    const name = (await db.projects.get(projectId))?.name;
    await undoable(`Removed ${plural(itemIds.length, 'item')} from ${name}`, async () => {
      const ids = new Set(itemIds);
      const links = await db.projectItems.where('projectId').equals(projectId).toArray();
      await db.projectItems.bulkDelete(links.filter(l => ids.has(l.itemId)).map(l => l.id));
    });
  },

  async updateLink(id: string, changes: Partial<ProjectItem>): Promise<void> {
    await undoable('Edited project item', () => patchAll(db.projectItems, [id], l => ({ ...l, ...changes, id })));
  },

  async reorderLinks(orderedIds: string[]): Promise<void> {
    const order = new Map(orderedIds.map((id, i) => [id, i + 1]));
    await undoable('Reordered project items', () =>
      patchAll(db.projectItems, orderedIds, l => ({ ...l, sortOrder: order.get(l.id)! }))
    );
  },

  async reorder(orderedIds: string[]): Promise<void> {
    const order = new Map(orderedIds.map((id, i) => [id, i + 1]));
    await undoable('Reordered projects', () =>
      patchAll(db.projects, orderedIds, p => ({ ...p, sortOrder: order.get(p.id)! }))
    );
  }
};

// ---------------------------------------------------------- collections

export const Collections = {
  async create(input: Partial<Collection> & { name: string }): Promise<Collection> {
    return undoable(`Created collection ${input.name}`, async () => {
      const collection: Collection = {
        ...input,
        id: newId('col'),
        slug: input.slug || slugify(input.name),
        sortOrder: (await db.collections.count()) + 1,
        createdAt: Date.now()
      };
      await db.collections.add(collection);
      return collection;
    });
  },

  async update(id: string, changes: Partial<Collection>): Promise<void> {
    await undoable('Edited collection', () => patchAll(db.collections, [id], c => ({ ...c, ...changes, id })));
  },

  /** Returns false, changing nothing, if the move would put a collection inside itself. */
  async move(id: string, parentId: string | undefined): Promise<boolean> {
    const all = await db.collections.toArray();
    if (id === parentId || (parentId && getDescendantIds(all, id).includes(parentId))) return false;
    await undoable('Moved collection', () => patchAll(db.collections, [id], c => ({ ...c, parentId })));
    return true;
  },

  async reorder(orderedIds: string[]): Promise<void> {
    const order = new Map(orderedIds.map((id, i) => [id, i + 1]));
    await undoable('Reordered collections', () =>
      patchAll(db.collections, orderedIds, c => ({ ...c, sortOrder: order.get(c.id)! }))
    );
  },

  /**
   * By default the contents and subcollections move up to the parent (or
   * Unsorted). Content is deleted only when `deleteContents` is passed.
   */
  async remove(id: string, options: { deleteContents?: boolean } = {}): Promise<void> {
    const target = await db.collections.get(id);
    if (!target) return;
    await undoable(`Deleted collection ${target.name}`, async () => {
      if (options.deleteContents) {
        const ids = [id, ...getDescendantIds(await db.collections.toArray(), id)];
        await removeItems(await db.items.where('collectionId').anyOf(ids).primaryKeys());
        await db.collections.bulkDelete(ids);
        return;
      }
      await absorb(id, target.parentId);
    });
  },

  async merge(sourceId: string, targetId: string): Promise<void> {
    if (sourceId === targetId) return;
    const all = await db.collections.toArray();
    const source = all.find(c => c.id === sourceId);
    const target = all.find(c => c.id === targetId);
    if (!source || !target) return;
    await undoable(`Merged ${source.name} into ${target.name}`, async () => {
      // Merging into a descendant would leave it parentless, so lift it first.
      if (getDescendantIds(all, sourceId).includes(targetId)) {
        await db.collections.put({ ...target, parentId: source.parentId });
      }
      await absorb(sourceId, targetId);
    });
  },

  /** Copies the folder itself. Items have one home, so its contents stay put. */
  async duplicate(id: string): Promise<void> {
    const c = await db.collections.get(id);
    if (!c) return;
    const { id: _id, createdAt: _createdAt, slug: _slug, isSystem: _isSystem, ...rest } = c;
    await this.create({ ...rest, name: `${c.name} copy` });
  }
};

/** Moves everything in a collection to another one, then removes it. */
async function absorb(id: string, targetId: string | undefined): Promise<void> {
  const items = await db.items.where('collectionId').equals(id).primaryKeys();
  await patchAll(db.items, items, item => ({ ...item, collectionId: targetId }));
  const children = await db.collections.where('parentId').equals(id).primaryKeys();
  await patchAll(db.collections, children.filter(c => c !== targetId), c => ({ ...c, parentId: targetId }));
  await db.collections.delete(id);
}
