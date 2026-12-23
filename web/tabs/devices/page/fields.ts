// How the fields of the device page are wired to the form.
import type { Draft } from './draft.ts';

/** What a group with fields gets from the page. */
export type FormProps = {
  draft: Draft;
  errors: Record<string, string>;
  set: (change: Partial<Draft>) => void;
};

/** Names that are not prose: no correction and no capital letter from the keyboard. */
export const exact = {
  autoCapitalize: 'none',
  autoComplete: 'off',
  autoCorrect: 'off',
  spellCheck: false,
} as const;

export function fieldProps(errors: Record<string, string>) {
  /** The props every field needs: its name, error, value and change. */
  const typed = (name: string, value: string, onValueChange: (value: string) => void) => ({
    name,
    error: errors[name],
    value,
    onValueChange,
  });
  /** The same for a native input, whose change is an event. */
  const field = (name: string, value: string, onChange: (value: string) => void) => {
    const { onValueChange: _taken, ...props } = typed(name, value, onChange);
    return { ...props, onChange: (event: { target: { value: string } }) => onChange(event.target.value) };
  };
  return { typed, field };
}
