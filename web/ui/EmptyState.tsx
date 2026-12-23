import type { ReactNode } from 'react';

export function EmptyState(props: {
  icon: ReactNode;
  title: string;
  text: string;
  action?: ReactNode;
}) {
  return (
    <div className="grid justify-items-center gap-1.75 rounded-card border border-border bg-surface px-4.25 py-7 text-center shadow-card">
      <span aria-hidden className="text-muted [&>svg]:size-8.5">
        {props.icon}
      </span>
      <h2 className="text-title font-bold">{props.title}</h2>
      <p className="text-body text-muted">{props.text}</p>
      {props.action && <div className="mt-1.75">{props.action}</div>}
    </div>
  );
}
