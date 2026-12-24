import 'fake-indexeddb/auto';
import { buildItem } from '../src/services/library/itemFactory.ts';

export const item = (id, url, extra = {}) => ({
  ...buildItem({ type: 'bookmark', title: id, url, id, createdAt: 1000, sortOrder: 1, ...extra }),
  updatedAt: 1000
});
export const collection = (id, name, parentId, sortOrder = 1) => ({ id, name, slug: id, parentId, sortOrder, createdAt: 1 });
export const project = (id, name) => ({ id, name, slug: name.toLowerCase(), color: '#EC4899', tags: [], sortOrder: 1, createdAt: 1, updatedAt: 1 });
export const link = (id, projectId, itemId, extra = {}) => ({ id, projectId, itemId, purpose: 'documentation', isPinned: false, sortOrder: 1, createdAt: 1, ...extra });
export const library = (data = {}) => ({ items: [], collections: [], projects: [], projectItems: [], accountProfiles: [], previews: [], ...data });
/** What a JSON file would hold: undefined fields disappear. */
export const plain = value => JSON.parse(JSON.stringify(value));
export const byId = rows => [...rows].sort((a, b) => a.id.localeCompare(b.id));
