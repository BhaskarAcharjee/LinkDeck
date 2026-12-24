# LinkDeck

A local-first home for your links. Everything is stored in your browser (IndexedDB). There is no account, server or tracking.

## How it is organised

- **Collections** say where a link lives. Every link has one collection, and collections can be nested. Links without one appear under Unsorted.
- **Projects** say what a link is for. A project points at links from any collection, so one link can belong to many projects without being copied. Deleting a project never deletes its links.
- **Three types** of link: Quick Links (launcher tiles), Bookmarks and Articles (with a reading status).
- **Design references** are bookmarks with a preview image, platform and creator, shown in a gallery.

Each link is one record. Changing its type, moving it or adding it to a project keeps its identity, notes, tags and history.

## Run it

Needs Node 20 or later.

```sh
npm install
npm run dev       # local app
npm test          # all tests; "npm test database" runs one file
npm run build     # static site in dist/
npm run preview   # serve dist/ locally
```

## Preview images

Previews are saved once in the browser and are not fetched again.

- **`npm run dev` and `npm run preview`** include a small helper on your own machine that reads a page's public title and share image. It follows `robots.txt`, makes at most one request per second to a site, and refuses private network addresses.
- **A hosted static build** has no helper. Figma Community links still work, because Figma offers a public endpoint.
- **Dribbble and Behance** block automated requests, and LinkDeck does not work around that. Use the "Save to LinkDeck" bookmarklet from Settings on the page itself, or paste, drop or choose an image in the link's details.

## Backup

Your library exists only in this browser until you export it.

- **JSON** keeps everything: links, collection tree, projects, notes, previews, order and settings. Older LinkDeck backups are converted on import.
- **HTML** opens in any browser and keeps the folder tree.
- **Snapshots** are saved in the browser before every import, restore or clear.

Importing the same file twice adds nothing. The import screen shows what will change before you confirm.

Keep personal exports in `local-data/`, which git ignores.

## Code map

| Path | Purpose |
| --- | --- |
| `src/core/db/database.ts` | Dexie schema and the upgrade from version 3 |
| `src/core/repositories/LibraryRepository.ts` | All writes to items, collections and projects, with undo |
| `src/services/library/` | Merging, validation, tree and type conversion, without a database |
| `src/services/import-export/` | JSON and HTML formats, snapshots |
| `src/services/organization/` | Suggestions for new links |
| `src/app/` | Routing, UI state and shared actions |
| `src/components/` | Pages, dialogs and item views |
| `server/previewPlugin.ts` | The local preview helper |
