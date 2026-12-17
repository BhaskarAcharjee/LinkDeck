import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Check, Pin, EyeOff, User, Palette, Link2, Tag } from 'lucide-react';
import type { QuickSite, QuickSiteCategory, AccountProfile } from '../../core/types';
import { LAUNCHPAD_CATEGORIES, normalizeDisplayCategory } from '../../core/categories';
import { BrandIcon } from '../common/BrandIcon';

interface QuickSiteEditPopoverProps {
  site: QuickSite | null;
  accounts: AccountProfile[];
  onClose: () => void;
  onSave: (id: string, updates: Partial<QuickSite>) => Promise<void>;
}

const PRESET_COLORS = [
  '#06B6D4',
  '#3B82F6',
  '#8B5CF6',
  '#10B981',
  '#F59E0B',
  '#EC4899',
  '#EF4444',
  '#64748B'
];

const QUICK_EMOJI_ICONS = ['⚡', '🤖', '💻', '🎨', '📊', '🚀', '💬', '🛒', '📝', '🔥'];

export const QuickSiteEditPopover: React.FC<QuickSiteEditPopoverProps> = ({
  site,
  accounts,
  onClose,
  onSave
}) => {
  const [title, setTitle] = useState('');
  const [shortLabel, setShortLabel] = useState('');
  const [url, setUrl] = useState('');
  const [category, setCategory] = useState<QuickSiteCategory>('utilities');
  const [accountProfileId, setAccountProfileId] = useState('');
  const [customIcon, setCustomIcon] = useState('');
  const [customColor, setCustomColor] = useState('');
  const [isPinned, setIsPinned] = useState(false);
  const [isHidden, setIsHidden] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (site) {
      setTitle(site.title);
      setShortLabel(site.shortLabel || '');
      setUrl(site.url);
      setCategory(normalizeDisplayCategory(site.category));
      setAccountProfileId(site.accountProfileId || '');
      setCustomIcon(site.customIcon || '');
      setCustomColor(site.customColor || '');
      setIsPinned(site.isPinned);
      setIsHidden(site.isHidden);
    }
  }, [site]);

  if (!site) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !url.trim()) return;
    setSaving(true);
    try {
      let domain = site.domain;
      try {
        domain = new URL(url.startsWith('http') ? url : `https://${url}`).hostname.replace(/^www\./, '');
      } catch {
        // Keep existing domain
      }
      await onSave(site.id, {
        title: title.trim(),
        shortLabel: shortLabel.trim() || undefined,
        url: url.trim(),
        cleanUrl: url.trim().split('?')[0].replace(/\/$/, ''),
        domain,
        category,
        accountProfileId: accountProfileId || undefined,
        customIcon: customIcon.trim() || undefined,
        customColor: customColor || undefined,
        isPinned,
        isHidden
      });
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm" onClick={onClose}>
        <motion.div
          initial={{ opacity: 0, scale: 0.96, y: 8 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.96, y: 8 }}
          onClick={e => e.stopPropagation()}
          className="w-full max-w-md rounded-2xl bg-deck-card border border-deck-border shadow-2xl overflow-hidden"
        >
          <div className="flex items-center justify-between px-5 py-3.5 border-b border-deck-border bg-deck-elevated/60">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-deck-card border border-deck-border flex items-center justify-center">
                <BrandIcon
                  serviceId={site.serviceId}
                  domain={site.domain}
                  url={url}
                  customIcon={customIcon || site.icon}
                  title={title}
                  size="md"
                />
              </div>
              <div>
                <h3 className="text-sm font-bold text-deck-text">Customize Quick Link</h3>
                <p className="text-[11px] text-deck-text-muted font-mono truncate max-w-[230px]">
                  {site.domain}
                </p>
              </div>
            </div>
            <button
              onClick={onClose}
              className="p-1.5 rounded-lg text-deck-text-muted hover:text-deck-text hover:bg-deck-hover transition"
            >
              <X size={16} />
            </button>
          </div>

          <form onSubmit={handleSubmit} className="p-5 space-y-4 text-xs">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-medium text-deck-text-secondary mb-1">Name</label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={e => setTitle(e.target.value)}
                  className="w-full bg-deck-elevated border border-deck-border focus:border-deck-accent rounded-xl px-3 py-2 text-deck-text outline-none"
                />
              </div>
              <div>
                <label className="block font-medium text-deck-text-secondary mb-1">Short Label (Optional)</label>
                <input
                  type="text"
                  placeholder="e.g. Studio"
                  value={shortLabel}
                  onChange={e => setShortLabel(e.target.value)}
                  className="w-full bg-deck-elevated border border-deck-border focus:border-deck-accent rounded-xl px-3 py-2 text-deck-text outline-none"
                />
              </div>
            </div>

            <div>
              <label className="flex items-center gap-1.5 font-medium text-deck-text-secondary mb-1">
                <Link2 size={12} /> Destination URL
              </label>
              <input
                type="text"
                required
                value={url}
                onChange={e => setUrl(e.target.value)}
                className="w-full bg-deck-elevated border border-deck-border focus:border-deck-accent rounded-xl px-3 py-2 text-deck-text font-mono outline-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="flex items-center gap-1.5 font-medium text-deck-text-secondary mb-1">
                  <Tag size={12} /> Category
                </label>
                <select
                  value={category}
                  onChange={e => setCategory(e.target.value as QuickSiteCategory)}
                  className="w-full bg-deck-elevated border border-deck-border focus:border-deck-accent rounded-xl px-2.5 py-2 text-deck-text outline-none"
                >
                  {LAUNCHPAD_CATEGORIES.map(cat => (
                    <option key={cat.id} value={cat.id}>
                      {cat.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="flex items-center gap-1.5 font-medium text-deck-text-secondary mb-1">
                  <User size={12} /> Default Account
                </label>
                <select
                  value={accountProfileId}
                  onChange={e => setAccountProfileId(e.target.value)}
                  className="w-full bg-deck-elevated border border-deck-border focus:border-deck-accent rounded-xl px-2.5 py-2 text-deck-text outline-none"
                >
                  <option value="">Browser Default</option>
                  {accounts.map(acc => (
                    <option key={acc.id} value={acc.id}>
                      {acc.name} (u/{acc.googleAuthUserIndex})
                    </option>
                  ))}
                  <option value="ask">Ask Every Time</option>
                </select>
              </div>
            </div>

            {/* Icon & Color Override */}
            <div className="p-3 rounded-xl bg-deck-elevated/60 border border-deck-border space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-1.5 font-medium text-deck-text-secondary">
                  <Palette size={12} /> Custom Icon / Accent
                </span>
                {customIcon && (
                  <button
                    type="button"
                    onClick={() => setCustomIcon('')}
                    className="text-[11px] text-deck-accent hover:underline"
                  >
                    Reset to Brand Icon
                  </button>
                )}
              </div>

              <div className="flex items-center gap-1.5 flex-wrap">
                {QUICK_EMOJI_ICONS.map(em => (
                  <button
                    key={em}
                    type="button"
                    onClick={() => setCustomIcon(em)}
                    className={`w-7 h-7 rounded-lg border text-sm flex items-center justify-center transition ${
                      customIcon === em
                        ? 'border-deck-accent bg-deck-accent/15'
                        : 'border-deck-border bg-deck-card hover:bg-deck-hover'
                    }`}
                  >
                    {em}
                  </button>
                ))}
                <input
                  type="text"
                  placeholder="Emoji or URL..."
                  value={customIcon}
                  onChange={e => setCustomIcon(e.target.value)}
                  className="flex-1 min-w-[90px] bg-deck-card border border-deck-border rounded-lg px-2 py-1 text-[11px] text-deck-text outline-none"
                />
              </div>

              <div className="flex items-center gap-1.5 pt-1">
                {PRESET_COLORS.map(c => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setCustomColor(customColor === c ? '' : c)}
                    className={`w-5 h-5 rounded-full transition ${
                      customColor === c ? 'ring-2 ring-deck-text scale-110' : 'opacity-75 hover:opacity-100'
                    }`}
                    style={{ backgroundColor: c }}
                  />
                ))}
              </div>
            </div>

            <div className="flex items-center gap-5 pt-1">
              <label className="flex items-center gap-2 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={isPinned}
                  onChange={e => setIsPinned(e.target.checked)}
                  className="rounded text-deck-accent focus:ring-0"
                />
                <Pin size={13} className={isPinned ? 'text-amber-400' : 'text-deck-text-muted'} />
                <span className="text-deck-text-secondary">Pin to Quick Access</span>
              </label>

              <label className="flex items-center gap-2 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={isHidden}
                  onChange={e => setIsHidden(e.target.checked)}
                  className="rounded text-deck-accent focus:ring-0"
                />
                <EyeOff size={13} className={isHidden ? 'text-rose-400' : 'text-deck-text-muted'} />
                <span className="text-deck-text-secondary">Hide from Home</span>
              </label>
            </div>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-deck-border">
              <button
                type="button"
                onClick={onClose}
                className="px-3.5 py-2 rounded-xl text-deck-text-secondary hover:text-deck-text hover:bg-deck-elevated transition"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-4 py-2 rounded-xl bg-deck-accent text-white font-semibold flex items-center gap-1.5 hover:opacity-90 transition disabled:opacity-50"
              >
                <Check size={14} />
                <span>{saving ? 'Saving...' : 'Save Changes'}</span>
              </button>
            </div>
          </form>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};
