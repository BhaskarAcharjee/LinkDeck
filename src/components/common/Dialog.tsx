import { X } from 'lucide-react';
import { useEffect, useId, useRef, type ReactNode } from 'react';

interface DialogProps {
  title: string;
  description?: ReactNode;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
  width?: string;
}

/** Built on the native dialog element, which handles focus, Escape and the backdrop. */
export function Dialog({ title, description, onClose, children, footer, width = 'max-w-lg' }: DialogProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const el = ref.current;
    if (el && !el.open) {
      // showModal focuses the close button, so give focus back to the autofocused field.
      const wanted = el.contains(document.activeElement) ? document.activeElement : el.querySelector('input, textarea, select');
      el.showModal();
      if (wanted instanceof HTMLElement) wanted.focus();
    }
    return () => el?.close();
  }, []);

  const close = () => {
    // Fields save when they lose focus, so let the current one finish first.
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
    onClose();
  };

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onCancel={e => {
        e.preventDefault();
        close();
      }}
      onMouseDown={e => {
        if (e.target === ref.current) close();
      }}
      className="m-0 h-dvh max-h-none w-full max-w-none bg-transparent p-0 text-deck-text backdrop:bg-black/50 sm:p-6"
    >
      <div className="pointer-events-none flex h-full items-end justify-center sm:items-center">
        <div
          className={`anim-rise pointer-events-auto flex max-h-[92dvh] w-full flex-col overflow-hidden rounded-t-xl border border-deck-border bg-deck-card shadow-2xl sm:max-h-full sm:rounded-xl ${width}`}
        >
          <header className="flex items-start gap-3 border-b border-deck-border py-3 pl-5 pr-3">
            <div className="min-w-0 flex-1 py-1">
              <h2 id={titleId} className="text-base font-semibold leading-snug">
                {title}
              </h2>
              {description && <p className="mt-0.5 text-[13px] text-deck-text-muted">{description}</p>}
            </div>
            <button type="button" className="icon-btn" onClick={close} aria-label="Close">
              <X size={18} />
            </button>
          </header>
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-4">{children}</div>
          {footer && (
            <footer className="flex flex-wrap items-center justify-end gap-2 border-t border-deck-border px-5 py-3">{footer}</footer>
          )}
        </div>
      </div>
    </dialog>
  );
}
