import { XIcon } from '@phosphor-icons/react/X';
import { type ReactNode, useId, useLayoutEffect, useRef } from 'react';
import { Banner } from './Banner.tsx';
import { Button } from './Button.tsx';
import { cx } from './cx.ts';

/**
 * A modal on the native dialog, open for as long as it is mounted. It opens centred and then
 * keeps its top edge, so content that grows or shrinks moves nothing above it. The element with
 * data-autofocus gets the focus: the first field, or the safe choice of a confirmation.
 * Escape, the back gesture and the X only ask through onClose(), so a form can ask before it
 * drops what was typed.
 */
export function Dialog(props: {
  onClose: () => void;
  title: string;
  /** The two-column width, for forms. */
  wide?: boolean;
  /** Why the server refused the last action, shown above the buttons. */
  error?: string;
  /** A line above the buttons, such as the question before typed input is dropped. */
  note?: string;
  footer: ReactNode;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  // A layout effect, so a dialog that is unmounted closes while still on the page and the
  // browser can give the focus back.
  useLayoutEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    dialog.querySelector<HTMLElement>('[data-autofocus]')?.focus();
    // Fixes the top edge where centring put it; below it the dialog grows, then scrolls.
    const place = () => {
      dialog.style.marginTop = dialog.style.maxHeight = '';
      const top = dialog.offsetTop;
      dialog.style.marginTop = `${top}px`;
      dialog.style.maxHeight = `calc(100dvh - ${top}px - 1rem)`;
    };
    place();
    window.addEventListener('resize', place);
    return () => {
      window.removeEventListener('resize', place);
      dialog.close();
    };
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
        if (!event.repeat) props.onClose();
      }}
      // A close request with no key, such as the back gesture of a phone.
      onCancel={(event) => {
        if (event.target !== event.currentTarget || !event.cancelable) return;
        event.preventDefault();
        props.onClose();
      }}
      onClose={(event) => {
        const dialog = event.currentTarget;
        // Only a close the browser made by itself. One made by code arrives late, maybe with
        // the dialog open again, and must not close anything.
        if (event.target !== dialog || dialog.open) return;
        dialog.showModal();
        props.onClose();
      }}
      className={cx(
        'm-auto max-h-[calc(100dvh-2rem)] w-[calc(100vw-2rem)] scroll-pt-2 scroll-pb-32 overflow-y-auto rounded-card border border-border bg-raised p-5 text-ink shadow-dialog max-sm:p-4',
        // The page behind must not scroll.
        'overscroll-contain backdrop:overflow-hidden backdrop:overscroll-contain backdrop:bg-scrim',
        props.wide ? 'max-w-[34.375rem]' : 'max-w-[27.9375rem]',
      )}
    >
      <div className="mb-3 flex items-start justify-between gap-3">
        <h2 id={titleId} className="min-w-0 pt-1.25 text-heading font-bold wrap-break-word">
          {props.title}
        </h2>
        <Button
          variant="plain"
          aria-label="Close"
          icon={<XIcon />}
          onClick={props.onClose}
        />
      </div>
      {props.children}
      {/* Stays in view while a long form scrolls under it. The line is for forms only. */}
      <div className="sticky -bottom-5 -mx-5 -mb-5 mt-3 border-border bg-raised px-5 pt-3.5 pb-5 in-[dialog:has(form)]:border-t max-sm:-bottom-4 max-sm:-mx-4 max-sm:-mb-4 max-sm:px-4 max-sm:pb-4">
        <div role="alert">
          {props.error && (
            <Banner role="none" className="mb-2.5">
              {props.error}
            </Banner>
          )}
        </div>
        {/* Always there, so a screen reader announces the text when it comes. */}
        <p role="status" className="text-small text-muted not-empty:mb-2.5">
          {props.note}
        </p>
        <div className="flex justify-end gap-2 max-sm:*:flex-1">{props.footer}</div>
      </div>
    </dialog>
  );
}
