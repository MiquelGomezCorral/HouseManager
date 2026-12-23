import type { ReactNode } from 'react';

/** The heading of a tab, with its main action on the far side. */
export const PageTitle = ({ children, action }: { children: ReactNode; action?: ReactNode }) => (
  // The row keeps its height without an action, so one that arrives later moves nothing.
  <div className="mb-3.75 flex min-h-control items-center justify-between gap-3">
    <h1 className="min-w-0 text-page font-bold max-sm:text-[1.125rem]">{children}</h1>
    {action}
  </div>
);
