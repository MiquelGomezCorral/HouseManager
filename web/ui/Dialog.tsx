import { WarningIcon } from '@phosphor-icons/react/Warning';
import { XIcon } from '@phosphor-icons/react/X';
import { type ReactNode, useId, useLayoutEffect, useRef } from 'react';
import { Banner } from './Banner.tsx';
import { Button } from './Button.tsx';
import { cx } from './cx.ts';

/** Whether the pointer is off the dialog's box: on its backdrop, whose events the dialog gets. */
function isOutside(event: { currentTarget: Element; target: EventTarget; clientX: number; clientY: number }) {
  const box = event.currentTarget.getBoundingClientRect();
  const { clientX: x, clientY: y } = event;
  return event.target === event.currentTarget && (x < box.left || x > box.right || y < box.top || y > box.bottom);
}

/**
 * A centred modal on the native dialog, open for as long as it is mounted. The title and the
 * buttons stay in place; only the part between them scrolls. The element with data-autofocus
 * gets the focus, the first field or the safe choice of a confirmation; else the X does.
 * Escape, a click outside, the back gesture and the X only ask through onClose(), so a form can
 * ask before it drops what was typed.
 */
export function Dialog(props: {
  onClose: () => void;
  title: string;
  /** The two-column width, for forms. */
  wide?: boolean;
  /** Why the server refused the last action, shown above the buttons. */
  error?: string;
  /**
   * A line above the buttons, such as the question before typed input is dropped. A form that
   * passes it, empty or not, keeps one line there for it and for the refusal, so neither moves
   * a button: write both to fit that line. Without it a refusal may take more lines.
   */
  note?: string;
  /** Such as a fixed height, for a form that must not change it. Never higher than the window. */
  className?: string;
  /** An action is running and its answer closes the dialog: onClose() is not called meanwhile. */
  busy?: boolean;
  footer: ReactNode;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  /** A press that began outside: a text selection dragged out of the dialog must not close it. */
  const pressedOutside = useRef(false);
  const titleId = useId();
  const oneLine = props.note !== undefined;
  const close = () => !props.busy && props.onClose();

  // A layout effect, so a dialog that is unmounted closes while still on the page and the
  // browser can give the focus back.
  useLayoutEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    // The X comes before the part that scrolls, which a browser could else focus.
    (dialog.querySelector<HTMLElement>('[data-autofocus]') ?? dialog.querySelector('button'))?.focus();
    return () => dialog.close();
  }, []);

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      // Escape is taken here, not from "cancel": Chrome stops sending a cancellable one when
      // Escape is repeated with no other input between, and closes over what was typed.
      onKeyDown={(event) => {
        if (event.key !== 'Escape' || event.defaultPrevented || event.nativeEvent.isComposing) return;
        // A menu open inside the dialog closes first.
        if (event.currentTarget.querySelector(':popover-open')) return;
        event.preventDefault();
        // A held key must not ask and discard in one go.
        if (!event.repeat) close();
      }}
      onPointerDown={(event) => {
        // With a menu open, the press only closes the menu.
        pressedOutside.current = isOutside(event) && !event.currentTarget.querySelector(':popover-open');
      }}
      onClick={(event) => {
        if (pressedOutside.current && isOutside(event)) close();
      }}
      // A close request with no key, such as the back gesture of a phone.
      onCancel={(event) => {
        if (event.target !== event.currentTarget || !event.cancelable) return;
        event.preventDefault();
        close();
      }}
      onClose={(event) => {
        const dialog = event.currentTarget;
        // Only a close the browser made by itself. One made by code arrives late, maybe with
        // the dialog open again, and must not close anything.
        if (event.target !== dialog || dialog.open) return;
        dialog.showModal();
        close();
      }}
      className={cx(
        // A container, so the part that scrolls can measure its scrollbar.
        '@container m-auto max-h-[calc(100dvh-2rem)] w-[calc(100vw-2rem)] flex-col overflow-hidden rounded-card border border-border bg-raised text-ink shadow-dialog open:flex',
        // The box itself takes the focus after a click on a dimmed button, and needs no ring.
        'outline-none',
        // The page behind must not scroll.
        'overscroll-contain backdrop:overflow-hidden backdrop:overscroll-contain backdrop:bg-scrim',
        props.wide ? 'max-w-[34.375rem]' : 'max-w-[27.9375rem]',
        props.className,
      )}
    >
      <div className="flex shrink-0 items-start justify-between gap-3 px-5 pt-5 pb-3 max-sm:px-4 max-sm:pt-4">
        <h2 id={titleId} className="min-w-0 pt-1.25 text-heading font-bold wrap-break-word">
          {props.title}
        </h2>
        <Button
          variant="plain"
          aria-label="Close"
          icon={<XIcon />}
          onClick={close}
          disabled={props.busy}
          // A plain button is muted already, so off has to fade it.
          className="disabled:opacity-40"
        />
      </div>
      <div className="min-h-0 grow scroll-py-2 overflow-y-auto overscroll-contain [scrollbar-gutter:stable] [scrollbar-width:thin]">
        {/* The scrollbar's room comes out of the right padding, so both edges stay in line. */}
        <div className="ps-5 pe-[max(0px,1.25rem-(100cqw-100%))] pb-3 max-sm:ps-4 max-sm:pe-[max(0px,1rem-(100cqw-100%))]">
          {props.children}
        </div>
      </div>
      {/* The line above the buttons is for forms only. */}
      <div className="shrink-0 border-border px-5 pt-3.5 pb-5 in-[dialog:has(form)]:border-t max-sm:px-4 max-sm:pb-4">
        <div className={cx(oneLine && 'mb-2.5 min-h-[1lh] text-small')}>
          <div role="alert">
            {/* The note answers the last press, so it takes the refusal's place. */}
            {props.error &&
              !props.note &&
              (oneLine ? (
                <p className="flex items-center gap-1.75 text-down-text">
                  <WarningIcon aria-hidden className="size-3.25 shrink-0" />
                  {props.error}
                </p>
              ) : (
                <Banner role="none" className="mb-2.5">
                  {props.error}
                </Banner>
              ))}
          </div>
          {/* Always there, so a screen reader announces the text when it comes. */}
          <p role="status" className="text-small text-muted">
            {props.note}
          </p>
        </div>
        <div className="flex justify-end gap-2 max-sm:*:flex-1">{props.footer}</div>
      </div>
    </dialog>
  );
}
