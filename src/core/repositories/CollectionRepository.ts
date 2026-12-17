import { db } from '../db/database';
import type { Collection } from '../types';

export interface CollectionTreeNode {
  collection: Collection;
  children: CollectionTreeNode[];
  depth: number;
}

export class CollectionRepository {
  static async getAll(): Promise<Collection[]> {
    return db.collections.orderBy('sortOrder').toArray();
  }

  static async getById(id: string): Promise<Collection | undefined> {
    return db.collections.get(id);
  }

  static async create(collection: Omit<Collection, 'id' | 'createdAt'>): Promise<Collection> {
    const id = 'col_' + Math.random().toString(36).substring(2, 9) + '_' + Date.now().toString(36);
    const newCollection: Collection = {
      ...collection,
      id,
      createdAt: Date.now()
    };
    await db.collections.add(newCollection);
    return newCollection;
  }

  static async update(id: string, updates: Partial<Collection>): Promise<void> {
    await db.collections.update(id, updates);
  }

  /**
   * Safe delete:
   * - By default (deleteContents = false), moves child folders to this folder's parentId (or root)
   *   and moves contained bookmarks/articles to this folder's parentId (or Unsorted / undefined).
   * - If deleteContents = true, deletes bookmarks in this folder (and optionally descendants).
   */
  static async safeDelete(id: string, deleteContents = false): Promise<void> {
    await db.transaction('rw', [db.collections, db.bookmarks, db.articles], async () => {
      const targetCol = await db.collections.get(id);
      const fallbackParentId = targetCol?.parentId;

      const allCollections = await db.collections.toArray();
      const directChildren = allCollections.filter(c => c.parentId === id);

      if (deleteContents) {
        const descendantIds = [id, ...this.getDescendantIds(allCollections, id)];
        for (const colId of descendantIds) {
          const bms = await db.bookmarks.where('collectionId').equals(colId).toArray();
          for (const bm of bms) {
            await db.bookmarks.delete(bm.id);
          }
          const arts = await db.articles.where('collectionId').equals(colId).toArray();
          for (const art of arts) {
            await db.articles.update(art.id, { collectionId: undefined });
          }
          await db.collections.delete(colId);
        }
      } else {
        // Reparent direct children to fallbackParentId
        for (const child of directChildren) {
          await db.collections.update(child.id, { parentId: fallbackParentId });
        }
        // Move bookmarks to fallbackParentId (or undefined = Unsorted)
        const associatedBookmarks = await db.bookmarks.where('collectionId').equals(id).toArray();
        for (const bm of associatedBookmarks) {
          await db.bookmarks.update(bm.id, { collectionId: fallbackParentId });
        }
        // Move articles to fallbackParentId
        const associatedArticles = await db.articles.where('collectionId').equals(id).toArray();
        for (const art of associatedArticles) {
          await db.articles.update(art.id, { collectionId: fallbackParentId });
        }
        await db.collections.delete(id);
      }
    });
  }

  static async delete(id: string): Promise<void> {
    return this.safeDelete(id, false);
  }

  static async move(id: string, newParentId?: string): Promise<boolean> {
    if (id === newParentId) return false;
    const all = await db.collections.toArray();
    if (newParentId) {
      const descendants = this.getDescendantIds(all, id);
      if (descendants.includes(newParentId)) {
        return false; // Prevent circular nesting
      }
    }
    await db.collections.update(id, { parentId: newParentId || undefined });
    return true;
  }

  static async merge(sourceId: string, targetId: string): Promise<void> {
    if (sourceId === targetId) return;
    await db.transaction('rw', [db.collections, db.bookmarks, db.articles], async () => {
      const sourceBookmarks = await db.bookmarks.where('collectionId').equals(sourceId).toArray();
      for (const bm of sourceBookmarks) {
        await db.bookmarks.update(bm.id, { collectionId: targetId });
      }
      const sourceArticles = await db.articles.where('collectionId').equals(sourceId).toArray();
      for (const art of sourceArticles) {
        await db.articles.update(art.id, { collectionId: targetId });
      }
      const children = await db.collections.where('parentId').equals(sourceId).toArray();
      for (const child of children) {
        await db.collections.update(child.id, { parentId: targetId });
      }
      await db.collections.delete(sourceId);
    });
  }

