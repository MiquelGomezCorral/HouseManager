import type { ReactNode } from 'react';

/** A short fact beside a name, such as "This host". */
export const Chip = ({ icon, children }: { icon?: ReactNode; children: ReactNode }) => (
  <span className="inline-flex shrink-0 items-center gap-1 rounded-chip border border-border px-1.25 text-chip font-semibold text-muted [&>svg]:size-2.75">
    {icon}
    {children}
  </span>
);
