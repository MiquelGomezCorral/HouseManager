import { type KeyboardEvent, type ReactNode, type RefObject, type ToggleEvent, useRef } from 'react';
import { cx } from './cx.ts';

export type MenuItem = { label: string; hint?: ReactNode; disabled?: boolean; onSelect: () => void };

function place(menu: HTMLElement, anchor: HTMLElement, wide: boolean) {
  const at = anchor.getBoundingClientRect();
  const below = at.bottom + 6;
  const fits = below + menu.offsetHeight <= window.innerHeight - 8;
  const top = fits ? below : at.top - 6 - menu.offsetHeight;
  // A wide menu belongs to a trigger at the left of its form, and stays on that side.
  const left = wide
    ? Math.min(at.left, window.innerWidth - 8 - menu.offsetWidth)
    : Math.min(at.right, window.innerWidth - 8) - menu.offsetWidth;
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
  /** For items whose hint is as long as an address. */
  wide?: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const enabled = () =>
    Array.from(ref.current!.querySelectorAll<HTMLButtonElement>('button:not(:disabled)'));

  function onToggle(event: ToggleEvent<HTMLDivElement>) {
    const open = event.newState === 'open';
    props.onOpenChange(open);
    if (!open) return;
    const menu = ref.current!;
    place(menu, props.anchor.current!, !!props.wide);
    menu.style.visibility = '';
    enabled()[0]?.focus();
    // The menu is fixed to the window, so it closes when the page scrolls under it, though
    // not when its own long list does.
    const scrolled = new AbortController();
    window.addEventListener(
      'scroll',
      (scroll) => {
        if (menu.contains(scroll.target as Node)) return;
        scrolled.abort();
        // By then the menu may be closed, or gone with its row.
        if (menu.matches(':popover-open')) menu.togglePopover(false);
      },
      { capture: true, signal: scrolled.signal },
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
      className={cx(
        'fixed inset-auto m-0 max-h-[min(20rem,calc(100dvh-1rem))] overflow-y-auto rounded-card border border-border bg-raised p-1 text-ink shadow-menu',
        // Scrolling past an end must not reach the page, whose scroll closes the menu.
        'overscroll-contain',
        // One grid for all items, so their hints start at one left edge.
        'grid-cols-[minmax(0,1fr)_auto] gap-x-2.5 open:grid',
        props.wide ? 'w-72 max-w-[calc(100vw-1rem)]' : 'w-45',
      )}
    >
      {props.items.map((item, index) => (
        <button
          // Two machines can share a label.
          key={`${index} ${item.label}`}
          type="button"
          role="menuitem"
          tabIndex={-1}
          disabled={item.disabled}
          onClick={() => {
            ref.current!.togglePopover(false);
            item.onSelect();
          }}
          className="col-span-full grid min-h-control w-full grid-cols-subgrid items-center rounded-control px-2.5 text-left text-small font-strong focus:bg-accent-soft focus:text-on-accent-soft focus-visible:-outline-offset-3 enabled:hover:bg-accent-soft enabled:hover:text-on-accent-soft disabled:text-muted"
        >
          <span className={cx('truncate', !item.hint && 'col-span-full')} title={item.label}>
            {item.label}
          </span>
          {item.hint && <span className="text-meta font-normal text-muted">{item.hint}</span>}
        </button>
      ))}
    </div>
  );
}
