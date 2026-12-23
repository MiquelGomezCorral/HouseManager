import { Fragment, type KeyboardEvent, type ReactNode, type RefObject, type ToggleEvent, useRef } from 'react';
import { cx } from './cx.ts';

export type MenuItem = {
  label: string;
  hint?: ReactNode;
  icon?: ReactNode;
  danger?: boolean;
  /** A line above it, where another group of items begins. */
  separated?: boolean;
  /** Indented under the item above. */
  sub?: boolean;
  disabled?: boolean;
  onSelect: () => void;
};

/** Room under a field below which its list opens above it instead. */
const LEAST_ROOM = 160;

function place(menu: HTMLElement, anchor: HTMLElement, fit: boolean) {
  const at = anchor.getBoundingClientRect();
  const below = at.bottom + (fit ? 4 : 6);
  if (fit) {
    // A list of a field: under it, as wide, and as tall as the room there.
    const room = window.innerHeight - below - 8;
    menu.style.width = `${at.width}px`;
    menu.style.maxHeight = room >= LEAST_ROOM ? `${Math.min(320, room)}px` : '';
  }
  const fits = below + menu.offsetHeight <= window.innerHeight - 8;
  const top = fits ? below : at.top - 6 - menu.offsetHeight;
  const left = fit ? at.left : Math.min(at.right, window.innerWidth - 8) - menu.offsetWidth;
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
  /** As wide as the anchor, a field, and drawn as a layer over its card. */
  fit?: boolean;
  /** Said when there is no item. */
  empty?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const enabled = () =>
    Array.from(ref.current!.querySelectorAll<HTMLButtonElement>('button:not(:disabled)'));

  function onToggle(event: ToggleEvent<HTMLDivElement>) {
    const open = event.newState === 'open';
    props.onOpenChange(open);
    if (!open) return;
    const menu = ref.current!;
    place(menu, props.anchor.current!, !!props.fit);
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
        'fixed inset-auto m-0 max-h-[min(20rem,calc(100dvh-1rem))] max-sm:max-h-[min(23.5rem,calc(100dvh-1rem))] overflow-y-auto border p-1 text-ink shadow-menu',
        props.fit ? 'rounded-control border-control-border bg-layer' : 'w-45 rounded-card border-border bg-raised',
        // Scrolling past an end must not reach the page, whose scroll closes the menu.
        'overscroll-contain',
        // One grid for all items, so their hints start at one left edge.
        'grid-cols-[minmax(0,1fr)_auto] content-start gap-x-2.5 open:grid',
      )}
    >
      {props.items.length === 0 && props.empty && (
        <p className="col-span-full px-2.5 py-2 text-small text-muted">{props.empty}</p>
      )}
      {props.items.map((item, index) => (
        // Two machines can share a label.
        <Fragment key={`${index} ${item.label}`}>
          {item.separated && <div role="separator" className="col-span-full my-1 border-t border-border" />}
          <button
            type="button"
            role="menuitem"
            tabIndex={-1}
            disabled={item.disabled}
            onClick={() => {
              ref.current!.togglePopover(false);
              item.onSelect();
            }}
            className={cx(
              'col-span-full grid min-h-control w-full grid-cols-subgrid items-center rounded-control px-2.5 text-left text-small font-strong focus:bg-accent-soft focus:text-on-accent-soft focus-visible:-outline-offset-3 enabled:hover:bg-accent-soft enabled:hover:text-on-accent-soft disabled:text-muted',
              item.danger && 'text-down-text',
              item.sub && 'ps-8.75 font-normal text-muted',
            )}
          >
            <span
              className={cx('flex min-w-0 items-center gap-2 [&_svg]:size-4.25 [&_svg]:shrink-0', !item.hint && 'col-span-full')}
              title={item.label}
            >
              {item.icon}
              <span className="truncate">{item.label}</span>
            </span>
            {item.hint && <span className="text-meta font-normal text-muted">{item.hint}</span>}
          </button>
        </Fragment>
      ))}
    </div>
  );
}
