import React from 'react';
import { Layers, Plus, ArrowRight, ExternalLink, Download, Pin } from 'lucide-react';
import type { Project, Bookmark, AccountProfile, ProjectResourceLink } from '../../core/types';
import { AccountBadge } from '../common/AccountBadge';
import { ServiceIcon } from '../common/ServiceIcon';
import { StageBadge } from '../common/StageBadge';
import { normalizeProjectPurpose } from '../../core/repositories/ProjectResourceRepository';

interface ProjectsViewProps {
  projects: Project[];
  bookmarks: Bookmark[];
  projectResources?: ProjectResourceLink[];
  accounts: AccountProfile[];
  onSelectProject: (project: Project) => void;
  onNewProject: () => void;
  onExportProject?: (project: Project) => void;
  onOpenBookmark: (bookmark: Bookmark, account?: AccountProfile) => void;
  onRequestAccountPick: (bookmark: Bookmark) => void;
  onBookmarkContextMenu: (e: React.MouseEvent, bookmark: Bookmark) => void;
}

export const ProjectsView: React.FC<ProjectsViewProps> = ({
  projects,
  bookmarks,
  projectResources = [],
  accounts,
  onSelectProject,
  onNewProject,
  onExportProject,
  onOpenBookmark,
  onRequestAccountPick,
  onBookmarkContextMenu
}) => {
  const accountsMap = new Map(accounts.map(a => [a.id, a]));
  const bookmarksMap = new Map(bookmarks.map(b => [b.id, b]));

  const getProjectItems = (projectId: string) => {
    const links = projectResources.filter(pr => pr.projectId === projectId);
    const seen = new Set<string>();
    const items: Array<{ bookmark: Bookmark; link?: ProjectResourceLink }> = [];

    for (const link of links) {
      const bm = bookmarksMap.get(link.bookmarkId);
      if (bm && !bm.isArchived) {
        seen.add(bm.id);
        items.push({ bookmark: bm, link });
      }
    }

    for (const bm of bookmarks) {
      if (bm.projectId === projectId && !bm.isArchived && !seen.has(bm.id)) {
        seen.add(bm.id);
        items.push({ bookmark: bm });
      }
    }

    return items.sort((a, b) => {
      const pinA = a.link?.isPinned || a.bookmark.isPinned ? 1 : 0;
      const pinB = b.link?.isPinned || b.bookmark.isPinned ? 1 : 0;
      if (pinA !== pinB) return pinB - pinA;
      return (a.link?.sortOrder || a.bookmark.sortOrder) - (b.link?.sortOrder || b.bookmark.sortOrder);
    });
  };

  return (
    <div className="space-y-6 pb-12">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-deck-border">
        <div>
          <div className="flex items-center gap-2.5">
            <Layers className="w-5 h-5 text-violet-400" />
            <h1 className="text-xl font-bold text-deck-text tracking-tight">Project Workspaces</h1>
            <span className="px-2.5 py-0.5 text-xs font-mono rounded-full bg-deck-elevated border border-deck-border text-deck-text-secondary">
              {projects.length}
            </span>
          </div>
          <p className="text-xs text-deck-text-muted mt-1">
            Product &amp; application workspaces grouping Development, Backend, Publishing, Analytics, Monetization, Design &amp; Docs. One bookmark can be referenced by multiple projects without duplication.
          </p>
        </div>

        <button
          onClick={onNewProject}
          className="px-4 py-2 rounded-xl bg-deck-accent hover:opacity-90 text-white text-xs font-semibold flex items-center gap-1.5 shadow-sm transition self-start sm:self-auto"
        >
          <Plus size={14} />
          <span>New Project</span>
        </button>
      </div>

      {projects.length === 0 ? (
        <div className="p-12 text-center rounded-2xl bg-deck-card border border-dashed border-deck-border space-y-3">
          <Layers className="w-10 h-10 text-deck-text-muted mx-auto" />
          <div className="text-sm font-semibold text-deck-text">No project workspaces yet</div>
          <p className="text-xs text-deck-text-muted max-w-md mx-auto">
            Create a workspace for each app or product to keep its consoles, repos, analytics, and monetization dashboards organized together.
          </p>
          <button
            onClick={onNewProject}
            className="px-4 py-2 rounded-xl bg-deck-accent text-white text-xs font-semibold inline-flex items-center gap-1.5"
          >
            <Plus size={14} />
            <span>Create First Project</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {projects.map(proj => {
            const projItems = getProjectItems(proj.id);
            const defaultAccount = proj.defaultAccountProfileId
              ? accountsMap.get(proj.defaultAccountProfileId)
              : undefined;

            return (
              <div
                key={proj.id}
                className="rounded-2xl bg-deck-card border border-deck-border hover:border-deck-accent/40 p-5 flex flex-col justify-between gap-4 transition shadow-sm"
              >
                <div className="space-y-3">
                  {/* Project Header */}
                  <div className="flex items-start justify-between gap-3">
                    <div
                      onClick={() => onSelectProject(proj)}
                      className="flex items-center gap-3 cursor-pointer group min-w-0"
                    >
                      <div
                        className="w-11 h-11 rounded-xl flex items-center justify-center text-white font-bold shadow-sm shrink-0"
                        style={{ backgroundColor: proj.color }}
                      >
                        <Layers size={20} />
                      </div>
                      <div className="min-w-0">
                        <h2 className="text-base font-bold text-deck-text group-hover:text-deck-accent transition truncate">
                          {proj.name}
                        </h2>
                        {proj.description && (
                          <p className="text-xs text-deck-text-secondary line-clamp-1">
                            {proj.description}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      {defaultAccount && <AccountBadge account={defaultAccount} size="sm" showName />}
                      {onExportProject && projItems.length > 0 && (
                        <button
                          onClick={e => {
                            e.stopPropagation();
                            onExportProject(proj);
                          }}
                          className="p-1.5 rounded-lg bg-deck-elevated border border-deck-border text-deck-text-muted hover:text-deck-accent transition"
                          title={`Export ${proj.name}`}
                        >
                          <Download size={13} />
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Direct Resource Launch List */}
                  {projItems.length > 0 ? (
                    <div className="rounded-xl bg-deck-elevated/50 border border-deck-border divide-y divide-deck-border/60">
                      {projItems.slice(0, 6).map(({ bookmark: bm, link }) => {
                        const acc = bm.accountProfileId
                          ? accountsMap.get(bm.accountProfileId)
                          : defaultAccount;
                        const purpose = normalizeProjectPurpose(link?.purpose || bm.projectStage);
                        const isPinned = !!(link?.isPinned || bm.isPinned);

                        return (
                          <button
                            key={bm.id}
                            onClick={() =>
                              bm.accountProfileId === 'ask'
                                ? onRequestAccountPick(bm)
                                : onOpenBookmark(bm, acc)
                            }
                            onContextMenu={e => {
                              e.preventDefault();
                              e.stopPropagation();
                              onBookmarkContextMenu(e, bm);
                            }}
                            className="w-full flex items-center justify-between gap-2 px-3 py-2 text-left hover:bg-deck-elevated transition group"
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <ServiceIcon url={bm.url} customFavicon={bm.favicon} size={15} />
                              {isPinned && <Pin size={10} className="text-amber-400 shrink-0" />}
                              <span className="text-xs font-medium text-deck-text group-hover:text-deck-accent truncate">
                                {bm.title}
                              </span>
                            </div>
                            <div className="flex items-center gap-2 shrink-0">
                              <StageBadge stage={purpose} size="sm" />
                              <ExternalLink size={12} className="text-deck-text-muted group-hover:text-deck-accent" />
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="p-4 rounded-xl bg-deck-elevated/40 border border-dashed border-deck-border text-xs text-deck-text-muted text-center">
                      No linked resources yet. Open workspace to add or link existing bookmarks.
                    </div>
                  )}
                </div>

                {/* Footer */}
                <div className="flex items-center justify-between pt-2 border-t border-deck-border/70">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    {proj.tags.slice(0, 3).map(tag => (
                      <span
                        key={tag}
                        className="text-[10px] font-mono px-2 py-0.5 rounded bg-deck-elevated border border-deck-border text-deck-text-muted"
                      >
                        #{tag}
                      </span>
                    ))}
                  </div>

                  <button
                    onClick={() => onSelectProject(proj)}
                    className="text-xs font-semibold text-deck-accent hover:underline flex items-center gap-1"
                  >
                    <span>Open Workspace ({projItems.length})</span>
                    <ArrowRight size={13} />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
