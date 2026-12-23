import { CheckCircleIcon } from '@phosphor-icons/react/CheckCircle';
import type { ReactNode } from 'react';

/** A quiet line that says something is in order, with its actions after it, or under it. */
export function InfoLine({ children, actions }: { children: ReactNode; actions?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
      <p className="flex min-w-0 items-start gap-1.75 text-small text-muted">
        <CheckCircleIcon aria-hidden weight="fill" className="mt-0.5 size-3.5 shrink-0 text-ok-text" />
        <span className="min-w-0 wrap-break-word">{children}</span>
      </p>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}
