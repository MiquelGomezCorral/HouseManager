// State marks. Each state has its own shape, so none depends on colour alone.
import { ArrowsClockwiseIcon } from '@phosphor-icons/react/ArrowsClockwise';
import { CheckCircleIcon } from '@phosphor-icons/react/CheckCircle';
import { CircleDashedIcon } from '@phosphor-icons/react/CircleDashed';
import { MinusCircleIcon } from '@phosphor-icons/react/MinusCircle';
import { XCircleIcon } from '@phosphor-icons/react/XCircle';
import type { ReactNode } from 'react';
import { cx } from './cx.ts';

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
};

export type Status = keyof typeof marks;

/** Without a label the dot is decoration and the text beside it names the state. */
export function StatusDot(props: {
  status: Status;
  label?: string;
  small?: boolean;
  className?: string;
}) {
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

const lines = {
  ok: { Icon: CheckCircleIcon, weight: 'fill', mark: 'text-ok-text', result: '' },
  failed: { Icon: XCircleIcon, weight: 'fill', mark: 'text-down-text', result: 'text-down-text' },
  retrying: { Icon: ArrowsClockwiseIcon, weight: undefined, mark: 'text-pending-text', result: 'text-pending-text' },
  off: { Icon: MinusCircleIcon, weight: 'fill', mark: 'text-muted', result: 'text-muted' },
  checking: { Icon: CircleDashedIcon, weight: undefined, mark: 'text-muted', result: 'text-muted' },
} as const;

/** One line of a status list, such as a route: mark, name, value and result. */
export function StatusLine(props: {
  state: keyof typeof lines;
  name: string;
  value: string;
  result: string;
}) {
  const { Icon, weight, mark, result } = lines[props.state];
  return (
    <li className="grid min-h-4.75 grid-cols-[0.875rem_3.625rem_minmax(0,1fr)_auto] items-center gap-x-1.75 text-meta tabular-nums">
      <Icon aria-hidden weight={weight} className={cx('size-3.5', mark)} />
      <span className="truncate font-strong" title={props.name}>
        {props.name}
      </span>
      <span className="truncate text-muted" title={props.value}>
        {props.value}
      </span>
      <span className={result}>{props.result}</span>
    </li>
  );
}