  static async duplicate(id: string): Promise<Collection | undefined> {
    const col = await db.collections.get(id);
    if (!col) return undefined;
    const count = await db.collections.count();
    return this.create({
      name: `${col.name} (Copy)`,
      slug: `${col.slug}-copy`,
      icon: col.icon,
      color: col.color,
      description: col.description,
      parentId: col.parentId,
      isSystem: false,
      sortOrder: count + 1
    });
  }

  static async reorder(orderedIds: string[]): Promise<void> {
    await db.transaction('rw', db.collections, async () => {
      for (let i = 0; i < orderedIds.length; i++) {
        await db.collections.update(orderedIds[i], { sortOrder: i + 1 });
      }
    });
  }

  /**
   * Pure tree utilities for hierarchical collections
   */
  static buildTree(collections: Collection[]): CollectionTreeNode[] {
    const byId = new Map(collections.map(c => [c.id, c]));
    const childrenMap = new Map<string, Collection[]>();

    for (const c of collections) {
      const parentKey = c.parentId && byId.has(c.parentId) && c.parentId !== c.id ? c.parentId : '__root__';
      if (!childrenMap.has(parentKey)) childrenMap.set(parentKey, []);
      childrenMap.get(parentKey)!.push(c);
    }

    const sortFn = (a: Collection, b: Collection) => (a.sortOrder || 0) - (b.sortOrder || 0) || a.name.localeCompare(b.name);
    const visited = new Set<string>();

    const buildNodes = (parentKey: string, depth: number): CollectionTreeNode[] => {
      const list = [...(childrenMap.get(parentKey) || [])].sort(sortFn);
      return list
        .filter(c => !visited.has(c.id))
        .map(c => {
          visited.add(c.id);
          return {
            collection: c,
            depth,
            children: buildNodes(c.id, depth + 1)
          };
        });
    };

    return buildNodes('__root__', 0);
  }

  static getDescendantIds(collections: Collection[], rootId: string): string[] {
    const result: string[] = [];
    const visited = new Set<string>([rootId]);
    const queue = [rootId];

    while (queue.length > 0) {
      const curr = queue.shift()!;
      for (const c of collections) {
        if (c.parentId === curr && !visited.has(c.id)) {
          visited.add(c.id);
          result.push(c.id);
          queue.push(c.id);
        }
      }
    }
    return result;
  }

  static getBreadcrumb(collections: Collection[], targetId?: string): Collection[] {
    if (!targetId) return [];
    const byId = new Map(collections.map(c => [c.id, c]));
    const chain: Collection[] = [];
    const seen = new Set<string>();
    let curr = byId.get(targetId);

    while (curr && !seen.has(curr.id)) {
      seen.add(curr.id);
      chain.unshift(curr);
      curr = curr.parentId ? byId.get(curr.parentId) : undefined;
    }
    return chain;
  }

  static getFullPathName(collections: Collection[], targetId?: string): string {
    const chain = this.getBreadcrumb(collections, targetId);
    return chain.map(c => c.name).join(' / ');
  }

  /**
   * Idempotently finds or creates a nested collection hierarchy (e.g. ['Development Resources', 'Android Development'])
   */
  static async findOrCreatePath(pathSegments: string[]): Promise<Collection | undefined> {
    const cleaned = pathSegments.map(s => s.trim()).filter(Boolean);
    if (cleaned.length === 0) return undefined;

    let all = await this.getAll();
    let parentId: string | undefined = undefined;
    let currentCol: Collection | undefined = undefined;

    for (const seg of cleaned) {
      const lower = seg.toLowerCase();
      const match = all.find(
        c => (c.parentId || undefined) === parentId && c.name.toLowerCase() === lower
      );
      if (match) {
        currentCol = match;
        parentId = match.id;
      } else {
        currentCol = await this.create({
          name: seg,
          slug: seg.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
          parentId,
          sortOrder: all.length + 1
        });
        all = [...all, currentCol];
        parentId = currentCol.id;
      }
    }

    return currentCol;
  }
}
