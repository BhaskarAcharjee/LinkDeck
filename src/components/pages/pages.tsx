import { Download, FolderPlus, Library, MoreHorizontal, Pencil, Plus } from 'lucide-react';
import { useState } from 'react';
import { dropOnCollection, dropOnProject } from '../../app/actions';
import { useLibrary } from '../../app/library';
import { href } from '../../app/router';
import { attempt, COLLECTION_MIME, ITEMS_MIME, openDialog } from '../../app/ui';
import { Projects } from '../../core/repositories/LibraryRepository';
import type { Collection, Project } from '../../core/types';
import { buildTree, getBreadcrumb, getDescendantIds, type CollectionTreeNode } from '../../services/library/collectionTree';
import { AutosaveText } from '../common/fields';
import { CollectionGlyph, ProjectToken } from '../common/Glyph';
import { ItemBrowser } from '../items/ItemBrowser';
import { DesignPreview, ItemIcon } from '../items/parts';
import { moveCollection, openTargetMenu, useDrop } from '../layout/Sidebar';
import { Empty, Page, plural } from './Page';

/** For empty views. Elsewhere the header's Add button already files into the open view. */
function AddButton(props: { design?: boolean; type?: 'article'; label: string }) {
  const { label, ...defaults } = props;
  return (
    <button type="button" className="btn btn-primary" onClick={() => openDialog({ kind: 'add', defaults })}>
      <Plus size={16} /> {label}
    </button>
  );
}

export function LibraryPage() {
  const { items } = useLibrary();
  return (
    <Page title="All items">
      <ItemBrowser
        items={items}
        viewKey="library"
        filters={['type', 'project', 'collection', 'tag']}
        empty={<Empty title="Nothing saved yet">Add a link, or import a backup from Settings.</Empty>}
      />
    </Page>
  );
}

// ---------------------------------------------------------- collections

export function CollectionsPage() {
  const { collections, collectionCounts } = useLibrary();
  const { over, drop } = useDrop([COLLECTION_MIME], (_, id) => moveCollection(id, undefined));
  return (
    <Page
      title="Collections"
      lead="Every item lives in one collection. Drag a collection onto another to nest it."
      actions={
        <button type="button" className="btn btn-primary" onClick={() => openDialog({ kind: 'collection' })}>
          <FolderPlus size={16} /> New collection
        </button>
      }
    >
      <div {...drop} className={`gap-x-12 lg:columns-2 ${over ? 'drop-on rounded-lg' : ''}`}>
        {buildTree(collections).map(n => (
          <div key={n.collection.id} className="mb-6 break-inside-avoid border-t border-deck-border pt-1">
            <TreeRow node={n} />
          </div>
        ))}
        <div className="mb-6 break-inside-avoid border-t border-deck-border pt-1">
          <a href={href('collection', 'unsorted')} className="flex items-center gap-3 rounded-md py-2 pl-2 pr-10 hover:bg-deck-elevated">
            <CollectionGlyph icon="Inbox" size={18} />
            <span className="flex-1 font-semibold">Unsorted</span>
            <span className="text-[13px] tabular-nums text-deck-text-muted">{collectionCounts.get('unsorted') ?? 0}</span>
          </a>
        </div>
      </div>
    </Page>
  );
}

function TreeRow({ node }: { node: CollectionTreeNode }) {
  const { collectionCounts, items } = useLibrary();
  const c = node.collection;
  const { over, drop } = useDrop([ITEMS_MIME, COLLECTION_MIME], (type, data) =>
    type === ITEMS_MIME ? dropOnCollection(JSON.parse(data), c.id) : moveCollection(data, c.id)
  );
  const sample = items.filter(i => i.collectionId === c.id).slice(0, 5);
  return (
    <>
      <div
        {...drop}
        draggable
        onDragStart={e => {
          e.stopPropagation();
          e.dataTransfer.setData(COLLECTION_MIME, c.id);
        }}
        onContextMenu={e => openTargetMenu(e, 'collection', c.id)}
        className={`group flex items-center gap-1 rounded-md hover:bg-deck-elevated ${over ? 'drop-on' : ''}`}
        style={{ paddingLeft: 8 + node.depth * 22 }}
      >
        <a href={href('collection', c.id)} draggable={false} className="flex min-w-0 flex-1 items-center gap-3 py-2">
          <CollectionGlyph icon={c.icon} size={18} />
          <span className={`min-w-0 flex-1 truncate ${node.depth === 0 ? 'font-semibold' : ''}`}>{c.name}</span>
          <span className="hidden items-center gap-1.5 sm:flex">
            {sample.map(i => (
              <ItemIcon key={i.id} item={i} size="sm" />
            ))}
          </span>
          <span className="w-8 text-right text-[13px] tabular-nums text-deck-text-muted">{collectionCounts.get(c.id) ?? 0}</span>
        </a>
        <button type="button" className="icon-btn reveal" aria-label={`Actions for ${c.name}`} onClick={e => openTargetMenu(e, 'collection', c.id)}>
          <MoreHorizontal size={16} />
        </button>
      </div>
      {node.children.map(n => (
        <TreeRow key={n.collection.id} node={n} />
      ))}
    </>
  );
}

