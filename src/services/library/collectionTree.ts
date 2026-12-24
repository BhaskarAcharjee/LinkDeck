import type { Collection } from '../../core/types';

export interface CollectionTreeNode {
  collection: Collection;
  children: CollectionTreeNode[];
  depth: number;
}

const bySortOrder = (a: Collection, b: Collection) =>
  (a.sortOrder || 0) - (b.sortOrder || 0) || a.name.localeCompare(b.name);

/** Collections whose parent is missing, or that sit in a loop, surface at the root. */
export function buildTree(collections: Collection[]): CollectionTreeNode[] {
  const ids = new Set(collections.map(c => c.id));
  const childrenOf = new Map<string, Collection[]>();
  for (const c of collections) {
    const key = c.parentId && ids.has(c.parentId) && c.parentId !== c.id ? c.parentId : '';
    childrenOf.set(key, [...(childrenOf.get(key) || []), c]);
  }
  const visited = new Set<string>();
  const build = (list: Collection[], depth: number): CollectionTreeNode[] =>
    [...list].sort(bySortOrder).flatMap(collection => {
      if (visited.has(collection.id)) return [];
      visited.add(collection.id);
      return [{ collection, depth, children: build(childrenOf.get(collection.id) || [], depth + 1) }];
    });
  const tree = build(childrenOf.get('') || [], 0);
  for (const c of collections) {
    if (!visited.has(c.id)) tree.push(...build([c], 0));
  }
  return tree;
}

export function flattenTree(nodes: CollectionTreeNode[]): CollectionTreeNode[] {
  return nodes.flatMap(n => [n, ...flattenTree(n.children)]);
}

export function getDescendantIds(collections: Collection[], rootId: string): string[] {
  const seen = new Set([rootId]);
  const queue = [rootId];
  const result: string[] = [];
  while (queue.length > 0) {
    const current = queue.shift();
    for (const c of collections) {
      if (c.parentId === current && !seen.has(c.id)) {
        seen.add(c.id);
        result.push(c.id);
        queue.push(c.id);
      }
    }
  }
  return result;
}

/** From the root down to the target, inclusive. */
export function getBreadcrumb(collections: Collection[], targetId?: string): Collection[] {
  const byId = new Map(collections.map(c => [c.id, c]));
  const chain: Collection[] = [];
  const seen = new Set<string>();
  let current = targetId ? byId.get(targetId) : undefined;
  while (current && !seen.has(current.id)) {
    seen.add(current.id);
    chain.unshift(current);
    current = current.parentId ? byId.get(current.parentId) : undefined;
  }
  return chain;
}

export function getPathName(collections: Collection[], targetId?: string): string {
  return getBreadcrumb(collections, targetId)
    .map(c => c.name)
    .join(' / ');
}

export function withAncestors(collections: Collection[], ids: Iterable<string>): Collection[] {
  const keep = new Set<string>();
  for (const id of ids) getBreadcrumb(collections, id).forEach(c => keep.add(c.id));
  return collections.filter(c => keep.has(c.id));
}

/** Parents always come before their children. */
export function parentsFirst(collections: Collection[]): Collection[] {
  return flattenTree(buildTree(collections)).map(n => n.collection);
}
