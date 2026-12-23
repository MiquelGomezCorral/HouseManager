import { type KeyboardEvent, type RefObject, type ToggleEvent, useRef } from 'react';

export type MenuItem = { label: string; hint?: string; disabled?: boolean; onSelect: () => void };

function place(menu: HTMLElement, anchor: HTMLElement) {
  const at = anchor.getBoundingClientRect();
  const below = at.bottom + 6;
  const fits = below + menu.offsetHeight <= window.innerHeight - 8;
  const top = fits ? below : at.top - 6 - menu.offsetHeight;
  const left = Math.min(at.right, window.innerWidth - 8) - menu.offsetWidth;
  menu.style.top = `${Math.max(8, top)}px`;
  menu.style.left = `${Math.max(8, left)}px`;
}

/**
 * A native popover of actions under its trigger, which points at it with popoverTarget.
 * The browser handles Escape, outside clicks and the return of focus.
 */
export function Menu(props: {
  id: string;
  label: string;
  items: MenuItem[];
  anchor: RefObject<HTMLElement | null>;
  onOpenChange: (open: boolean) => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const enabled = () =>
    Array.from(ref.current!.querySelectorAll<HTMLButtonElement>('button:not(:disabled)'));

  function onToggle(event: ToggleEvent<HTMLDivElement>) {
    const open = event.newState === 'open';
    props.onOpenChange(open);
    if (!open) return;
    const menu = ref.current!;
    place(menu, props.anchor.current!);
    menu.style.visibility = '';
    enabled()[0]?.focus();
    // The menu is fixed to the window, so it closes when the page scrolls under it.
    window.addEventListener(
      'scroll',
      // By then the menu may be closed, or gone with its row.
      () => menu.matches(':popover-open') && menu.togglePopover(false),
      { capture: true, once: true },
    );
  }

  function onKeyDown(event: KeyboardEvent) {
    const items = enabled();
    const at = items.indexOf(document.activeElement as HTMLButtonElement);
    const next = { ArrowDown: at + 1, ArrowUp: at - 1, Home: 0, End: -1 }[event.key];
    if (next !== undefined) {
      event.preventDefault();
      items.at(next % items.length)?.focus();
    } else if (event.key === 'Tab') {
      ref.current!.togglePopover(false);
    }
  }

  return (
    <div
      ref={ref}
      id={props.id}
      popover="auto"
      role="menu"
      aria-label={props.label}
      // Hidden until placed, so it never shows in the wrong spot.
      onBeforeToggle={(event) => {
        if (event.newState === 'open') ref.current!.style.visibility = 'hidden';
      }}
      onToggle={onToggle}
      onKeyDown={onKeyDown}
      className="fixed inset-auto m-0 w-45 rounded-card border border-border bg-raised p-1 text-ink shadow-menu"
    >
      {props.items.map((item) => (
        <button
          key={item.label}
          type="button"
          role="menuitem"
          tabIndex={-1}
          disabled={item.disabled}
          onClick={() => {
            ref.current!.togglePopover(false);
            item.onSelect();
          }}
          className="flex min-h-control w-full items-center justify-between gap-2.5 rounded-control px-2.5 text-left text-small font-strong focus:bg-accent-soft focus:text-on-accent-soft focus-visible:-outline-offset-3 enabled:hover:bg-accent-soft enabled:hover:text-on-accent-soft disabled:text-muted"
        >
          <span className="truncate" title={item.label}>
            {item.label}
          </span>
          {item.hint && <span className="text-meta font-normal text-muted">{item.hint}</span>}
        </button>
      ))}
    </div>
  );
}
