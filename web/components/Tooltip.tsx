import { type ReactNode, useEffect, useId, useRef, useState } from 'react';
import { buttonShape, offLook } from './Button.tsx';
import { cx } from '@/web/functions/cx.ts';

/**
 * Plain text that explains itself on hover, on focus and on a tap. Escape hides it.
 * With disabledButton it looks like a button that cannot be used, and the text says why.
 * With mark it is a small state mark in a line of text: 9 px wide, with a 40 px touch area.
 */
export function Tooltip({
  text,
  label,
  disabledButton = false,
  mark = false,
  children,
}: {
  text: string;
  label?: string;
  disabledButton?: boolean;
  mark?: boolean;
  children: ReactNode;
}) {
  const id = useId();
  const root = useRef<HTMLSpanElement>(null);
  // Opened by a click: a tap gives no hover and, on iOS, no focus.
  const [pinned, setPinned] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  // Asked as the focus comes: Chrome calls a clicked button focus-visible after any key press.
  const [tabbed, setTabbed] = useState(false);

  // On the document: a hovered or tapped tooltip need not hold the focus.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      setPinned(false);
      setDismissed(true);
    };
    const onPointerDown = (event: PointerEvent) => {
      if (!root.current!.contains(event.target as Node)) setPinned(false);
    };
    document.addEventListener('keydown', onKeyDown);
    document.addEventListener('pointerdown', onPointerDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('pointerdown', onPointerDown);
    };
  }, []);

  return (
    <span
      ref={root}
      // A row stretches this span: beside the button and the text, the click stays the row's.
      className="group pointer-events-none relative inline-flex justify-center *:pointer-events-auto"
      onPointerEnter={() => {
        setDismissed(false);
      }}
      onFocus={(event) => {
        setDismissed(false);
        setTabbed(event.target.matches(':focus-visible'));
      }}
      onBlur={() => {
        setPinned(false);
        setDismissed(false);
      }}
    >
      <button
        type="button"
        aria-label={label}
        // A screen reader would say a text that is also the name twice.
        aria-describedby={label === text ? undefined : id}
        // aria-disabled, not disabled: it must still take the pointer and the focus.
        aria-disabled={disabledButton || undefined}
        onClick={() => {
          setPinned(!pinned);
          setDismissed(pinned);
        }}
        className={cx(
          'cursor-help!',
          mark
            ? // The touch area stops short of what is left of the mark and runs over the text after it.
              'relative flex h-5 w-2.25 items-center rounded-chip after:absolute after:-inset-y-2.5 after:-right-5.5 after:-left-2.25'
            : cx(
                'min-h-control w-full px-3 [&>svg]:size-4.25',
                disabledButton
                  ? cx(buttonShape, offLook)
                  : 'inline-flex items-center justify-center gap-1.75 rounded-control text-small whitespace-nowrap text-muted',
              ),
        )}
      >
        {children}
      </button>
      {/* The padding bridges the gap, so the pointer can move onto the text. */}
      <span
        role="tooltip"
        id={id}
        className={cx(
          'absolute bottom-full z-20 w-max max-w-52 pb-1.5',
          // A mark sits near the left edge, so its text opens to the right.
          mark ? 'left-0' : 'right-0',
          pinned ? 'visible' : 'invisible',
          // Focus from the keyboard only: a click leaves the focus, and its second click closes.
          !dismissed && cx('group-hover:visible', tabbed && 'group-has-focus-visible:visible'),
        )}
      >
        <span className="block rounded-control border border-transparent bg-ink px-2.5 py-1.5 text-meta font-semibold text-background">
          {text}
        </span>
      </span>
    </span>
  );
}
