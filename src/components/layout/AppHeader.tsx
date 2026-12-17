import React from 'react';
import {
  Search,
  Plus,
  FlaskConical,
  Upload,
  Command
} from 'lucide-react';
import type { AccountProfile } from '../../core/types';
import { AccountBadge } from '../common/AccountBadge';
import type { AppView } from './AppSidebar';

interface AppHeaderProps {
  activeAccount?: AccountProfile;
  onOpenPalette: () => void;
  onNewBookmark: () => void;
  onOpenRoutingLab: () => void;
  onOpenAccountManager: () => void;
  onOpenImportExport: () => void;
  currentView: AppView;
  onNavigateView: (view: AppView) => void;
}

const VIEW_TITLES: Record<AppView, string> = {
  home: 'Launchpad',
  quick_links: 'Quick Links',
  bookmarks: 'Bookmarks',
  projects: 'Projects',
  project: 'Project Workspace',
  articles: 'Read Later',
  collections: 'Collections',
  settings: 'Settings'
};

export const AppHeader: React.FC<AppHeaderProps> = ({
  activeAccount,
  onOpenPalette,
  onNewBookmark,
  onOpenRoutingLab,
  onOpenAccountManager,
  onOpenImportExport,
  currentView,
  onNavigateView
}) => {
  return (
    <header className="sticky top-0 z-20 w-full border-b border-deck-border bg-deck-bg/85 backdrop-blur-xl">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-14 sm:h-16 flex items-center justify-between gap-3">
        {/* Left: Mobile Logo or Desktop View Title */}
        <div className="flex items-center gap-3 min-w-0">
          <button
            onClick={() => onNavigateView('home')}
            className="md:hidden flex items-center gap-2 shrink-0"
          >
            <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-cyan-500 to-violet-600 p-[1.5px]">
              <div className="w-full h-full bg-deck-card rounded-[10px] flex items-center justify-center">
                <img src="/logo.svg" alt="LinkDeck" className="w-4 h-4" />
              </div>
            </div>
            <span className="font-bold text-sm text-deck-text">LinkDeck</span>
          </button>

          <div className="hidden md:flex items-center gap-2">
            <h1 className="text-sm font-semibold text-deck-text tracking-tight">
              {VIEW_TITLES[currentView]}
            </h1>
          </div>
        </div>

        {/* Center: Compact Command Bar Trigger */}
        <div className="flex-1 max-w-xl">
          <button
            onClick={onOpenPalette}
            className="w-full flex items-center justify-between px-3.5 py-2 rounded-xl bg-deck-card hover:bg-deck-elevated border border-deck-border hover:border-deck-accent/50 text-deck-text-secondary hover:text-deck-text transition shadow-sm group"
          >
            <div className="flex items-center gap-2.5 text-xs min-w-0">
              <Search size={14} className="text-deck-text-muted group-hover:text-deck-accent transition shrink-0" />
              <span className="truncate">Search apps, bookmarks, @ai, @dev, &gt; commands...</span>
            </div>
            <kbd className="hidden sm:inline-flex items-center gap-0.5 px-1.5 py-0.5 text-[10px] font-mono rounded bg-deck-elevated border border-deck-border text-deck-text-muted shrink-0">
              <Command size={10} /> K
            </kbd>
          </button>
        </div>

        {/* Right: Quick Actions */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            onClick={onNewBookmark}
            title="Add Link (Ctrl+N)"
            className="px-3 py-1.5 rounded-xl bg-gradient-to-r from-cyan-500 to-violet-600 hover:from-cyan-400 hover:to-violet-500 text-white font-semibold text-xs shadow-sm flex items-center gap-1.5 transition"
          >
            <Plus size={15} />
            <span className="hidden sm:inline">Add</span>
          </button>

          <button
            onClick={onOpenRoutingLab}
            title="Account Routing Lab"
            className="hidden sm:flex p-2 rounded-xl bg-deck-card border border-deck-border text-deck-text-secondary hover:text-deck-accent hover:border-deck-accent/40 transition items-center gap-1.5 text-xs"
          >
            <FlaskConical size={15} />
            <span className="hidden lg:inline font-medium">Routing Lab</span>
          </button>

          <button
            onClick={onOpenImportExport}
            title="Import / Export Bookmarks"
            className="hidden sm:flex p-2 rounded-xl bg-deck-card border border-deck-border text-deck-text-secondary hover:text-deck-text transition"
          >
            <Upload size={15} />
          </button>

          <button
            onClick={onOpenAccountManager}
            title="Manage Google Account Profiles"
            className="p-1.5 rounded-xl bg-deck-card border border-deck-border hover:border-violet-500/40 flex items-center gap-1.5 transition"
          >
            <AccountBadge account={activeAccount} size="sm" />
            <span className="hidden lg:inline text-xs font-medium text-deck-text-secondary max-w-[80px] truncate pr-1">
              {activeAccount ? activeAccount.name.split(' ')[0] : 'Default'}
            </span>
          </button>
        </div>
      </div>
    </header>
  );
};
