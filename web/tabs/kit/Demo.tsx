import type { ReactNode } from 'react';

/** One section of the kit page. */
export const Demo = ({ title, children }: { title: string; children: ReactNode }) => (
  <section className="rounded-card border border-border bg-surface p-4 shadow-card">
    <h2 className="mb-3 text-body font-heavy">{title}</h2>
    <div className="grid grid-cols-[minmax(0,1fr)] gap-3">{children}</div>
  </section>
);

/** Items side by side, wrapping. */
export const Line = ({ children }: { children: ReactNode }) => (
  <div className="flex flex-wrap items-center gap-2">{children}</div>
);
