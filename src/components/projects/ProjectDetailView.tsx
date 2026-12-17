import React, { useState, useMemo } from 'react';
import {
  ArrowLeft,
  Plus,
  Edit2,
  Trash2,
  Layers,
  Code,
  Server,
  BarChart,
  Coins,
  Send,
  Palette,
  Globe,
  BookOpen,
  Folder,
  Pin,
  Unlink,
  Link2,
  Download,
  LayoutGrid,
  LayoutList,
  Search,
  ExternalLink
} from 'lucide-react';
import type {
  Project,
  Bookmark,
  AccountProfile,
  Collection,
  ProjectPurpose,
  ProjectResourceLink
} from '../../core/types';
import { BookmarkCard } from '../bookmarks/BookmarkCard';
import { AccountBadge } from '../common/AccountBadge';
import { StageBadge } from '../common/StageBadge';
import { ServiceIcon } from '../common/ServiceIcon';
import { normalizeProjectPurpose } from '../../core/repositories/ProjectResourceRepository';

interface ProjectDetailViewProps {
  project: Project;
  bookmarks: Bookmark[];
  projectResources?: ProjectResourceLink[];
  accounts: AccountProfile[];
  collections: Collection[];
  onBack: () => void;
  onEditProject: (project: Project) => void;
  onDeleteProject: (projectId: string) => void;
  onExportProject?: (project: Project) => void;
  onNewBookmarkForProject: (projectId: string, defaultPurpose?: ProjectPurpose) => void;
  onLinkExistingBookmark?: (bookmarkId: string, projectId: string, purpose: ProjectPurpose) => Promise<void>;
  onUnlinkBookmark?: (projectId: string, bookmarkId: string) => Promise<void>;
  onTogglePinLink?: (linkId: string) => Promise<void>;
  onEditBookmark: (bookmark: Bookmark) => void;
  onDeleteBookmark: (bookmarkId: string) => void;
  onRequestAccountPick: (bookmark: Bookmark) => void;
  onOpenBookmark: (bookmark: Bookmark, account?: AccountProfile) => void;
  onBookmarkContextMenu?: (e: React.MouseEvent, bookmark: Bookmark) => void;
}

const PURPOSES: { id: ProjectPurpose | 'all'; label: string; icon: React.ElementType }[] = [
  { id: 'all', label: 'All Resources', icon: Layers },
  { id: 'development', label: 'Development', icon: Code },
  { id: 'backend', label: 'Backend', icon: Server },
  { id: 'publishing', label: 'Publishing', icon: Send },
  { id: 'analytics', label: 'Analytics', icon: BarChart },
  { id: 'monetization', label: 'Monetization', icon: Coins },
  { id: 'design', label: 'Design', icon: Palette },
  { id: 'website', label: 'Website', icon: Globe },
  { id: 'documentation', label: 'Docs', icon: BookOpen },
  { id: 'other', label: 'Other', icon: Folder }
];

