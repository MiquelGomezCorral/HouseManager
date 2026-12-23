import { useId } from 'react';
import { cx } from './cx.ts';
import { FieldNote, labelLook, Required } from './Field.tsx';
import { segment, segmentGroup } from './Segmented.tsx';

export const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

/** Any set of weekdays, 1 (Monday) to 7: native checkboxes. */
export function WeekdayPicker(props: {
  label: string;
  value: number[];
  onChange: (days: number[]) => void;
  disabled?: boolean;
  error?: string;
  /** Puts a red star after the label. */
  required?: boolean;
}) {
  const id = useId();
  const toggle = (day: number) =>
    props.onChange(
      props.value.includes(day)
        ? props.value.filter((other) => other !== day)
        : [...props.value, day].sort(),
    );
  return (
    <fieldset
      disabled={props.disabled}
      aria-describedby={props.error ? id : undefined}
      className="min-w-0"
    >
      <legend className={labelLook}>
        {props.label}
        {props.required && <Required />}
      </legend>
      <div className={cx(segmentGroup, props.error && 'border-down-text')}>
        {DAYS.map((name, index) => (
          // The underline marks a chosen day without relying on colour.
          <label key={name} className={cx(segment, 'underline-offset-4 has-checked:underline')}>
            <input
              type="checkbox"
              className="sr-only"
              checked={props.value.includes(index + 1)}
              onChange={() => toggle(index + 1)}
            />
            <span aria-hidden>{name.slice(0, 3)}</span>
            <span className="sr-only">{name}</span>
          </label>
        ))}
      </div>
      <FieldNote id={id} error={props.error} />
    </fieldset>
  );
}
