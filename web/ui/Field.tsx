// Labelled inputs. A hint and an error share one line, so an error moves nothing under a hint.
import { CaretDownIcon } from '@phosphor-icons/react/CaretDown';
import { WarningIcon } from '@phosphor-icons/react/Warning';
import { type ComponentProps, type ReactNode, type Ref, useId } from 'react';
import { cx } from './cx.ts';

type FieldText = {
  label: string;
  /** Puts a red star after the label. An optional field has no word. */
  required?: boolean;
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
  'aria-required': true | undefined;
};

/** The look of every field's label, lighter than a group's title. */
export const labelLook = 'mb-1 block text-small text-muted';

/** The star of a required field. The control itself says "required". */
export const Required = () => (
  <span aria-hidden className="ms-0.5 font-heavy text-down-text">
    *
  </span>
);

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
      <label htmlFor={id} className={labelLook}>
        {props.label}
        {props.required && <Required />}
      </label>
      {props.children({
        id,
        'aria-describedby': props.error || props.hint ? noteId : undefined,
        'aria-invalid': props.error ? true : undefined,
        'aria-required': props.required || undefined,
      })}
      <FieldNote id={noteId} hint={props.hint} error={props.error} className={props.noteClassName} />
    </div>
  );
}

export function TextField({
  label,
  required,
  hint,
  error,
  className,
  noteClassName,
  after,
  boxRef,
  ...input
}: FieldText &
  Omit<ComponentProps<'input'>, 'placeholder' | 'required'> & {
    placeholder: string;
    /** A button at the right end of the input, inside it. */
    after?: ReactNode;
    boxRef?: Ref<HTMLSpanElement>;
  }) {
  return (
    <Field
      label={label}
      required={required}
      hint={hint}
      error={error}
      className={className}
      noteClassName={noteClassName}
    >
      {(links) => (
        <span ref={boxRef} className="relative block">
          <input type="text" {...input} {...links} className={cx(controlClass, 'block', after !== undefined && 'pr-10')} />
          {after}
        </span>
      )}
    </Field>
  );
}

export function TimeField({
  label,
  required,
  hint,
  error,
  className,
  ...input
}: FieldText & Omit<ComponentProps<'input'>, 'type' | 'required'>) {
  return (
    <Field label={label} required={required} hint={hint} error={error} className={className}>
      {(links) => <input {...input} {...links} type="time" className={cx(controlClass, 'tabular-nums')} />}
    </Field>
  );
}

export function TextAreaField({
  label,
  required,
  hint,
  error,
  className,
  ...textarea
}: FieldText & Omit<ComponentProps<'textarea'>, 'placeholder' | 'required'> & { placeholder: string }) {
  return (
    <Field label={label} required={required} hint={hint} error={error} className={className}>
      {(links) => (
        <textarea rows={3} {...textarea} {...links} className={cx(controlClass, 'block resize-y py-1.5')} />
      )}
    </Field>
  );
}

export function SelectField({
  label,
  required,
  hint,
  error,
  className,
  placeholder,
  options,
  ...select
}: FieldText &
  Omit<ComponentProps<'select'>, 'required'> & {
    placeholder: string;
    options: readonly { value: string; label: string }[];
  }) {
  return (
    <Field label={label} required={required} hint={hint} error={error} className={className}>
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
