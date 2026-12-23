import { type ReactNode, useId } from 'react';
import { cx } from './cx.ts';
import { FieldNote, labelLook } from './Field.tsx';

// Shared with the weekday picker.
export const segmentGroup = 'flex min-h-control rounded-control border border-control-border bg-surface';
// On a phone the "after" takes in the group's border, for a 40 px touch target.
export const segment =
  'max-sm:after:absolute max-sm:after:inset-x-0 max-sm:after:-inset-y-px relative flex min-w-0 flex-1 cursor-pointer items-center justify-center border-l border-control-border text-small font-strong first:rounded-l-[7px] first:border-l-0 last:rounded-r-[7px] has-checked:bg-accent has-checked:text-on-accent has-focus-visible:z-10 has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-accent has-disabled:cursor-default has-disabled:opacity-60 forced-colors:has-checked:bg-[Highlight] forced-colors:has-checked:text-[HighlightText] forced-colors:has-checked:forced-color-adjust-none forced-colors:has-checked:outline-[Highlight]';

/** A few exclusive choices side by side: native radios. */
export function Segmented<T extends string>(props: {
  label: string;
  options: readonly { value: T; label: string; icon?: ReactNode }[];
  value: T;
  onChange: (value: T) => void;
  disabled?: boolean;
  error?: string;
}) {
  const id = useId();
  return (
    <fieldset
      disabled={props.disabled}
      aria-describedby={props.error ? id : undefined}
      className="min-w-0"
    >
      <legend className={labelLook}>{props.label}</legend>
      <div className={cx(segmentGroup, props.error && 'border-down-text')}>
        {props.options.map((option) => (
          <label key={option.value} className={cx(segment, 'gap-1.5 px-2 max-sm:gap-1 max-sm:px-0.5 [&_svg]:size-4.25 [&_svg]:shrink-0')}>
            <input
              type="radio"
              name={id}
              className="sr-only"
              checked={option.value === props.value}
              onChange={() => props.onChange(option.value)}
            />
            {option.icon}
            <span className="truncate" title={option.label}>
              {option.label}
            </span>
          </label>
        ))}
      </div>
      <FieldNote id={id} error={props.error} />
    </fieldset>
  );
}