export function CollectionPage({ id }: { id: string }) {
  const lib = useLibrary();
  const [nested, setNested] = useState(false);
  const isUnsorted = id === 'unsorted';
  const collection = lib.collections.find(c => c.id === id);
  if (!collection && !isUnsorted) return <Missing what="collection" page="collections" />;

  const children = lib.collections.filter(c => c.parentId === id);
  const scope = new Set([id, ...(nested ? getDescendantIds(lib.collections, id) : [])]);
  const items = lib.items.filter(i => scope.has(i.collectionId ?? 'unsorted'));
  const crumbs = getBreadcrumb(lib.collections, id).slice(0, -1);

  return (
    <Page
      title={collection?.name ?? 'Unsorted'}
      lead={isUnsorted ? 'Items waiting for a collection. Select several to file them together.' : collection?.description}
      meta={
        !isUnsorted && (
          <nav aria-label="Breadcrumb" className="mb-1 flex flex-wrap items-center gap-1.5 text-[13px] text-deck-text-muted">
            <a href={href('collections')} className="hover:text-deck-text hover:underline">
              Collections
            </a>
            {crumbs.map(c => (
              <span key={c.id} className="flex items-center gap-1.5">
                <span aria-hidden>/</span>
                <a href={href('collection', c.id)} className="hover:text-deck-text hover:underline">
                  {c.name}
                </a>
              </span>
            ))}
          </nav>
        )
      }
      actions={
        <>
          {collection && (
            <button type="button" className="btn px-2.5" aria-label="Collection actions" onClick={e => openTargetMenu(e, 'collection', id)}>
              <MoreHorizontal size={16} />
            </button>
          )}
        </>
      }
    >
      {children.length > 0 && (
        <div className="mb-5 flex flex-wrap items-center gap-2">
          {children.map(c => (
            <Subfolder key={c.id} collection={c} />
          ))}
          <label className="ml-1 flex cursor-pointer items-center gap-2 text-[13px] text-deck-text-secondary">
            <input type="checkbox" className="h-4 w-4 accent-[rgb(var(--deck-accent))]" checked={nested} onChange={e => setNested(e.target.checked)} />
            Include items in subcollections
          </label>
        </div>
      )}
      <ItemBrowser
        items={items}
        viewKey={`collection:${id}`}
        filters={['type', 'project', 'tag']}
        empty={
          <Empty title={isUnsorted ? 'Everything is filed' : 'This collection is empty'}>
            {isUnsorted ? 'New links without a clear home will appear here.' : 'Add a link, or drag items onto it from another view.'}
          </Empty>
        }
      />
    </Page>
  );
}

function Subfolder({ collection: c }: { collection: Collection }) {
  const { collectionCounts } = useLibrary();
  const { over, drop } = useDrop([ITEMS_MIME, COLLECTION_MIME], (type, data) =>
    type === ITEMS_MIME ? dropOnCollection(JSON.parse(data), c.id) : moveCollection(data, c.id)
  );
  return (
    <a {...drop} href={href('collection', c.id)} onContextMenu={e => openTargetMenu(e, 'collection', c.id)} className={`btn ${over ? 'drop-on' : ''}`}>
      <CollectionGlyph icon={c.icon} />
      {c.name}
      <span className="text-[13px] font-normal tabular-nums text-deck-text-muted">{collectionCounts.get(c.id) ?? 0}</span>
    </a>
  );
}

function Missing({ what, page }: { what: string; page: 'collections' | 'projects' }) {
  return (
    <Page title={`This ${what} is gone`} lead="It may have been deleted. Undo brings back a recent deletion.">
      <a className="btn" href={href(page)}>
        Show all {page}
      </a>
    </Page>
  );
}

// ------------------------------------------------------------- projects

export function ProjectsPage() {
  const { projects } = useLibrary();
  return (
    <Page
      title="Projects"
      lead="A project gathers items from any collection without moving them. Deleting one never deletes its items."
      actions={
        <button type="button" className="btn btn-primary" onClick={() => openDialog({ kind: 'project' })}>
          <Plus size={16} /> New project
        </button>
      }
    >
      {projects.length === 0 ? (
        <Empty title="No projects yet">Create one for an app, a client or a topic, then add links from anywhere in your library.</Empty>
      ) : (
        <div className="grid gap-x-6 gap-y-8 [grid-template-columns:repeat(auto-fill,minmax(16.5rem,1fr))]">
          {projects.map(p => (
            <ProjectTile key={p.id} project={p} />
          ))}
        </div>
      )}
    </Page>
  );
}

/** Up to three design previews stand in for a cover until one is chosen. */
function ProjectCover({ project, className }: { project: Project; className: string }) {
  const { linksByProject, itemsById } = useLibrary();
  if (project.coverImage) {
    return <img src={project.coverImage} alt="" referrerPolicy="no-referrer" className={`w-full object-cover ${className}`} />;
  }
  const designs = (linksByProject.get(project.id) ?? []).flatMap(l => {
    const item = itemsById.get(l.itemId);
    return item?.design ? [item] : [];
  });
  return (
    <div className={`flex w-full items-center justify-center gap-px overflow-hidden ${className}`} style={{ backgroundColor: `${project.color}26` }}>
      {designs.length > 0 ? (
        designs.slice(0, 3).map(i => <DesignPreview key={i.id} item={i} fill />)
      ) : (
        <ProjectToken project={project} size={44} />
      )}
    </div>
  );
}

