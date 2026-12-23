import { CaretRightIcon } from '@phosphor-icons/react/CaretRight';
import type { ReactNode } from 'react';
import { cx } from './cx.ts';

/** A collapsible part on native details/summary. Its state lives as long as the element. */
export function Section(props: {
  title: string;
  meta?: string;
  defaultOpen?: boolean;
  children: ReactNode;
}) {
  return (
    <details className="group min-w-0 border-t border-border first:border-t-0" open={props.defaultOpen}>
      {/* With a note on the right, the note takes a second line before the title is cut. */}
      <summary
        className={cx(
          'flex min-h-tap list-none items-center gap-2 rounded-control font-bold [&::-webkit-details-marker]:hidden',
          props.meta && 'flex-wrap',
        )}
      >
        <CaretRightIcon
          aria-hidden
          className="size-3.5 shrink-0 text-muted transition-transform group-open:rotate-90"
        />
        <span className="min-w-0 truncate" title={props.title}>
          {props.title}
        </span>
        {props.meta && <span className="ms-auto text-meta font-normal text-muted">{props.meta}</span>}
      </summary>
      <div className="pt-1 pb-3 ps-5.5">{props.children}</div>
    </details>
  );
}
