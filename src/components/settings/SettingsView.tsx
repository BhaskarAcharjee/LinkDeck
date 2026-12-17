import React from 'react';
import {
  Settings,
  Moon,
  Sun,
  Monitor,
  User,
  FlaskConical,
  Upload,
  Sparkles,
  Trash2,
  Eye,
  Database
} from 'lucide-react';
import type { AccountProfile, AppSettings } from '../../core/types';
import { SettingsRepository } from '../../core/repositories/SettingsRepository';
import { AccountRepository } from '../../core/repositories/AccountRepository';
import { AccountBadge } from '../common/AccountBadge';
import { db } from '../../core/db/database';

interface SettingsViewProps {
  settings?: AppSettings;
  accounts: AccountProfile[];
  stats: {
    quickSites: number;
    hiddenQuickSites: number;
    bookmarks: number;
    articles: number;
    projects: number;
    collections: number;
  };
  onOpenAccountManager: () => void;
  onOpenRoutingLab: () => void;
  onOpenImportExport: () => void;
  onLoadStarterPack: () => void;
  onDeleteAll: () => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  settings,
  accounts,
  stats,
  onOpenAccountManager,
  onOpenRoutingLab,
  onOpenImportExport,
  onLoadStarterPack,
  onDeleteAll
}) => {
  const currentTheme = settings?.theme || 'dark';
  const quickAccessLimit = settings?.quickAccessLimit || 10;

  const handleUnhideAll = async () => {
    const hidden = await db.quickSites.filter(s => s.isHidden).toArray();
    for (const s of hidden) {
      await db.quickSites.update(s.id, { isHidden: false, updatedAt: Date.now() });
    }
  };

  return (
    <div className="max-w-4xl space-y-6 pb-12">
      <div className="pb-4 border-b border-deck-border">
        <div className="flex items-center gap-2.5">
          <Settings className="w-5 h-5 text-deck-accent" />
          <h1 className="text-xl font-bold text-deck-text tracking-tight">Settings &amp; Tools</h1>
        </div>
        <p className="text-xs text-deck-text-muted mt-1">
          Configure appearance, Google account routing profiles, import/export, and local IndexedDB storage.
        </p>
      </div>

      {/* 1. Appearance & Launchpad */}
      <section className="rounded-2xl bg-deck-card border border-deck-border p-5 space-y-4">
        <h2 className="text-sm font-bold text-deck-text">Appearance &amp; Launchpad</h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-2">
            <label className="text-xs font-medium text-deck-text-secondary block">Theme</label>
            <div className="flex items-center gap-1.5 p-1 rounded-xl bg-deck-elevated border border-deck-border">
              {[
                { id: 'dark' as const, label: 'Dark', icon: Moon },
                { id: 'light' as const, label: 'Light', icon: Sun },
                { id: 'system' as const, label: 'System', icon: Monitor }
              ].map(t => {
                const Icon = t.icon;
                const active = currentTheme === t.id;
                return (
                  <button
                    key={t.id}
                    onClick={() => SettingsRepository.update({ theme: t.id })}
                    className={`flex-1 flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-medium transition ${
                      active
                        ? 'bg-deck-card text-deck-accent shadow-sm border border-deck-border font-semibold'
                        : 'text-deck-text-secondary hover:text-deck-text'
                    }`}
                  >
                    <Icon size={14} />
                    <span>{t.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-2">
            <label className="text-xs font-medium text-deck-text-secondary block">
              Quick Access Icons on Home
            </label>
            <div className="flex items-center gap-1.5 p-1 rounded-xl bg-deck-elevated border border-deck-border">
              {[6, 8, 10, 12].map(num => (
                <button
                  key={num}
                  onClick={() => SettingsRepository.update({ quickAccessLimit: num })}
                  className={`flex-1 py-2 rounded-lg text-xs font-mono font-medium transition ${
                    quickAccessLimit === num
                      ? 'bg-deck-card text-deck-accent shadow-sm border border-deck-border font-semibold'
                      : 'text-deck-text-secondary hover:text-deck-text'
                  }`}
                >
                  {num}
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* 2. Google Account Profiles & Routing */}
      <section className="rounded-2xl bg-deck-card border border-deck-border p-5 space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-bold text-deck-text">Google Account Routing</h2>
            <p className="text-xs text-deck-text-muted mt-0.5">
              Bind Quick Links and Bookmarks to specific browser account indexes (u/0, u/1, authuser).
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={onOpenRoutingLab}
              className="px-3 py-1.5 rounded-xl bg-deck-elevated hover:bg-deck-hover border border-deck-border text-xs font-medium text-deck-text flex items-center gap-1.5 transition"
            >
              <FlaskConical size={14} className="text-deck-accent" />
              <span>Routing Lab</span>
            </button>
            <button
              onClick={onOpenAccountManager}
              className="px-3 py-1.5 rounded-xl bg-deck-accent text-white text-xs font-semibold flex items-center gap-1.5 transition"
            >
              <User size={14} />
              <span>Manage Accounts</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {accounts.map(acc => (
            <div
              key={acc.id}
              onClick={() => AccountRepository.setDefault(acc.id)}
              className={`p-3 rounded-xl border cursor-pointer transition flex items-center justify-between gap-2 ${
                acc.isDefault
                  ? 'bg-deck-accent/10 border-deck-accent/40'
                  : 'bg-deck-elevated/50 border-deck-border hover:border-deck-borderLight'
              }`}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <AccountBadge account={acc} size="md" />
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-deck-text truncate">{acc.name}</div>
                  <div className="text-[10px] font-mono text-deck-text-muted">
                    authuser={acc.googleAuthUserIndex}
                  </div>
                </div>
              </div>
              {acc.isDefault && (
                <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-400">
                  Default
                </span>
              )}
            </div>
          ))}
        </div>
      </section>

      {/* 3. Import, Export & Local Storage */}
      <section className="rounded-2xl bg-deck-card border border-deck-border p-5 space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-bold text-deck-text">Data &amp; Backups</h2>
            <p className="text-xs text-deck-text-muted mt-0.5">
              100% local IndexedDB storage. Import Chrome HTML exports or export full JSON/HTML backups.
            </p>
          </div>
          <button
            onClick={onOpenImportExport}
            className="px-3.5 py-2 rounded-xl bg-deck-accent text-white text-xs font-semibold flex items-center gap-1.5 transition"
          >
            <Upload size={14} />
            <span>Import / Export</span>
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
          {[
            { label: 'Quick Links', value: stats.quickSites },
            { label: 'Bookmarks', value: stats.bookmarks },
            { label: 'Articles', value: stats.articles },
            { label: 'Projects', value: stats.projects },
            { label: 'Collections', value: stats.collections }
          ].map(s => (
            <div key={s.label} className="p-3 rounded-xl bg-deck-elevated/60 border border-deck-border text-center">
              <div className="text-base font-bold text-deck-text font-mono">{s.value}</div>
              <div className="text-[11px] text-deck-text-muted">{s.label}</div>
            </div>
          ))}
        </div>

        <div className="pt-2 border-t border-deck-border flex flex-wrap items-center gap-2.5">
          {stats.hiddenQuickSites > 0 && (
            <button
              onClick={handleUnhideAll}
              className="px-3 py-1.5 rounded-xl bg-deck-elevated hover:bg-deck-hover border border-deck-border text-xs font-medium text-deck-text flex items-center gap-1.5 transition"
            >
              <Eye size={13} />
              <span>Unhide {stats.hiddenQuickSites} Quick Links</span>
            </button>
          )}

          <button
            onClick={onLoadStarterPack}
            className="px-3 py-1.5 rounded-xl bg-deck-elevated hover:bg-deck-hover border border-deck-border text-xs font-medium text-deck-text flex items-center gap-1.5 transition"
          >
            <Sparkles size={13} className="text-cyan-400" />
            <span>Load Developer Starter Pack</span>
          </button>

          <button
            onClick={onDeleteAll}
            className="px-3 py-1.5 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/30 text-xs font-medium text-rose-500 flex items-center gap-1.5 transition ml-auto"
          >
            <Trash2 size={13} />
            <span>Clear Local Database</span>
          </button>
        </div>

        <div className="flex items-center gap-2 text-[11px] text-deck-text-muted">
          <Database size={12} />
          <span>All links, icons, and account indexes remain strictly on your device.</span>
        </div>
      </section>
    </div>
  );
};
