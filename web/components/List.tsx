// One list is one container. A row is a grid (see styles/globals.css) that folds with the list's width.
import { CaretRightIcon } from '@phosphor-icons/react/CaretRight';
import { type ReactNode, useEffect, useState } from 'react';
import { cx } from '@/web/functions/cx.ts';

export const List = ({ label, children }: { label: string; children: ReactNode }) => (
  <ul aria-label={label} className="list rounded-card border border-border bg-surface shadow-card">
    {children}
  </ul>
);

/** Stands where a list will be while it loads. Nothing shows for a load too short to notice. */
export function ListSkeleton({ label }: { label: string }) {
  const [shown, setShown] = useState(false);
  useEffect(() => {
    const timer = window.setTimeout(() => setShown(true), 300);
    return () => window.clearTimeout(timer);
  }, []);
  if (!shown) return null;
  return (
    <div role="status" className="rounded-card border border-border bg-surface shadow-card">
      <span className="sr-only">{label}</span>
      {[0, 1, 2].map((row) => (
        <div
          key={row}
          aria-hidden
          className="grid min-h-row animate-pulse content-center gap-2 border-border px-3.5 not-last:border-b max-sm:min-h-18.5"
        >
          <span className="h-3 w-40 max-w-1/2 rounded-chip bg-soft" />
          <span className="h-2.5 w-64 max-w-3/4 rounded-chip bg-soft" />
        </div>
      ))}
    </div>
  );
}

export function ListRow(props: {
  /** Far left: the row's expander or its on/off switch. */
  lead: ReactNode;
  /** The icon tile. A row with one has the device columns, otherwise the reminder columns. */
  mark?: ReactNode;
  title: string;
  chip?: ReactNode;
  description: ReactNode;
  /** The wide row's middle columns. A folded row only says them to screen readers, if at all. */
  detail: ReactNode;
  action: ReactNode;
  /** What the folded row shows on the title's line instead: a mark before it, a short time after it. */
  folded: { mark?: ReactNode; time?: string };
  /** Full-width content under the row, such as a warning or the opened panel. */
  children?: ReactNode;
}) {
  return (
    <li>
      <div className={cx('row', props.mark ? 'row-device' : 'row-reminder')}>
        <div className="[grid-area:lead]">{props.lead}</div>
        {/* The tile is drawn over the expander's hit area, so it lets the click through. */}
        {props.mark && <div className="pointer-events-none [grid-area:mark]">{props.mark}</div>}
        <div data-part="text" className="min-w-0 [grid-area:text]">
          <div data-part="title" className="flex min-w-0 items-center gap-1.75">
            {props.folded.mark && <span data-narrow>{props.folded.mark}</span>}
            <h2 className="truncate text-title font-bold" title={props.title}>
              {props.title}
            </h2>
            {props.chip}
            {/* Seen only: a screen reader has it from the detail or from the mark. */}
            {props.folded.time && (
              <span data-narrow>
                <span aria-hidden className="mt-0.5 block text-meta whitespace-nowrap text-muted tabular-nums">
                  {props.folded.time}
                </span>
              </span>
            )}
          </div>
          {/* Clips sideways only, so a link here can have a taller touch area. */}
          <div
            data-part="description"
            className="overflow-x-clip text-ellipsis whitespace-nowrap text-small text-muted"
          >
            {props.description}
          </div>
        </div>
        <div data-part="detail" className="min-w-0 [grid-area:detail]">
          {props.detail}
        </div>
        {/* Above the expander's hit area, which covers the rest of the row. */}
        <div data-part="action" className="*:relative *:z-10 [grid-area:action]">
          {props.action}
        </div>
      </div>
      {props.children}
    </li>
  );
}

/** The chevron of an expandable row. Its hit area is the whole row. */
export function RowToggle(props: { open: boolean; onToggle: () => void; label: string; controls: string }) {
  return (
    <button
      type="button"
      aria-label={props.label}
      aria-expanded={props.open}
      aria-controls={props.controls}
      onClick={props.onToggle}
      // Focus scrolls only this button into view: the margins stand for the rest of the folded row,
      // up to four route lines and a warning.
      // On a phone the box itself is 40 px wide too, over the gaps beside its column.
      className="grid h-control w-6 scroll-mt-8 scroll-mb-41 place-items-center max-sm:-mx-2 max-sm:w-10 text-muted after:absolute after:inset-0 after:rounded-[11px] focus-visible:outline-hidden focus-visible:after:outline-3 focus-visible:after:-outline-offset-3 focus-visible:after:outline-accent"
    >
      <CaretRightIcon aria-hidden className={cx('size-4.25 transition-transform', props.open && 'rotate-90')} />
    </button>
  );
}
