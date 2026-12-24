import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  X,
  Sparkles,
  ExternalLink,
  Copy,
  Check,
  FlaskConical,
  Info
} from 'lucide-react';
import type { AccountProfile } from '../../core/types';
import { GoogleAccountRouter } from '../../services/routing/GoogleAccountRouter';
import { detectService } from '../../services/routing/serviceRegistry';

interface AccountRoutingLabProps {
  isOpen: boolean;
  onClose: () => void;
  accounts: AccountProfile[];
}

const PRESET_TEST_URLS = [
  { name: 'Google Play Console', url: 'https://play.google.com/console' },
  { name: 'Play Console App Page', url: 'https://play.google.com/console/developers/app/sample-app' },
  { name: 'Firebase Console', url: 'https://console.firebase.google.com/project/sample-app-prod' },
  { name: 'Google Cloud Console', url: 'https://console.cloud.google.com/apis/dashboard' },
  { name: 'Google AdMob', url: 'https://admob.google.com/home' },
  { name: 'Google Analytics 4', url: 'https://analytics.google.com/analytics/web/#/p123456789' },
  { name: 'Search Console', url: 'https://search.google.com/search-console' },
  { name: 'Gmail', url: 'https://mail.google.com/mail' },
  { name: 'Google Drive', url: 'https://drive.google.com/drive' },
  { name: 'Non-Google: RevenueCat', url: 'https://app.revenuecat.com/projects/sample-app' },
  { name: 'Non-Google: GitHub', url: 'https://github.com/developer/sample-app' }
];

