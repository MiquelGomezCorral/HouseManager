// State marks. Each state has its own shape, so none depends on colour alone.
import type { ReactNode } from 'react';
import { cx } from '@/web/functions/cx.ts';

const spinner = 'animate-spin rounded-full border-[2.5px] border-info-mark border-r-transparent bg-surface';

const marks = {
  up: 'rounded-full bg-ok-mark',
  down: 'rounded-full border-[2.5px] border-down-mark bg-surface',
  starting: spinner,
  checking: 'scale-85 rotate-45 rounded-[2px] bg-warn-mark',
  sent: 'rounded-full bg-ok-mark',
  sending: spinner,
  failed: 'rounded-full border-2 border-down-mark bg-surface',
  // A bar for "not sent yet", a triangle for "may have been sent".
  unsent: 'scale-y-40 rounded-[1px] bg-muted',
  unknown: 'bg-warn-mark [clip-path:polygon(50%_0,100%_100%,0_100%)]',
  // Two upright bars: a reminder that is switched off.
  paused: 'bg-[linear-gradient(90deg,var(--color-muted)_35%,transparent_35%_65%,var(--color-muted)_65%)]',
};

export type Status = keyof typeof marks;

/** Without a label the dot is decoration and the text beside it names the state. */
export function StatusDot(props: { status: Status; label?: string; small?: boolean; className?: string }) {
  return (
    <span
      role={props.label ? 'img' : undefined}
      aria-label={props.label}
      aria-hidden={props.label ? undefined : true}
      className={cx(
        'inline-block shrink-0 forced-color-adjust-none',
        props.small ? 'size-2.25' : 'size-2.75',
        marks[props.status],
        props.className,
      )}
    />
  );
}

/** The device icon with its state badge. */
export function IconTile(props: { icon: ReactNode; status: Status; statusLabel: string }) {
  return (
    <span className="relative grid size-tap place-items-center rounded-control border border-border bg-inset max-sm:size-8.5">
      <span aria-hidden className="contents [&_svg]:size-5.25">
        {props.icon}
      </span>
      <StatusDot
        status={props.status}
        label={props.statusLabel}
        className="absolute -right-1 -bottom-1 shadow-[0_0_0_2px_var(--color-surface)]"
      />
    </span>
  );
}
