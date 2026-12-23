import { ArrowSquareOutIcon } from '@phosphor-icons/react/ArrowSquareOut';
import { InfoIcon } from '@phosphor-icons/react/Info';
import { XCircleIcon } from '@phosphor-icons/react/XCircle';
import type { ReactNode } from 'react';
import { cx } from '@/web/functions/cx.ts';

const tones = {
  danger: { colors: 'bg-down-soft text-down-text', Icon: XCircleIcon, weight: 'fill' },
  // No weight of its own: the app's default applies.
  info: { colors: 'bg-accent-soft text-on-accent-soft', Icon: InfoIcon, weight: undefined },
} as const;

/** One compact line across the full width. A long text wraps rather than being cut. */
export function Banner(props: {
  tone?: keyof typeof tones;
  children: ReactNode;
  /**
   * "name" is the accessible name, where the label does not say enough. With "href" the action
   * is a link that opens in a new tab.
   */
  action?: { label: string; name?: string; onClick?: () => void; href?: string };
  /** "none" inside a live region that already announces it. */
  role?: 'none';
  className?: string;
}) {
  const { colors, Icon, weight } = tones[props.tone ?? 'danger'];
  // On a phone the "after" grows the touch target to 40 px, not the button.
  const actionClass =
    'relative inline-flex min-h-6 shrink-0 items-center rounded-chip border border-current px-2 text-chip font-strong max-sm:after:absolute max-sm:after:inset-x-0 max-sm:after:-inset-y-[9px]';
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
      {props.action &&
        (props.action.href ? (
          <a
            href={props.action.href}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={props.action.name}
            className={cx(actionClass, 'gap-1')}
          >
            {props.action.label}
            <ArrowSquareOutIcon aria-hidden className="size-3" />
          </a>
        ) : (
          <button
            type="button"
            onClick={props.action.onClick}
            aria-label={props.action.name}
            className={actionClass}
          >
            {props.action.label}
          </button>
        ))}
    </div>
  );
}