export const AccountRoutingLab: React.FC<AccountRoutingLabProps> = ({
  isOpen,
  onClose,
  accounts
}) => {
  const [testUrl, setTestUrl] = useState('https://play.google.com/console');
  const [selectedAccountId, setSelectedAccountId] = useState<string>(accounts[0]?.id || '');
  const [copied, setCopied] = useState(false);

  if (!isOpen) return null;

  const selectedAccount = accounts.find(a => a.id === selectedAccountId);
  const result = GoogleAccountRouter.resolve(testUrl, selectedAccount);
  const detectedService = detectService(testUrl);

  const handleCopy = () => {
    navigator.clipboard.writeText(result.resolvedUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  const handleTestOpen = () => {
    window.open(result.resolvedUrl, '_blank', 'noopener,noreferrer');
  };

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75  overflow-y-auto">
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 15 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 15 }}
          className="w-full max-w-3xl bg-deck-bg-card border border-deck-bg-border rounded-lg shadow-2xl overflow-hidden my-8"
        >
          {/* Header */}
          <div className="flex items-center justify-between p-5 border-b border-deck-bg-border bg-deck-bg-elevated/80">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-deck-accent/10 border border-deck-accent/40 flex items-center justify-center text-deck-accent">
                <FlaskConical size={22} />
              </div>
              <div>
                <h3 className="text-base font-semibold text-deck-text flex items-center gap-2">
                  Account Routing Lab & Sandbox
                  <span className="text-xs font-mono px-2 py-0.5 rounded bg-deck-accent/10 text-deck-accent border border-deck-accent/40">
                    Live Engine
                  </span>
                </h3>
                <p className="text-xs text-deck-text-secondary">
                  Inspect and verify how LinkDeck transforms destination URLs for different Google profiles
                </p>
              </div>
            </div>
            <button
              onClick={onClose}
              className="p-1.5 rounded-lg text-deck-text-secondary hover:text-deck-text hover:bg-deck-elevated transition"
            >
              <X size={18} />
            </button>
          </div>

          <div className="p-6 space-y-6">
            {/* Presets Bar */}
            <div>
              <label className="block text-xs font-semibold text-deck-text-secondary mb-2 uppercase tracking-wider">
                Quick Preset Scenarios
              </label>
              <div className="flex flex-wrap gap-1.5">
                {PRESET_TEST_URLS.map(preset => (
                  <button
                    key={preset.name}
                    onClick={() => setTestUrl(preset.url)}
                    className={`px-2.5 py-1 text-xs rounded-lg border font-mono transition ${
                      testUrl === preset.url
                        ? 'bg-deck-accent/10 border-deck-accent/40 text-deck-accent'
                        : 'bg-deck-bg-elevated border-deck-bg-border text-deck-text-secondary hover:text-deck-text hover:border-deck-border'
                    }`}
                  >
                    {preset.name}
                  </button>
                ))}
              </div>
            </div>

            {/* Inputs: URL and Account */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="md:col-span-2">
                <label className="block text-xs font-medium text-deck-text-secondary mb-1.5">
                  Original Destination URL
                </label>
                <input
                  type="text"
                  value={testUrl}
                  onChange={e => setTestUrl(e.target.value)}
                  placeholder="https://play.google.com/console or custom Google URL"
                  className="w-full bg-deck-bg-elevated border border-deck-bg-border focus:border-deck-accent/40 rounded-lg px-3.5 py-2 text-xs text-deck-text font-mono outline-none transition"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-deck-text-secondary mb-1.5">
                  Target Account Profile
                </label>
                <select
                  value={selectedAccountId}
                  onChange={e => setSelectedAccountId(e.target.value)}
                  className="w-full bg-deck-bg-elevated border border-deck-bg-border focus:border-deck-accent/40 rounded-lg px-3 py-2 text-xs text-deck-text outline-none transition"
                >
                  <option value="">Browser Default (No Routing)</option>
                  {accounts.map(acc => (
                    <option key={acc.id} value={acc.id}>
                      {acc.name} [Index: {acc.googleAuthUserIndex}]
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Routing Transformation Pipeline */}
            <div className="p-5 rounded-lg bg-deck-bg-elevated/60 border border-deck-bg-border space-y-4">
              <div className="text-xs font-semibold text-deck-text-secondary flex items-center gap-2">
                <Sparkles size={14} className="text-deck-accent" />
                <span>Routing Resolution Pipeline</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="p-3 rounded-lg bg-deck-bg-card border border-deck-bg-border">
                  <span className="text-xs text-deck-text-secondary block mb-1">Detected Provider</span>
                  <div className="text-sm font-semibold text-deck-text flex items-center gap-1.5">
                    <span
                      className="w-2 h-2 rounded-full"
                      style={{ backgroundColor: detectedService?.brandColor || '#64748B' }}
                    />
                    <span>{detectedService?.name || 'External Service'}</span>
                  </div>
                </div>

                <div className="p-3 rounded-lg bg-deck-bg-card border border-deck-bg-border">
                  <span className="text-xs text-deck-text-secondary block mb-1">Routing Strategy</span>
                  <div className="text-sm font-semibold text-deck-accent font-mono">
                    {result.strategyApplied}
                  </div>
                </div>

                <div className="p-3 rounded-lg bg-deck-bg-card border border-deck-bg-border">
                  <span className="text-xs text-deck-text-secondary block mb-1">Account Target</span>
                  <div className="text-sm font-semibold text-deck-accent">
                    {selectedAccount ? `${selectedAccount.name} (${selectedAccount.googleAuthUserIndex})` : 'Default Profile'}
                  </div>
                </div>
              </div>

              {/* Resolved URL box */}
              <div className="space-y-1.5">
                <span className="text-xs font-medium text-deck-text-secondary">
                  Resolved Launch URL
                </span>
                <div className="p-3 rounded-lg bg-deck-elevated border border-deck-accent/40 font-mono text-xs text-deck-accent break-all flex items-center justify-between gap-3">
                  <span>{result.resolvedUrl}</span>
                  <button
                    onClick={handleCopy}
                    title="Copy Resolved URL"
                    className="p-1.5 rounded bg-deck-elevated hover:bg-deck-elevated text-deck-text-secondary hover:text-deck-text shrink-0 transition"
                  >
                    {copied ? <Check size={14} className="text-emerald-400" /> : <Copy size={14} />}
                  </button>
                </div>
              </div>

              {/* Explanation note */}
              <div className="flex items-start gap-2 text-xs text-deck-text-secondary bg-deck-bg-card/50 p-2.5 rounded-lg border border-deck-bg-border">
                <Info size={14} className="text-deck-accent shrink-0 mt-0.5" />
                <span>{result.routingExplanation}</span>
              </div>
            </div>

            {/* Test Open Button */}
            <div className="flex items-center justify-between pt-2">
              <span className="text-xs text-deck-text-muted">
                Opens in a new browser tab with your selected account context
              </span>
              <div className="flex items-center gap-3">
                <button
                  onClick={onClose}
                  className="px-4 py-2 text-xs font-medium text-deck-text-secondary hover:text-deck-text transition"
                >
                  Close
                </button>
                <button
                  onClick={handleTestOpen}
                  className="px-5 py-2.5 rounded-lg bg-deck-accent text-deck-onaccent font-semibold text-xs flex items-center gap-2 transition"
                >
                  <ExternalLink size={14} />
                  <span>Test Launch in Browser</span>
                </button>
              </div>
            </div>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};
