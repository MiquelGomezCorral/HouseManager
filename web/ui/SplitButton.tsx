import { CaretDownIcon } from '@phosphor-icons/react/CaretDown';
import { type ReactNode, useId, useRef, useState } from 'react';
import { Button, type ButtonVariant } from './Button.tsx';
import { Menu, type MenuItem } from './Menu.tsx';

/** The usual action, with the other choices in a menu beside it. */
export function SplitButton(props: {
  children: ReactNode;
  icon?: ReactNode;
  variant?: ButtonVariant;
  busy?: boolean;
  disabled?: boolean;
  onClick: () => void;
  /** The accessible name of the main button, where its text does not say enough. */
  label?: string;
  menuLabel: string;
  items: MenuItem[];
}) {
  const id = useId();
  const caret = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  return (
    <div className="flex w-full gap-0.5">
      <Button
        variant={props.variant}
        icon={props.icon}
        busy={props.busy}
        disabled={props.disabled}
        onClick={props.onClick}
        aria-label={props.label}
        className="min-w-0 flex-1 rounded-r-none"
      >
        {props.children}
      </Button>
      <Button
        ref={caret}
        variant={props.variant}
        disabled={props.disabled || props.busy}
        popoverTarget={id}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={props.menuLabel}
        icon={<CaretDownIcon />}
        onKeyDown={(event) => {
          if (event.key !== 'ArrowDown') return;
          event.preventDefault();
          event.currentTarget.click();
        }}
        className="w-8! rounded-l-none"
      />
      <Menu
        id={id}
        label={props.menuLabel}
        items={props.items}
        anchor={caret}
        onOpenChange={setOpen}
      />
    </div>
  );
}
