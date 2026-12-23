import { type ComponentProps, type RefObject, useId, useRef, useState } from 'react';
import { Button } from './Button.tsx';
import { Menu, type MenuItem } from './Menu.tsx';

/** A button that opens a menu: by click, Enter, Space or the Down arrow. */
export function MenuButton({
  menuLabel,
  items,
  anchor,
  fit,
  empty,
  ...button
}: ComponentProps<typeof Button> & {
  menuLabel: string;
  items: MenuItem[];
  /** What the menu opens under, when not the button itself. */
  anchor?: RefObject<HTMLElement | null>;
  fit?: boolean;
  empty?: string;
}) {
  const id = useId();
  const trigger = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button
        {...button}
        ref={trigger}
        popoverTarget={id}
        aria-haspopup="menu"
        aria-expanded={open}
        onKeyDown={(event) => {
          if (event.key !== 'ArrowDown') return;
          event.preventDefault();
          event.currentTarget.click();
        }}
      />
      <Menu
        id={id}
        label={menuLabel}
        items={items}
        anchor={anchor ?? trigger}
        fit={fit}
        empty={empty}
        onOpenChange={setOpen}
      />
    </>
  );
}
