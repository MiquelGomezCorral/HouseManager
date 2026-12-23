import type { ReactNode } from 'react';

/** The heading of a tab, with an optional line under it and its main action on the far side. */
export function PageTitle(props: {
  children: ReactNode;
  note?: string;
  action?: ReactNode;
  /** A small button right after the heading, such as help. */
  aside?: ReactNode;
}) {
  return (
    // The row keeps its height without an action, so one that arrives later moves nothing.
    <div className="mb-3.75 flex min-h-control flex-wrap items-center justify-between gap-x-3 gap-y-2">
      {/* It takes the room that is left, so a long line under the heading wraps before the action does. */}
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-1">
          <h1 className="text-page font-bold max-sm:text-[1.125rem]">{props.children}</h1>
          {/* No height of its own: the row is as tall with the button as without. */}
          {props.aside && <span className="flex h-0 items-center">{props.aside}</span>}
        </div>
        {props.note && <p className="text-small text-muted tabular-nums">{props.note}</p>}
      </div>
      {props.action}
    </div>
  );
}
