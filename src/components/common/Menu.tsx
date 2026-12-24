import type { ReactNode } from 'react';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';

export type MenuEntry =
  | { label: string; icon?: ReactNode; hint?: string; danger?: boolean; checked?: boolean; onSelect: () => void }
  | { label: string; icon?: ReactNode; submenu: MenuEntry[] }
  | 'divider';

/** Pop-up menu at a point. Submenus replace the list, which also works on touch. */
export function Menu({ x, y, entries, onClose, label }: { x: number; y: number; entries: MenuEntry[]; onClose: () => void; label: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [path, setPath] = useState<{ label: string; entries: MenuEntry[] }[]>([]);
  const [position, setPosition] = useState({ left: x, top: y });
  const current = path.at(-1)?.entries ?? entries;

  useLayoutEffect(() => {
    const box = ref.current!.getBoundingClientRect();
    setPosition({
      left: Math.max(8, Math.min(x, window.innerWidth - box.width - 8)),
      top: Math.max(8, Math.min(y, window.innerHeight - box.height - 8))
    });
    ref.current!.querySelector<HTMLElement>('[role^="menuitem"]')?.focus();
  }, [x, y, path]);

  useEffect(() => {
    const previous = document.activeElement;
    const away = (e: Event) => {
      if (!ref.current?.contains(e.target as Node)) onClose();
    };
    document.addEventListener('pointerdown', away, true);
    window.addEventListener('blur', onClose);
    window.addEventListener('resize', onClose);
    return () => {
      document.removeEventListener('pointerdown', away, true);
      window.removeEventListener('blur', onClose);
      window.removeEventListener('resize', onClose);
      if (previous instanceof HTMLElement && document.activeElement === document.body) previous.focus();
    };
  }, [onClose]);

  const onKeyDown = (e: React.KeyboardEvent) => {
    const buttons = [...ref.current!.querySelectorAll<HTMLElement>('[role^="menuitem"]')];
    const at = buttons.indexOf(document.activeElement as HTMLElement);
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      buttons[(at + (e.key === 'ArrowDown' ? 1 : buttons.length - 1)) % buttons.length]?.focus();
    } else if (e.key === 'Escape' || e.key === 'Tab') {
      e.preventDefault();
      onClose();
    } else if (e.key === 'ArrowLeft' && path.length) setPath(p => p.slice(0, -1));
    e.stopPropagation();
  };

  const row = 'flex w-full items-center gap-2.5 rounded px-2.5 py-1.5 text-left hover:bg-deck-elevated focus:bg-deck-elevated focus:outline-none [@media(hover:none)]:py-2.5';
  return (
    <div
      ref={ref}
      role="menu"
      aria-label={label}
      onKeyDown={onKeyDown}
      onContextMenu={e => e.preventDefault()}
      className="anim-rise fixed z-50 max-h-[80dvh] w-60 overflow-y-auto rounded-lg border border-deck-border bg-deck-card p-1 shadow-xl"
      style={position}
    >
      {path.length > 0 && (
        <button role="menuitem" className={`${row} text-deck-text-muted`} onClick={() => setPath(p => p.slice(0, -1))}>
          ‹ {path.at(-1)!.label}
        </button>
      )}
      {current.map((entry, i) =>
        entry === 'divider' ? (
          <div key={i} role="separator" className="my-1 border-t border-deck-border" />
        ) : (
          <button
            key={entry.label}
            role={'checked' in entry ? 'menuitemcheckbox' : 'menuitem'}
            aria-checked={'checked' in entry ? !!entry.checked : undefined}
            className={`${row} ${'danger' in entry && entry.danger ? 'text-deck-danger' : ''}`}
            onClick={() => {
              if ('submenu' in entry) setPath(p => [...p, { label: entry.label, entries: entry.submenu }]);
              else {
                onClose();
                entry.onSelect();
              }
            }}
          >
            <span className="flex w-4 justify-center text-deck-text-muted">{entry.icon}</span>
            <span className="min-w-0 flex-1 truncate">{entry.label}</span>
            <span className="text-xs text-deck-text-muted">
              {'submenu' in entry ? '›' : entry.checked ? '✓' : entry.hint}
            </span>
          </button>
        )
      )}
    </div>
  );
}