function ProjectTile({ project: p }: { project: Project }) {
  const { linksByProject } = useLibrary();
  const { over, drop } = useDrop([ITEMS_MIME], (_, data) => dropOnProject(JSON.parse(data), p.id));
  return (
    <div {...drop} onContextMenu={e => openTargetMenu(e, 'project', p.id)} className={`group relative rounded-lg ${over ? 'drop-on' : ''}`}>
      <a href={href('project', p.id)} className="block">
        <ProjectCover project={p} className="h-36 rounded-lg" />
        <span className="mt-3 flex items-center gap-2.5 pr-9">
          <ProjectToken project={p} size={28} />
          <span className="min-w-0">
            <span className="block truncate font-semibold group-hover:underline">{p.name}</span>
            <span className="block truncate text-[13px] text-deck-text-muted">
              {plural(linksByProject.get(p.id)?.length ?? 0, 'item')}
              {p.description && ` · ${p.description}`}
            </span>
          </span>
        </span>
      </a>
      <button type="button" className="icon-btn reveal absolute bottom-1 right-0" aria-label={`Actions for ${p.name}`} onClick={e => openTargetMenu(e, 'project', p.id)}>
        <MoreHorizontal size={16} />
      </button>
    </div>
  );
}

export function ProjectPage({ id }: { id: string }) {
  const lib = useLibrary();
  const project = lib.projectsById.get(id);
  if (!project) return <Missing what="project" page="projects" />;
  const links = lib.linksByProject.get(id) ?? [];
  const items = links.flatMap(l => lib.itemsById.get(l.itemId) ?? []);
  return (
    <>
      {project.coverImage && <ProjectCover project={project} className="h-36 sm:h-52" />}
      <Page
        icon={<ProjectToken project={project} size={52} />}
        title={project.name}
        lead={project.description || plural(items.length, 'item')}
        meta={
          <a href={href('projects')} className="text-[13px] text-deck-text-muted hover:text-deck-text hover:underline">
            Projects
          </a>
        }
        actions={
          <>
            <button type="button" className="btn px-2.5" aria-label="Edit project" title="Edit project" onClick={() => openDialog({ kind: 'project', id })}>
              <Pencil size={16} />
            </button>
            <button
              type="button"
              className="btn px-2.5"
              aria-label="Export project"
              title="Export project"
              onClick={() => openDialog({ kind: 'transfer', tab: 'export', scope: { type: 'project', projectId: id } })}
            >
              <Download size={16} />
            </button>
            <button type="button" className="btn" onClick={() => openDialog({ kind: 'add-existing', projectId: id })}>
              <Library size={16} /> Add from library
            </button>
          </>
        }
      >
        <details className="mb-6 max-w-3xl" open={!!project.notes}>
          <summary className="w-fit cursor-pointer text-[13px] font-medium text-deck-text-secondary hover:text-deck-text">Project notes</summary>
          <AutosaveText
            multiline
            className="mt-2"
            aria-label="Project notes"
            placeholder="Decisions, account names, next steps. Saved when you click away."
            value={project.notes ?? ''}
            onSave={notes => attempt(Projects.update(id, { notes: notes || undefined }))}
          />
        </details>
        <ItemBrowser
          items={items}
          viewKey={`project:${id}`}
          projectId={id}
          defaultSort="manual"
          filters={['type', 'collection', 'tag']}
          empty={
            <Empty title="No items yet">Add links from your library, or drag them onto this project in the sidebar. They stay in their own collections.</Empty>
          }
        />
      </Page>
    </>
  );
}

// ---------------------------------------------------- focused libraries

export function DesignPage() {
  const { items } = useLibrary();
  const add = <AddButton design label="Add reference" />;
  return (
    <Page title="Design references" lead="Bookmarks saved for how they look. Each one also lives in a collection and can belong to projects.">
      <ItemBrowser
        items={items.filter(i => i.design)}
        viewKey="design"
        mode="design"
        filters={['platform', 'project', 'collection', 'tag']}
        empty={
          <Empty title="Save your first reference" action={add}>
            Paste a Dribbble, Behance or Figma Community link. Any other page works too.
          </Empty>
        }
      />
    </Page>
  );
}

export function ArticlesPage() {
  const { items } = useLibrary();
  const add = <AddButton type="article" label="Add article" />;
  return (
    <Page title="Articles">
      <div className="max-w-4xl">
        <ItemBrowser
          items={items.filter(i => i.type === 'article')}
          viewKey="articles"
          mode="article"
          filters={['status', 'project', 'collection', 'tag']}
          empty={
            <Empty title="Nothing to read yet" action={add}>
              Save something to read later and it waits here as unread.
            </Empty>
          }
        />
      </div>
    </Page>
  );
}
