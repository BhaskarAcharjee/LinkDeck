import type { ReactNode } from 'react';

export const plural = (n: number, one: string) => `${n} ${one}${n === 1 ? '' : 's'}`;

export function Page({ title, lead, icon, meta, actions, children }: {
  title: ReactNode;
  lead?: ReactNode;
  icon?: ReactNode;
  meta?: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="mx-auto w-full max-w-[1400px] px-4 pb-32 pt-6 sm:px-8">
      <header className="mb-5 flex flex-wrap items-start gap-x-4 gap-y-3">
        {icon}
        <div className="min-w-0 flex-1 basis-64">
          {meta}
          <h1 className="text-[26px] font-semibold leading-tight tracking-[-0.015em]">{title}</h1>
          {lead && <div className="mt-1 max-w-[70ch] text-deck-text-secondary">{lead}</div>}
        </div>
        {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
      </header>
      {children}
    </div>
  );
}

export function Empty({ title, children, action }: { title: string; children: ReactNode; action?: ReactNode }) {
  return (
    <div className="mx-auto max-w-md py-20 text-center">
      <h2 className="text-lg font-semibold">{title}</h2>
      <p className="mt-1.5 text-deck-text-secondary">{children}</p>
      {action && <div className="mt-5 flex flex-wrap justify-center gap-2">{action}</div>}
    </div>
  );
}
