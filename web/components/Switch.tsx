import type { ComponentProps } from 'react';

/** On or off, applied at once. The label is the accessible name; the layout shows the text. */
export function Switch({
  label,
  busy = false,
  onChange,
  ...input
}: Omit<ComponentProps<'input'>, 'type' | 'role'> & { label: string; busy?: boolean }) {
  return (
    <span className="relative inline-flex h-control w-10 shrink-0 items-center">
      <input
        {...input}
        type="checkbox"
        role="switch"
        aria-label={label}
        aria-busy={busy || undefined}
        aria-disabled={busy || undefined}
        onClick={busy ? (event) => event.preventDefault() : input.onClick}
        onChange={busy ? () => {} : onChange}
        className="peer absolute inset-x-0 -inset-y-[3px] z-10 m-0 cursor-pointer appearance-none focus-visible:outline-hidden disabled:cursor-default aria-busy:cursor-progress"
      />
      <span
        aria-hidden
        className="pointer-events-none relative h-6 w-10 rounded-control border border-control-border bg-inset outline-accent transition-colors peer-checked:border-accent peer-checked:bg-accent peer-focus-visible:outline-3 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-accent peer-disabled:opacity-50 peer-aria-busy:opacity-50 *:absolute *:top-[2px] *:left-[2px] *:size-4.5 *:rounded-[4px] *:bg-control-border *:transition-transform peer-checked:*:translate-x-4 peer-checked:*:bg-on-accent forced-colors:*:bg-[CanvasText] forced-colors:peer-checked:bg-[Highlight]"
      >
        <span />
      </span>
    </span>
  );
}
