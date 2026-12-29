// A closed dropdown: one of its entries is picked, nothing can be typed in.
import { Select } from '@base-ui/react/select';
import { CaretDownIcon } from '@phosphor-icons/react/CaretDown';
import { CheckIcon } from '@phosphor-icons/react/Check';
import { type ComponentProps, type ReactNode, useState } from 'react';
import { cx } from '@/web/functions/cx.ts';
import { controlClass, Field, type FieldText } from './Field.tsx';
import { listEntry, listGrid, listLayer, listPanel } from '@/web/constants/listLook.ts';

/** The closed field. Shared with the picker of the days of the month. */
export const pickerClass = cx(
  controlClass,
  'flex cursor-pointer items-center justify-between gap-2 text-left disabled:cursor-default data-placeholder:text-muted',
);

/** The same size in the closed field and in the list. */
const OptionIcon = ({ icon }: { icon: ReactNode }) =>
  icon && (
    <span aria-hidden className="contents [&_svg]:size-4.25 [&_svg]:shrink-0">
      {icon}
    </span>
  );

export function SelectField({
  label,
  required,
  hint,
  error,
  className,
  placeholder,
  options,
  name,
  value,
  onValueChange,
  ...trigger
}: FieldText &
  Omit<ComponentProps<typeof Select.Trigger>, 'value' | 'defaultValue' | 'className'> & {
    /** Shown in the closed field while nothing is chosen. */
    placeholder: string;
    options: readonly { value: string; label: string; icon?: ReactNode }[];
    name?: string;
    /** "" while nothing is chosen. */
    value: string;
    onValueChange: (value: string) => void;
  }) {
  const [button, setButton] = useState<HTMLButtonElement | null>(null);
  return (
    <Field
      label={label}
      required={required}
      hint={hint}
      error={error}
      className={className}
      // A press on the label only focuses, and never opens the list.
      onLabelClick={(event) => {
        event.preventDefault();
        button?.focus();
      }}
    >
      {(links) => (
        <Select.Root
          items={options}
          name={name}
          value={value || null}
          onValueChange={(next) => next !== null && onValueChange(next)}
        >
          <Select.Trigger {...trigger} {...links} ref={setButton} className={pickerClass}>
            <OptionIcon icon={options.find((option) => option.value === value)?.icon} />
            <Select.Value placeholder={placeholder} className="me-auto min-w-0 truncate" />
            <CaretDownIcon aria-hidden className="size-3.75 shrink-0 text-muted" />
          </Select.Trigger>
          {/* Inside a modal dialog, the list has to be part of it to be seen and used. */}
          <Select.Portal container={button?.closest('dialog') ?? undefined}>
            <Select.Positioner
              alignItemWithTrigger={false}
              align="start"
              sideOffset={4}
              collisionPadding={8}
              positionMethod="fixed"
              className={listLayer}
            >
              <Select.Popup className={listPanel}>
                {options.length === 0 && <p className="px-2.5 py-2 text-small text-muted">{placeholder}</p>}
                <Select.List className={listGrid}>
                  {options.map((option) => (
                    <Select.Item
                      key={option.value}
                      value={option.value}
                      label={option.label}
                      className={listEntry}
                    >
                      <Select.ItemText className="col-span-2 flex min-w-0 items-center gap-2">
                        <OptionIcon icon={option.icon} />
                        <span className="truncate">{option.label}</span>
                      </Select.ItemText>
                      <Select.ItemIndicator className="col-start-3">
                        <CheckIcon aria-hidden className="size-4" />
                      </Select.ItemIndicator>
                    </Select.Item>
                  ))}
                </Select.List>
              </Select.Popup>
            </Select.Positioner>
          </Select.Portal>
        </Select.Root>
      )}
    </Field>
  );
}
