// The days of the month a reminder goes out on: a closed field that opens 1 to 31, in rows of seven
// like a calendar.
import { Popover } from '@base-ui/react/popover';
import { CaretDownIcon } from '@phosphor-icons/react/CaretDown';
import { CheckIcon } from '@phosphor-icons/react/Check';
import { useRef } from 'react';
import { Field, type FieldText } from '@/web/components/Field.tsx';
import { pickerClass } from '@/web/components/Select.tsx';
import { listLayer, listSurface, tile, tileCheck } from '@/web/constants/listLook.ts';
import { cx } from '@/web/functions/cx.ts';

const DAYS = Array.from({ length: 31 }, (_, index) => index + 1);

export function MonthDayPicker({
  value,
  onChange,
  placeholder,
  ...field
}: FieldText & {
  value: number[];
  onChange: (days: number[]) => void;
  /** Shown in the closed field while no day is chosen. */
  placeholder: string;
}) {
  const trigger = useRef<HTMLButtonElement>(null);
  const chosenDays = value.join(', ');
  const toggle = (day: number) =>
    onChange(value.includes(day) ? value.filter((other) => other !== day) : [...value, day].sort((a, b) => a - b));
  return (
    <Field
      {...field}
      // A press on the label only focuses, and never opens the days.
      onLabelClick={(event) => {
        event.preventDefault();
        trigger.current?.focus();
      }}
    >
      {(links) => (
        <Popover.Root>
          <Popover.Trigger
            {...links}
            ref={trigger}
            // As the closed dropdowns are: a plain button cannot be required or refused.
            role="combobox"
            data-refused={field.error ? true : undefined}
            data-placeholder={chosenDays ? undefined : true}
            title={chosenDays || undefined}
            className={pickerClass}
            onKeyDown={(event) => {
              if (event.key !== 'ArrowDown') return;
              event.preventDefault();
              event.currentTarget.click();
            }}
          >
            <span className="min-w-0 truncate">{chosenDays || placeholder}</span>
            <CaretDownIcon aria-hidden className="size-3.75 shrink-0 text-muted" />
          </Popover.Trigger>
          <Popover.Portal>
            <Popover.Positioner
              align="start"
              sideOffset={4}
              collisionPadding={8}
              positionMethod="fixed"
              className={listLayer}
            >
              {/* In a window narrower than seven tiles, the tiles narrow to fit. */}
              <Popover.Popup
                aria-label={field.label}
                className={cx(
                  listSurface,
                  'grid max-w-(--available-width) grid-cols-[repeat(7,minmax(0,2.5rem))] gap-1',
                )}
              >
                {DAYS.map((day) => {
                  const chosen = value.includes(day);
                  return (
                    <button
                      key={day}
                      type="button"
                      aria-pressed={chosen}
                      data-chosen={chosen || undefined}
                      onClick={() => toggle(day)}
                      className={tile}
                    >
                      {day}
                      {chosen && <CheckIcon aria-hidden className={tileCheck} />}
                    </button>
                  );
                })}
              </Popover.Popup>
            </Popover.Positioner>
          </Popover.Portal>
        </Popover.Root>
      )}
    </Field>
  );
}
