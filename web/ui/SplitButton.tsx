import { CaretDownIcon } from '@phosphor-icons/react/CaretDown';
import type { ReactNode } from 'react';
import { Button, type ButtonVariant } from './Button.tsx';
import type { MenuItem } from './Menu.tsx';
import { MenuButton } from './MenuButton.tsx';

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
      <MenuButton
        variant={props.variant}
        disabled={props.disabled || props.busy}
        aria-label={props.menuLabel}
        icon={<CaretDownIcon />}
        className="w-8! rounded-l-none max-sm:after:absolute max-sm:after:-inset-x-[5px]! max-sm:after:inset-y-0"
        menuLabel={props.menuLabel}
        items={props.items}
      />
    </div>
  );
}
