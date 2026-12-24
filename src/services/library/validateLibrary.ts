import type { LibraryData } from '../../core/types';
import { getBreadcrumb } from './collectionTree';

const TYPES = new Set(['quick_link', 'bookmark', 'article']);

/** Returns every broken rule of the library model, or an empty list. */
export function validateLibrary(data: LibraryData): string[] {
  const problems: string[] = [];
  const unique = (label: string, ids: string[]) => {
    const seen = new Set<string>();
    for (const id of ids) {
      if (seen.has(id)) problems.push(`${label} id ${id} is used twice`);
      seen.add(id);
    }
    return seen;
  };

  const itemIds = unique('Item', data.items.map(i => i.id));
  const collectionIds = unique('Collection', data.collections.map(c => c.id));
  const projectIds = unique('Project', data.projects.map(p => p.id));
  unique('Association', data.projectItems.map(l => l.id));
  unique('Association pair', data.projectItems.map(l => `${l.projectId}::${l.itemId}`));

  for (const item of data.items) {
    if (!TYPES.has(item.type)) problems.push(`Item ${item.id} has unknown type ${item.type}`);
    if (!item.url) problems.push(`Item ${item.id} has no URL`);
    if (!item.urlKey) problems.push(`Item ${item.id} has no URL key`);
    if (item.collectionId && !collectionIds.has(item.collectionId)) {
      problems.push(`Item ${item.id} points at missing collection ${item.collectionId}`);
    }
  }
  for (const c of data.collections) {
    if (!c.parentId) continue;
    if (!collectionIds.has(c.parentId)) problems.push(`Collection ${c.id} has missing parent ${c.parentId}`);
    else if (getBreadcrumb(data.collections, c.id)[0]?.parentId) problems.push(`Collection ${c.id} is in a loop`);
  }
  for (const link of data.projectItems) {
    if (!itemIds.has(link.itemId)) problems.push(`Association ${link.id} points at missing item ${link.itemId}`);
    if (!projectIds.has(link.projectId)) problems.push(`Association ${link.id} points at missing project ${link.projectId}`);
  }
  for (const preview of data.previews) {
    if (!itemIds.has(preview.id)) problems.push(`Preview ${preview.id} has no item`);
  }
  return problems;
}
