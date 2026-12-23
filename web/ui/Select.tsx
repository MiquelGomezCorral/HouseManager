// A closed dropdown: one of its entries is picked, nothing can be typed in.
import { Select } from '@base-ui/react/select';
import { CaretDownIcon } from '@phosphor-icons/react/CaretDown';
import { CheckIcon } from '@phosphor-icons/react/Check';
import { type ComponentProps, useState } from 'react';
import { cx } from './cx.ts';
import { controlClass, Field, type FieldText } from './Field.tsx';
import { listEntry, listGrid, listLayer, listPanel } from './listLook.ts';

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
  defaultValue,
  onValueChange,
  disabled,
  ...trigger
}: FieldText &
  Omit<ComponentProps<typeof Select.Trigger>, 'value' | 'defaultValue' | 'className'> & {
    /** Shown in the closed field while nothing is chosen. */
    placeholder: string;
    options: readonly { value: string; label: string }[];
    name?: string;
    /** "" while nothing is chosen. */
    value?: string;
    defaultValue?: string;
    onValueChange?: (value: string) => void;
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
          disabled={disabled}
          value={value === undefined ? undefined : value || null}
          defaultValue={defaultValue}
          onValueChange={(next) => next !== null && onValueChange?.(next)}
        >
          <Select.Trigger
            {...trigger}
            {...links}
            ref={setButton}
            className={cx(
              controlClass,
              'flex cursor-pointer items-center justify-between gap-2 text-left disabled:cursor-default data-placeholder:text-muted',
            )}
          >
            <Select.Value placeholder={placeholder} className="min-w-0 truncate" />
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
                    <Select.Item key={option.value} value={option.value} label={option.label} className={listEntry}>
                      <Select.ItemText className="col-span-2 truncate">{option.label}</Select.ItemText>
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
