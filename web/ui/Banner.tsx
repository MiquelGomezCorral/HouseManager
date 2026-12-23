import { InfoIcon } from '@phosphor-icons/react/Info';
import { XCircleIcon } from '@phosphor-icons/react/XCircle';
import type { ReactNode } from 'react';
import { cx } from './cx.ts';

const tones = {
  danger: { colors: 'bg-down-soft text-down-text', Icon: XCircleIcon, weight: 'fill' },
  // No weight of its own: the app's default applies.
  info: { colors: 'bg-accent-soft text-on-accent-soft', Icon: InfoIcon, weight: undefined },
} as const;

/** One compact line across the full width. A long text wraps rather than being cut. */
export function Banner(props: {
  tone?: keyof typeof tones;
  children: ReactNode;
  /** "name" is the button's accessible name, where its label does not say enough. */
  action?: { label: string; name?: string; onClick: () => void };
  /** "none" inside a live region that already announces it. */
  role?: 'none';
  className?: string;
}) {
  const { colors, Icon, weight } = tones[props.tone ?? 'danger'];
  return (
    <div
      role={props.role ?? 'status'}
      className={cx(
        'flex min-h-7.75 items-center gap-1.75 rounded-control py-1 ps-2.5 pe-1 text-meta font-strong',
        colors,
        props.className,
      )}
    >
      <Icon aria-hidden weight={weight} className="size-3.75 shrink-0" />
      <p className="min-w-0 flex-1 text-pretty wrap-break-word">{props.children}</p>
      {props.action && (
        <button
          type="button"
          onClick={props.action.onClick}
          aria-label={props.action.name}
          className="min-h-6 shrink-0 rounded-chip border border-current px-2 text-chip font-strong"
        >
          {props.action.label}
        </button>
      )}
    </div>
  );
}
