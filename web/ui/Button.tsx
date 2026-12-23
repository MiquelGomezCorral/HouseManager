import { CircleNotchIcon } from '@phosphor-icons/react/CircleNotch';
import type { ComponentProps, ReactNode } from 'react';
import { cx } from './cx.ts';

const variants = {
  primary: 'border-transparent [--fill:var(--color-accent)] text-on-accent',
  soft: 'border-transparent [--fill:var(--color-soft)] text-ink',
  tonal: 'border-transparent [--fill:var(--color-accent-soft)] text-on-accent-soft',
  quiet: 'border-control-border [--fill:var(--color-surface)] text-ink',
  ghost: 'border-transparent [--fill:transparent] text-accent',
  plain: 'border-transparent [--fill:transparent] text-muted',
  danger: 'border-transparent [--fill:var(--color-danger)] text-on-danger',
  remove: 'border-down-text [--fill:var(--color-surface)] text-down-text',
};

export type ButtonVariant = keyof typeof variants;

/** What every button is shaped like. The "after" grows the touch target to 40 px, not the button. */
export const buttonShape =
  'relative inline-flex items-center justify-center gap-1.75 rounded-control border bg-(--fill) text-small font-strong whitespace-nowrap pointer-coarse:after:absolute pointer-coarse:after:inset-x-0 pointer-coarse:after:-inset-y-[4px]';
/** The look of a button that cannot be used. */
export const offLook = 'border-transparent text-muted [--fill:var(--color-soft)]';

type ButtonProps = ComponentProps<'button'> & {
  variant?: ButtonVariant;
  /** "lg" is for dialog footers. */
  size?: 'md' | 'lg';
  /** Shows a spinner and ignores clicks, but keeps the focus. */
  busy?: boolean;
  icon?: ReactNode;
  /** Makes it a link with the look of the button. */
  href?: string;
};

/** A button with an icon and no children is square; give it an aria-label, also its tooltip. */
export function Button({
  variant = 'soft',
  size = 'md',
  busy = false,
  icon,
  children,
  className,
  disabled,
  onClick,
  type = 'button',
  href,
  ...rest
}: ButtonProps) {
  const off = disabled || busy;
  const bare = variant === 'ghost' || variant === 'plain';
  const classes = cx(
    buttonShape,
    'shrink-0',
    size === 'lg' ? 'min-h-tap min-w-29' : 'min-h-control',
    children === undefined ? 'w-control' : 'px-3',
    off
      ? bare
        ? 'border-transparent text-muted [--fill:transparent]'
        : offLook
      : cx(variants[variant], 'hover:bg-[color-mix(in_srgb,var(--fill),var(--color-ink)_9%)]'),
    busy && 'cursor-progress',
    className,
  );
  const content = (
    <>
      {busy ? (
        <CircleNotchIcon aria-hidden className="size-4.25 shrink-0 animate-spin" />
      ) : (
        icon && (
          <span aria-hidden className="contents [&_svg]:size-4.25 [&_svg]:shrink-0">
            {icon}
          </span>
        )
      )}
      {children}
    </>
  );
  if (href !== undefined) {
    return (
      <a {...(rest as ComponentProps<'a'>)} href={href} className={classes}>
        {content}
      </a>
    );
  }
  return (
    <button
      title={children === undefined ? rest['aria-label'] : undefined}
      {...rest}
      type={type}
      disabled={disabled}
      aria-disabled={busy || undefined}
      aria-busy={busy || undefined}
      onClick={busy ? (event) => event.preventDefault() : onClick}
      className={classes}
    >
      {content}
    </button>
  );
}
