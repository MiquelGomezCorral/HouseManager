import { type ComponentProps, useId, useRef, useState } from 'react';
import { Button } from './Button.tsx';
import { Menu, type MenuItem } from './Menu.tsx';

/** A button that opens a menu: by click, Enter, Space or the Down arrow. */
export function MenuButton({
  menuLabel,
  items,
  wide,
  ...button
}: ComponentProps<typeof Button> & { menuLabel: string; items: MenuItem[]; wide?: boolean }) {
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
      <Menu id={id} wide={wide} label={menuLabel} items={items} anchor={trigger} onOpenChange={setOpen} />
    </>
  );
}