export const ProjectDetailView: React.FC<ProjectDetailViewProps> = ({
  project,
  bookmarks,
  projectResources = [],
  accounts,
  collections,
  onBack,
  onEditProject,
  onDeleteProject,
  onExportProject,
  onNewBookmarkForProject,
  onLinkExistingBookmark,
  onUnlinkBookmark,
  onTogglePinLink,
  onEditBookmark,
  onDeleteBookmark,
  onRequestAccountPick,
  onOpenBookmark,
  onBookmarkContextMenu
}) => {
  const [selectedPurpose, setSelectedPurpose] = useState<ProjectPurpose | 'all'>('all');
  const [viewMode, setViewMode] = useState<'dashboard' | 'grid'>('dashboard');
  const [showLinkPicker, setShowLinkPicker] = useState(false);
  const [linkSearch, setLinkSearch] = useState('');
  const [linkPurpose, setLinkPurpose] = useState<ProjectPurpose>('development');

  const collectionsMap = new Map(collections.map(c => [c.id, c]));
  const accountsMap = new Map(accounts.map(a => [a.id, a]));
  const bookmarksMap = new Map(bookmarks.map(b => [b.id, b]));

  const defaultAccount = project.defaultAccountProfileId
    ? accountsMap.get(project.defaultAccountProfileId)
    : undefined;

  const projectItems = useMemo(() => {
    const links = projectResources.filter(pr => pr.projectId === project.id);
    const seen = new Set<string>();
    const combined: Array<{ bookmark: Bookmark; link?: ProjectResourceLink; purpose: ProjectPurpose }> = [];

    for (const link of links) {
      const bm = bookmarksMap.get(link.bookmarkId);
      if (bm && !bm.isArchived) {
        seen.add(bm.id);
        combined.push({
          bookmark: bm,
          link,
          purpose: normalizeProjectPurpose(link.purpose)
        });
      }
    }

    for (const bm of bookmarks) {
      if (bm.projectId === project.id && !bm.isArchived && !seen.has(bm.id)) {
        seen.add(bm.id);
        combined.push({
          bookmark: bm,
          purpose: normalizeProjectPurpose(bm.projectStage)
        });
      }
    }

    return combined.sort((a, b) => {
      const pinA = a.link?.isPinned || a.bookmark.isPinned ? 1 : 0;
      const pinB = b.link?.isPinned || b.bookmark.isPinned ? 1 : 0;
      if (pinA !== pinB) return pinB - pinA;
      return (a.link?.sortOrder || a.bookmark.sortOrder) - (b.link?.sortOrder || b.bookmark.sortOrder);
    });
  }, [project.id, projectResources, bookmarks]);

  const linkedIds = new Set(projectItems.map(i => i.bookmark.id));

  const filteredItems = useMemo(() => {
    if (selectedPurpose === 'all') return projectItems;
    return projectItems.filter(i => i.purpose === selectedPurpose);
  }, [projectItems, selectedPurpose]);

  const pinnedItems = useMemo(
    () => filteredItems.filter(i => i.link?.isPinned || i.bookmark.isPinned),
    [filteredItems]
  );

  const groupedSections = useMemo(() => {
    const sections: Array<{ purpose: ProjectPurpose; label: string; items: typeof filteredItems }> = [];
    for (const p of PURPOSES) {
      if (p.id === 'all') continue;
      const items = filteredItems.filter(i => i.purpose === p.id);
      if (items.length > 0) {
        sections.push({ purpose: p.id, label: p.label, items });
      }
    }
    return sections;
  }, [filteredItems]);

  const linkableCandidates = useMemo(() => {
    const q = linkSearch.trim().toLowerCase();
    return bookmarks
      .filter(b => !b.isArchived && !linkedIds.has(b.id))
      .filter(b => !q || b.title.toLowerCase().includes(q) || b.domain.toLowerCase().includes(q) || b.url.toLowerCase().includes(q))
      .slice(0, 12);
  }, [bookmarks, linkedIds, linkSearch]);

  return (
    <div className="space-y-6 pb-12">
      {/* Project Header Banner */}
      <div className="p-6 rounded-2xl bg-deck-card border border-deck-border relative overflow-hidden shadow-sm">
        <div
          className="absolute -top-24 -right-24 w-64 h-64 rounded-full blur-3xl opacity-15 pointer-events-none"
          style={{ backgroundColor: project.color }}
        />

        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-2">
            <button
              onClick={onBack}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-deck-text-muted hover:text-deck-accent transition mb-1"
            >
              <ArrowLeft size={14} />
              <span>All Projects</span>
            </button>

            <div className="flex items-center gap-3">
              <div
                className="w-12 h-12 rounded-xl flex items-center justify-center font-bold text-white text-xl shadow-md ring-1 ring-white/10"
                style={{ backgroundColor: project.color }}
              >
                <Layers size={24} />
              </div>

              <div>
                <div className="flex items-center gap-2.5 flex-wrap">
                  <h2 className="text-2xl font-bold text-deck-text tracking-tight">
                    {project.name}
                  </h2>
                  {defaultAccount && (
                    <span className="flex items-center gap-1 text-xs text-deck-text-muted">
                      Default: <AccountBadge account={defaultAccount} size="sm" showName />
                    </span>
                  )}
                </div>
                {project.description && (
                  <p className="text-xs text-deck-text-secondary mt-0.5 max-w-xl">
                    {project.description}
                  </p>
                )}
              </div>
            </div>

            {project.tags.length > 0 && (
              <div className="flex flex-wrap gap-1.5 pt-1">
                {project.tags.map(t => (
                  <span
                    key={t}
                    className="text-[11px] font-mono px-2 py-0.5 rounded-md bg-deck-elevated border border-deck-border text-deck-text-muted"
                  >
                    #{t}
                  </span>
                ))}
              </div>
            )}
          </div>

          <div className="flex items-center gap-2 shrink-0 flex-wrap">
            {onLinkExistingBookmark && (
              <button
                onClick={() => setShowLinkPicker(prev => !prev)}
                className="px-3 py-2 rounded-xl bg-deck-elevated border border-deck-border hover:border-deck-accent text-xs font-semibold text-deck-text flex items-center gap-1.5 transition"
              >
                <Link2 size={14} />
                <span>Link Existing</span>
              </button>
            )}

            <button
              onClick={() =>
                onNewBookmarkForProject(
                  project.id,
                  selectedPurpose !== 'all' ? selectedPurpose : 'development'
                )
              }
              className="px-3.5 py-2 rounded-xl bg-deck-accent hover:opacity-90 text-white font-semibold text-xs flex items-center gap-1.5 shadow-sm transition"
            >
              <Plus size={14} />
              <span>Add Resource</span>
            </button>

            {onExportProject && (
              <button
                onClick={() => onExportProject(project)}
                className="p-2 rounded-xl bg-deck-elevated border border-deck-border text-deck-text-secondary hover:text-deck-accent transition"
                title={`Export ${project.name}`}
              >
                <Download size={15} />
              </button>
            )}

            <button
              onClick={() => onEditProject(project)}
              className="p-2 rounded-xl bg-deck-elevated border border-deck-border text-deck-text-secondary hover:text-deck-text transition"
              title="Edit Project"
            >
              <Edit2 size={15} />
            </button>

            <button
              onClick={() => {
                if (confirm(`Delete project "${project.name}"? Underlying bookmarks will remain safely in your library.`)) {
                  onDeleteProject(project.id);
                  onBack();
                }
              }}
              className="p-2 rounded-xl bg-deck-elevated border border-deck-border text-deck-text-muted hover:text-rose-400 hover:border-rose-500/40 transition"
              title="Delete Project"
            >
              <Trash2 size={15} />
            </button>
          </div>
        </div>
      </div>

      {/* Inline Link Existing Bookmark Picker (Multi-Project Reference without Duplication) */}
      {showLinkPicker && onLinkExistingBookmark && (
        <div className="p-4 rounded-2xl bg-deck-card border border-deck-accent/40 shadow-sm space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h3 className="text-xs font-bold text-deck-text flex items-center gap-1.5">
                <Link2 size={13} className="text-deck-accent" />
                <span>Reference Existing Bookmark in {project.name}</span>
              </h3>
              <p className="text-[11px] text-deck-text-muted">
                Links the existing record without creating a duplicate bookmark.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-[11px] text-deck-text-muted">Group:</span>
              <select
                value={linkPurpose}
                onChange={e => setLinkPurpose(e.target.value as ProjectPurpose)}
                className="bg-deck-elevated border border-deck-border rounded-lg px-2.5 py-1 text-xs text-deck-text outline-none"
              >
                {PURPOSES.filter(p => p.id !== 'all').map(p => (
                  <option key={p.id} value={p.id}>{p.label}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="relative">
            <Search size={13} className="absolute left-3 top-2.5 text-deck-text-muted" />
            <input
              type="text"
              value={linkSearch}
              onChange={e => setLinkSearch(e.target.value)}
              placeholder="Search existing bookmarks by title, domain, or URL..."
              className="w-full bg-deck-elevated border border-deck-border focus:border-deck-accent rounded-xl pl-8 pr-3 py-2 text-xs text-deck-text outline-none"
            />
          </div>

          <div className="max-h-52 overflow-y-auto divide-y divide-deck-border rounded-xl border border-deck-border bg-deck-elevated/40">
            {linkableCandidates.length === 0 ? (
              <div className="p-3 text-center text-xs text-deck-text-muted">
                No matching unlinked bookmarks found.
              </div>
            ) : (
              linkableCandidates.map(bm => (
                <div key={bm.id} className="flex items-center justify-between gap-2 px-3 py-2 hover:bg-deck-elevated transition">
                  <div className="flex items-center gap-2 min-w-0">
                    <ServiceIcon url={bm.url} customFavicon={bm.favicon} size={14} />
                    <div className="min-w-0">
                      <div className="text-xs font-medium text-deck-text truncate">{bm.title}</div>
                      <div className="text-[10px] text-deck-text-muted truncate">{bm.domain}</div>
                    </div>
                  </div>
                  <button
                    onClick={() => onLinkExistingBookmark(bm.id, project.id, linkPurpose)}
                    className="px-2.5 py-1 rounded-lg bg-deck-accent/15 hover:bg-deck-accent text-deck-accent hover:text-white text-[11px] font-semibold shrink-0 transition"
                  >
                    + Link
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* Purpose Filter Pills + View Mode Toggle */}
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 flex-1">
          {PURPOSES.map(p => {
            const Icon = p.icon;
            const count =
              p.id === 'all'
                ? projectItems.length
                : projectItems.filter(i => i.purpose === p.id).length;

            if (p.id !== 'all' && count === 0) return null;

            const isSelected = selectedPurpose === p.id;

            return (
              <button
                key={p.id}
                onClick={() => setSelectedPurpose(p.id)}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition shrink-0 ${
                  isSelected
                    ? 'bg-deck-accent/15 text-deck-accent border border-deck-accent/40'
                    : 'bg-deck-card border border-deck-border text-deck-text-secondary hover:text-deck-text'
                }`}
              >
                <Icon size={13} />
                <span>{p.label}</span>
                <span
                  className={`text-[10px] font-mono px-1.5 rounded-full ${
                    isSelected ? 'bg-deck-accent text-white' : 'bg-deck-elevated text-deck-text-muted'
                  }`}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-1 p-1 rounded-xl bg-deck-card border border-deck-border shrink-0">
          <button
            onClick={() => setViewMode('dashboard')}
            className={`p-1.5 rounded-lg transition ${
              viewMode === 'dashboard' ? 'bg-deck-accent text-white' : 'text-deck-text-muted hover:text-deck-text'
            }`}
            title="Grouped Dashboard"
          >
            <LayoutList size={14} />
          </button>
          <button
            onClick={() => setViewMode('grid')}
            className={`p-1.5 rounded-lg transition ${
              viewMode === 'grid' ? 'bg-deck-accent text-white' : 'text-deck-text-muted hover:text-deck-text'
            }`}
            title="Card Grid"
          >
            <LayoutGrid size={14} />
          </button>
        </div>
      </div>

      {/* Content */}
      {filteredItems.length === 0 ? (
        <div className="p-12 rounded-2xl bg-deck-card border border-dashed border-deck-border text-center space-y-3">
          <div className="w-12 h-12 rounded-2xl bg-deck-elevated flex items-center justify-center mx-auto text-deck-text-muted">
            <Layers size={24} />
          </div>
          <div>
            <h4 className="text-sm font-semibold text-deck-text">No resources in this group yet</h4>
            <p className="text-xs text-deck-text-muted max-w-sm mx-auto mt-1">
              Add a Play Console, Firebase, GitHub, AdMob, RevenueCat, or documentation link for {project.name}.
            </p>
          </div>
          <button
            onClick={() =>
              onNewBookmarkForProject(project.id, selectedPurpose !== 'all' ? selectedPurpose : 'development')
            }
            className="px-4 py-2 rounded-xl bg-deck-accent/15 hover:bg-deck-accent/25 text-deck-accent text-xs font-semibold inline-flex items-center gap-1.5 border border-deck-accent/30 transition"
          >
            <Plus size={14} />
            <span>Add Resource</span>
          </button>
        </div>
      ) : viewMode === 'grid' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {filteredItems.map(({ bookmark: b, purpose }) => (
            <BookmarkCard
              key={b.id}
              bookmark={{ ...b, projectStage: purpose }}
              project={project}
              collection={b.collectionId ? collectionsMap.get(b.collectionId) : undefined}
              account={b.accountProfileId ? accountsMap.get(b.accountProfileId) : defaultAccount}
              accounts={accounts}
              onEdit={onEditBookmark}
              onDelete={onDeleteBookmark}
              onRequestAccountPick={onRequestAccountPick}
              onOpenBookmark={onOpenBookmark}
              onContextMenu={onBookmarkContextMenu}
            />
          ))}
        </div>
      ) : (
        <div className="space-y-5">
          {/* Pinned Resources Section */}
          {pinnedItems.length > 0 && selectedPurpose === 'all' && (
            <div className="rounded-2xl bg-deck-card border border-amber-500/30 p-4 space-y-2.5">
              <div className="flex items-center gap-2 text-xs font-bold text-amber-400">
                <Pin size={13} />
                <span>Pinned Project Resources</span>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5">
                {pinnedItems.map(({ bookmark: bm, link, purpose }) => {
                  const acc = bm.accountProfileId ? accountsMap.get(bm.accountProfileId) : defaultAccount;
                  return (
                    <div
                      key={bm.id}
                      onContextMenu={e => {
                        if (onBookmarkContextMenu) {
                          e.preventDefault();
                          onBookmarkContextMenu(e, bm);
                        }
                      }}
                      className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-deck-elevated border border-deck-border hover:border-deck-accent/40 transition group"
                    >
                      <button
                        onClick={() =>
                          bm.accountProfileId === 'ask'
                            ? onRequestAccountPick(bm)
                            : onOpenBookmark(bm, acc)
                        }
                        className="flex items-center gap-2.5 min-w-0 flex-1 text-left"
                      >
                        <ServiceIcon url={bm.url} customFavicon={bm.favicon} size={16} />
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-deck-text group-hover:text-deck-accent truncate">
                            {bm.title}
                          </div>
                          <div className="flex items-center gap-1.5 mt-0.5">
                            <StageBadge stage={purpose} size="sm" />
                            {acc && <AccountBadge account={acc} size="sm" />}
                          </div>
                        </div>
                      </button>
                      <div className="flex items-center gap-1 shrink-0">
                        {link && onTogglePinLink && (
                          <button
                            onClick={() => onTogglePinLink(link.id)}
                            className="p-1 rounded text-amber-400 hover:bg-deck-card"
                            title="Unpin from project"
                          >
                            <Pin size={12} />
                          </button>
                        )}
                        <ExternalLink size={12} className="text-deck-text-muted" />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Purpose Sections */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {groupedSections.map(sec => (
              <div key={sec.purpose} className="rounded-2xl bg-deck-card border border-deck-border p-4 space-y-2.5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <StageBadge stage={sec.purpose} size="md" />
                    <span className="text-[11px] font-mono text-deck-text-muted">({sec.items.length})</span>
                  </div>
                  <button
                    onClick={() => onNewBookmarkForProject(project.id, sec.purpose)}
                    className="text-[11px] text-deck-accent hover:underline flex items-center gap-1"
                  >
                    <Plus size={11} /> Add
                  </button>
                </div>

                <div className="divide-y divide-deck-border rounded-xl border border-deck-border bg-deck-elevated/40">
                  {sec.items.map(({ bookmark: bm, link }) => {
                    const acc = bm.accountProfileId ? accountsMap.get(bm.accountProfileId) : defaultAccount;
                    return (
                      <div
                        key={bm.id}
                        onContextMenu={e => {
                          if (onBookmarkContextMenu) {
                            e.preventDefault();
                            onBookmarkContextMenu(e, bm);
                          }
                        }}
                        className="flex items-center justify-between gap-2 px-3 py-2 hover:bg-deck-elevated transition group"
                      >
                        <button
                          onClick={() =>
                            bm.accountProfileId === 'ask'
                              ? onRequestAccountPick(bm)
                              : onOpenBookmark(bm, acc)
                          }
                          className="flex items-center gap-2.5 min-w-0 flex-1 text-left"
                        >
                          <ServiceIcon url={bm.url} customFavicon={bm.favicon} size={15} />
                          <div className="min-w-0">
                            <div className="text-xs font-medium text-deck-text group-hover:text-deck-accent truncate">
                              {bm.title}
                            </div>
                            <div className="text-[10px] text-deck-text-muted truncate">{bm.domain}</div>
                          </div>
                        </button>

                        <div className="flex items-center gap-1 shrink-0">
                          {acc && <AccountBadge account={acc} size="sm" />}
                          {link && onTogglePinLink && (
                            <button
                              onClick={() => onTogglePinLink(link.id)}
                              className={`p-1 rounded transition ${
                                link.isPinned
                                  ? 'text-amber-400'
                                  : 'text-deck-text-muted opacity-0 group-hover:opacity-100 hover:text-amber-400'
                              }`}
                              title={link.isPinned ? 'Unpin' : 'Pin in project'}
                            >
                              <Pin size={12} />
                            </button>
                          )}
                          {onUnlinkBookmark && (
                            <button
                              onClick={() => onUnlinkBookmark(project.id, bm.id)}
                              className="p-1 rounded text-deck-text-muted opacity-0 group-hover:opacity-100 hover:text-rose-400 transition"
                              title="Unlink from this project (keeps bookmark)"
                            >
                              <Unlink size={12} />
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
