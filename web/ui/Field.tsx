// Labelled inputs. A hint and an error share one line, so an error moves nothing under a hint.
import { CaretDownIcon } from '@phosphor-icons/react/CaretDown';
import { WarningIcon } from '@phosphor-icons/react/Warning';
import { type ComponentProps, type ReactNode, useId } from 'react';
import { cx } from './cx.ts';

type FieldText = {
  label: string;
  /** A word after the label, such as "required" or "optional". */
  tag?: string;
  hint?: string;
  error?: string;
  className?: string;
  /** For the hint and error line, such as a height kept for a longer text. */
  noteClassName?: string;
};

type ControlLinks = {
  id: string;
  'aria-describedby': string | undefined;
  'aria-invalid': true | undefined;
};

// 16 px on touch screens keeps iOS from zooming the page on focus.
const controlClass =
  'min-h-control w-full min-w-0 rounded-control border border-control-border bg-raised px-2.5 text-field text-ink disabled:bg-inset disabled:text-muted aria-invalid:border-down-text pointer-coarse:text-[1rem]';

export function FieldNote(props: { id: string; hint?: string; error?: string; className?: string }) {
  const { id, hint, error } = props;
  if (!error && !hint) return null;
  return (
    <p
      id={id}
      className={cx('mt-1 text-meta', error ? 'flex items-start gap-1 text-down-text' : 'text-muted', props.className)}
    >
      {error && <WarningIcon aria-hidden className="mt-0.75 size-3.25 shrink-0" />}
      {error ?? hint}
    </p>
  );
}

function Field(props: FieldText & { children: (links: ControlLinks) => ReactNode }) {
  const id = useId();
  const noteId = `${id}-note`;
  return (
    <div className={cx('min-w-0', props.className)}>
      <label htmlFor={id} className="mb-1 block text-small font-bold">
        {props.label}
        {/* The space is real, so the name reads "Name required", not "Namerequired". */}
        {props.tag && <span className="ms-1 text-chip font-normal text-muted"> {props.tag}</span>}
      </label>
      {props.children({
        id,
        'aria-describedby': props.error || props.hint ? noteId : undefined,
        'aria-invalid': props.error ? true : undefined,
      })}
      <FieldNote id={noteId} hint={props.hint} error={props.error} className={props.noteClassName} />
    </div>
  );
}

export function TextField({
  label,
  tag,
  hint,
  error,
  className,
  noteClassName,
  ...input
}: FieldText & Omit<ComponentProps<'input'>, 'placeholder'> & { placeholder: string }) {
  return (
    <Field
      label={label}
      tag={tag}
      hint={hint}
      error={error}
      className={className}
      noteClassName={noteClassName}
    >
      {(links) => <input type="text" {...input} {...links} className={controlClass} />}
    </Field>
  );
}

export function TimeField({
  label,
  tag,
  hint,
  error,
  className,
  ...input
}: FieldText & Omit<ComponentProps<'input'>, 'type'>) {
  return (
    <Field label={label} tag={tag} hint={hint} error={error} className={className}>
      {(links) => <input {...input} {...links} type="time" className={cx(controlClass, 'tabular-nums')} />}
    </Field>
  );
}

export function TextAreaField({
  label,
  tag,
  hint,
  error,
  className,
  ...textarea
}: FieldText & Omit<ComponentProps<'textarea'>, 'placeholder'> & { placeholder: string }) {
  return (
    <Field label={label} tag={tag} hint={hint} error={error} className={className}>
      {(links) => (
        <textarea rows={3} {...textarea} {...links} className={cx(controlClass, 'block resize-y py-1.5')} />
      )}
    </Field>
  );
}

export function SelectField({
  label,
  tag,
  hint,
  error,
  className,
  placeholder,
  options,
  ...select
}: FieldText &
  ComponentProps<'select'> & {
    placeholder: string;
    options: readonly { value: string; label: string }[];
  }) {
  return (
    <Field label={label} tag={tag} hint={hint} error={error} className={className}>
      {(links) => (
        <span className="relative block">
          <select
            defaultValue={select.value === undefined ? '' : undefined}
            {...select}
            {...links}
            className={cx(controlClass, "appearance-none pr-8 has-[option[value='']:checked]:text-muted")}
          >
            <option value="" disabled>
              {placeholder}
            </option>
            {options.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
          <CaretDownIcon
            aria-hidden
            className="pointer-events-none absolute top-1/2 right-2.5 size-3.75 -translate-y-1/2 text-muted"
          />
        </span>
      )}
    </Field>
  );
}
