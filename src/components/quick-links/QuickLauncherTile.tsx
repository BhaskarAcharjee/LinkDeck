import React, { useState } from 'react';
import { Pin, MoreHorizontal } from 'lucide-react';
import type { QuickSite, AccountProfile } from '../../core/types';
import { BrandIcon } from '../common/BrandIcon';
import { detectService } from '../../services/routing/serviceRegistry';

interface QuickLauncherTileProps {
  site: QuickSite;
  account?: AccountProfile;
  size?: 'md' | 'lg';
  isRecent?: boolean;
  draggable?: boolean;
  onOpen: (site: QuickSite) => void;
  onTogglePin?: (site: QuickSite) => void;
  onContextMenu: (e: React.MouseEvent, site: QuickSite) => void;
  onDragStartSite?: (siteId: string) => void;
  onDropOnSite?: (targetSiteId: string) => void;
}

export const QuickLauncherTile: React.FC<QuickLauncherTileProps> = ({
  site,
  account,
  size = 'lg',
  isRecent = false,
  draggable = true,
  onOpen,
  onTogglePin,
  onContextMenu,
  onDragStartSite,
  onDropOnSite
}) => {
  const [isDragTarget, setIsDragTarget] = useState(false);
  const service = site.serviceId
    ? undefined
    : detectService(site.url);
  const accentColor = site.customColor || service?.brandColor || '#06B6D4';

  const boxSize =
    size === 'lg'
      ? 'w-[60px] h-[60px] sm:w-16 sm:h-16 rounded-2xl'
      : 'w-14 h-14 rounded-2xl';

  const displayName = site.shortLabel || site.title;

  return (
    <div
      draggable={draggable}
      onDragStart={e => {
        if (!draggable) return;
        e.dataTransfer.setData('text/quick-site-id', site.id);
        e.dataTransfer.setData('text/plain', site.id);
        e.dataTransfer.effectAllowed = 'move';
        onDragStartSite?.(site.id);
      }}
      onDragOver={e => {
        if (!onDropOnSite) return;
        e.preventDefault();
        setIsDragTarget(true);
      }}
      onDragLeave={() => setIsDragTarget(false)}
      onDrop={e => {
        if (!onDropOnSite) return;
        e.preventDefault();
        setIsDragTarget(false);
        onDropOnSite(site.id);
      }}
      onContextMenu={e => {
        e.preventDefault();
        e.stopPropagation();
        onContextMenu(e, site);
      }}
      className={`group relative flex flex-col items-center select-none transition-transform duration-150 ${
        isDragTarget ? 'scale-105 ring-2 ring-deck-accent rounded-2xl p-1 -m-1' : ''
      }`}
    >
      <div className="relative">
        <button
          onClick={() => onOpen(site)}
          title={`${site.title}${account ? ` (${account.name})` : ''}`}
          className={`relative ${boxSize} bg-deck-elevated/85 hover:bg-deck-hover border border-deck-border hover:border-deck-accent/60 flex items-center justify-center transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lg focus:outline-none focus:ring-2 focus:ring-deck-accent/40`}
        >
          {/* Subtle Brand Tint on Hover */}
          <div
            className="absolute inset-0 rounded-2xl opacity-0 group-hover:opacity-15 transition-opacity pointer-events-none"
            style={{ backgroundColor: accentColor }}
          />

          <BrandIcon
            serviceId={site.serviceId}
            domain={site.domain}
            url={site.url}
            customIcon={site.customIcon || site.icon}
            title={site.title}
            size={size === 'lg' ? 'lg' : 'md'}
            className="transition-transform duration-200 group-hover:scale-110"
          />
        </button>

        {/* Subtle Pin or Recent Indicator */}
        {site.isPinned ? (
          <span
            title="Pinned to Quick Access"
            className="absolute -top-1 -left-1 w-4 h-4 rounded-full bg-amber-500 text-slate-950 flex items-center justify-center shadow-sm ring-2 ring-deck-card pointer-events-none"
          >
            <Pin className="w-2.5 h-2.5 fill-current" />
          </span>
        ) : isRecent ? (
          <span
            title="Recently opened"
            className="absolute top-1 left-1 w-2 h-2 rounded-full bg-cyan-400 ring-2 ring-deck-card pointer-events-none"
          />
        ) : null}

        {/* Account Routing Dot */}
        {account && (
          <span
            className="absolute -bottom-1 -right-1 w-4 h-4 rounded-full text-[9px] font-bold flex items-center justify-center shadow-sm text-white ring-2 ring-deck-card pointer-events-none"
            style={{ backgroundColor: account.avatarColor }}
            title={`Account: ${account.name}`}
          >
            {account.avatarLetter}
          </span>
        )}

        {/* Hover Quick Actions: Pin & Menu */}
        <div className="absolute -top-1.5 -right-1.5 flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity z-10">
          {onTogglePin && (
            <button
              type="button"
              onClick={e => {
                e.stopPropagation();
                onTogglePin(site);
              }}
              title={site.isPinned ? 'Unpin' : 'Pin'}
              className={`w-5 h-5 rounded-full border border-deck-border shadow-md flex items-center justify-center transition ${
                site.isPinned
                  ? 'bg-amber-500 text-slate-950 border-amber-400'
                  : 'bg-deck-card text-deck-text-secondary hover:text-amber-400'
              }`}
            >
              <Pin className="w-2.5 h-2.5" />
            </button>
          )}
          <button
            type="button"
            onClick={e => {
              e.stopPropagation();
              onContextMenu(e, site);
            }}
            title="More options"
            className="w-5 h-5 rounded-full bg-deck-card border border-deck-border shadow-md flex items-center justify-center text-deck-text-secondary hover:text-deck-text transition"
          >
            <MoreHorizontal className="w-3 h-3" />
          </button>
        </div>
      </div>

      {/* Short Service Name */}
      <span className="mt-2 text-[12px] font-medium text-deck-text-secondary group-hover:text-deck-text truncate max-w-[78px] text-center leading-tight transition-colors">
        {displayName}
      </span>
    </div>
  );
};
