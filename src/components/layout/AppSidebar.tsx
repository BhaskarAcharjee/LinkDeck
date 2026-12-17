import React, { useState } from 'react';
import {
  Home,
  Zap,
  Bookmark,
  Layers,
  BookOpen,
  Folder,
  Settings,
  PanelLeftClose,
  PanelLeftOpen,
  Moon,
  Sun,
  MoreHorizontal,
  X
} from 'lucide-react';
import type { AccountProfile } from '../../core/types';
import { AccountBadge } from '../common/AccountBadge';

export type AppView =
  | 'home'
  | 'quick_links'
  | 'bookmarks'
  | 'projects'
  | 'project'
  | 'articles'
  | 'collections'
  | 'settings';

interface AppSidebarProps {
  currentView: AppView;
  onNavigate: (view: AppView) => void;
  collapsed: boolean;
  onToggleCollapse: () => void;
  activeAccount?: AccountProfile;
  onOpenAccountManager: () => void;
  theme: 'dark' | 'light' | 'system';
  onToggleTheme: () => void;
  counts: {
    quickLinks: number;
    bookmarks: number;
    projects: number;
    unreadArticles: number;
    collections: number;
  };
}

export const AppSidebar: React.FC<AppSidebarProps> = ({
  currentView,
  onNavigate,
  collapsed,
  onToggleCollapse,
  activeAccount,
  onOpenAccountManager,
  theme,
  onToggleTheme,
  counts
}) => {
  const [mobileMoreOpen, setMobileMoreOpen] = useState(false);

  const navItems: {
    id: AppView;
    label: string;
    icon: React.ElementType;
    badge?: number;
    matchViews?: AppView[];
  }[] = [
    { id: 'home', label: 'Home', icon: Home },
    { id: 'quick_links', label: 'Quick Links', icon: Zap, badge: counts.quickLinks },
    { id: 'bookmarks', label: 'Bookmarks', icon: Bookmark, badge: counts.bookmarks },
    { id: 'projects', label: 'Projects', icon: Layers, badge: counts.projects, matchViews: ['projects', 'project'] },
    { id: 'articles', label: 'Articles', icon: BookOpen, badge: counts.unreadArticles },
    { id: 'collections', label: 'Collections', icon: Folder, badge: counts.collections },
    { id: 'settings', label: 'Settings', icon: Settings }
  ];

  const isNavActive = (item: (typeof navItems)[number]) => {
    if (item.matchViews) return item.matchViews.includes(currentView);
    return currentView === item.id;
  };

  return (
    <>
      {/* Desktop Compact Sidebar */}
      <aside
        className={`hidden md:flex flex-col shrink-0 sticky top-0 h-screen border-r border-deck-border bg-deck-card/90 backdrop-blur-xl transition-all duration-200 z-30 ${
          collapsed ? 'w-[68px]' : 'w-[228px]'
        }`}
      >
        {/* Brand Header */}
        <div className={`h-16 flex items-center border-b border-deck-border px-3.5 ${collapsed ? 'justify-center' : 'justify-between'}`}>
          <button
            onClick={() => onNavigate('home')}
            className="flex items-center gap-2.5 group text-left min-w-0"
            title="LinkDeck Home"
          >
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-cyan-500 to-violet-600 p-[1.5px] shadow-sm shrink-0 group-hover:scale-105 transition">
              <div className="w-full h-full bg-deck-card rounded-[10px] flex items-center justify-center">
                <img src="/logo.svg" alt="LinkDeck" className="w-5 h-5" />
              </div>
            </div>
            {!collapsed && (
              <div className="min-w-0">
                <div className="font-bold text-sm tracking-tight text-deck-text group-hover:text-deck-accent transition truncate">
                  LinkDeck
                </div>
                <div className="text-[10px] font-mono text-deck-text-muted truncate">
                  linkdeck.corvas.in
                </div>
              </div>
            )}
          </button>

          {!collapsed && (
            <button
              onClick={onToggleCollapse}
              title="Collapse sidebar"
              className="p-1.5 rounded-lg text-deck-text-muted hover:text-deck-text hover:bg-deck-elevated transition"
            >
              <PanelLeftClose size={16} />
            </button>
          )}
        </div>

        {/* Navigation Links */}
        <nav className="flex-1 overflow-y-auto px-2.5 py-4 space-y-1">
          {navItems.map(item => {
            const Icon = item.icon;
            const active = isNavActive(item);
            return (
              <button
                key={item.id}
                onClick={() => onNavigate(item.id)}
                title={collapsed ? item.label : undefined}
                className={`w-full flex items-center rounded-xl transition-all duration-150 ${
                  collapsed ? 'justify-center p-2.5' : 'justify-between px-3 py-2.5'
                } ${
                  active
                    ? 'bg-deck-accent/12 text-deck-accent border border-deck-accent/25 font-semibold shadow-sm'
                    : 'text-deck-text-secondary hover:text-deck-text hover:bg-deck-elevated/70 border border-transparent font-medium'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <Icon size={18} className="shrink-0" />
                  {!collapsed && <span className="text-[13px] truncate">{item.label}</span>}
                </div>
                {!collapsed && item.badge !== undefined && item.badge > 0 && (
                  <span
                    className={`text-[10px] font-mono px-1.5 py-0.5 rounded-md shrink-0 ${
                      active
                        ? 'bg-deck-accent/20 text-deck-accent'
                        : 'bg-deck-elevated text-deck-text-muted'
                    }`}
                  >
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Bottom Utility Footer */}
        <div className="p-2.5 border-t border-deck-border space-y-1.5">
          {collapsed && (
            <button
              onClick={onToggleCollapse}
              title="Expand sidebar"
              className="w-full flex items-center justify-center p-2 rounded-xl text-deck-text-muted hover:text-deck-text hover:bg-deck-elevated transition"
            >
              <PanelLeftOpen size={17} />
            </button>
          )}

          <button
            onClick={onOpenAccountManager}
            title={activeAccount ? `Active Account: ${activeAccount.name}` : 'Manage Google Accounts'}
            className={`w-full flex items-center rounded-xl bg-deck-elevated/60 hover:bg-deck-elevated border border-deck-border transition ${
              collapsed ? 'justify-center p-2' : 'justify-between px-2.5 py-2'
            }`}
          >
            <div className="flex items-center gap-2 min-w-0">
              <AccountBadge account={activeAccount} size="sm" />
              {!collapsed && (
                <div className="text-left min-w-0">
                  <div className="text-xs font-semibold text-deck-text truncate">
                    {activeAccount ? activeAccount.name : 'Default Profile'}
                  </div>
                  {activeAccount && (
                    <div className="text-[10px] font-mono text-deck-text-muted">
                      u/{activeAccount.googleAuthUserIndex}
                    </div>
                  )}
                </div>
              )}
            </div>
          </button>

          <button
            onClick={onToggleTheme}
            title="Toggle Dark / Light Theme"
            className={`w-full flex items-center rounded-xl text-deck-text-secondary hover:text-deck-text hover:bg-deck-elevated transition ${
              collapsed ? 'justify-center p-2' : 'gap-2.5 px-2.5 py-2 text-xs font-medium'
            }`}
          >
            {theme === 'dark' ? <Moon size={16} className="text-cyan-400" /> : <Sun size={16} className="text-amber-500" />}
            {!collapsed && <span>{theme === 'dark' ? 'Dark Mode' : 'Light Mode'}</span>}
          </button>
        </div>
      </aside>

      {/* Mobile Bottom Navigation Bar */}
      <nav className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-deck-card/95 backdrop-blur-xl border-t border-deck-border px-2 py-1.5 flex items-center justify-around">
        {[
          { id: 'home' as AppView, label: 'Home', icon: Home },
          { id: 'quick_links' as AppView, label: 'Launch', icon: Zap },
          { id: 'bookmarks' as AppView, label: 'Links', icon: Bookmark },
          { id: 'projects' as AppView, label: 'Projects', icon: Layers }
        ].map(item => {
          const Icon = item.icon;
          const active = item.id === 'projects' ? currentView === 'projects' || currentView === 'project' : currentView === item.id;
          return (
            <button
              key={item.id}
              onClick={() => {
                onNavigate(item.id);
                setMobileMoreOpen(false);
              }}
              className={`flex flex-col items-center gap-0.5 px-3 py-1.5 rounded-xl transition ${
                active ? 'text-deck-accent bg-deck-accent/10 font-semibold' : 'text-deck-text-secondary'
              }`}
            >
              <Icon size={18} />
              <span className="text-[10px]">{item.label}</span>
            </button>
          );
        })}

        <button
          onClick={() => setMobileMoreOpen(prev => !prev)}
          className={`flex flex-col items-center gap-0.5 px-3 py-1.5 rounded-xl transition ${
            mobileMoreOpen || ['articles', 'collections', 'settings'].includes(currentView)
              ? 'text-deck-accent bg-deck-accent/10 font-semibold'
              : 'text-deck-text-secondary'
          }`}
        >
          <MoreHorizontal size={18} />
          <span className="text-[10px]">More</span>
        </button>
      </nav>

      {/* Mobile More Drawer */}
      {mobileMoreOpen && (
        <div className="md:hidden fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-end" onClick={() => setMobileMoreOpen(false)}>
          <div
            className="w-full rounded-t-2xl bg-deck-card border-t border-deck-border p-4 pb-6 space-y-2"
            onClick={e => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-2 border-b border-deck-border">
              <span className="text-xs font-bold uppercase tracking-wider text-deck-text-muted">More Views</span>
              <button onClick={() => setMobileMoreOpen(false)} className="p-1 text-deck-text-muted">
                <X size={16} />
              </button>
            </div>
            {[
              { id: 'articles' as AppView, label: 'Articles & Read Later', icon: BookOpen, badge: counts.unreadArticles },
              { id: 'collections' as AppView, label: 'Collections', icon: Folder, badge: counts.collections },
              { id: 'settings' as AppView, label: 'Settings & Tools', icon: Settings }
            ].map(item => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  onClick={() => {
                    onNavigate(item.id);
                    setMobileMoreOpen(false);
                  }}
                  className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-sm font-medium ${
                    currentView === item.id
                      ? 'bg-deck-accent/15 text-deck-accent'
                      : 'text-deck-text hover:bg-deck-elevated'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <Icon size={18} />
                    <span>{item.label}</span>
                  </div>
                  {item.badge !== undefined && item.badge > 0 && (
                    <span className="text-xs font-mono px-2 py-0.5 rounded-md bg-deck-elevated text-deck-text-muted">
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
            <div className="pt-2 border-t border-deck-border flex items-center gap-2">
              <button
                onClick={() => {
                  onToggleTheme();
                  setMobileMoreOpen(false);
                }}
                className="flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl bg-deck-elevated text-deck-text text-xs font-semibold"
              >
                {theme === 'dark' ? <Moon size={15} /> : <Sun size={15} />}
                <span>{theme === 'dark' ? 'Dark Mode' : 'Light Mode'}</span>
              </button>
              <button
                onClick={() => {
                  onOpenAccountManager();
                  setMobileMoreOpen(false);
                }}
                className="flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl bg-deck-elevated text-deck-text text-xs font-semibold"
              >
                <AccountBadge account={activeAccount} size="sm" />
                <span>Accounts</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
