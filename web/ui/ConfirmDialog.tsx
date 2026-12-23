import type { ReactNode } from 'react';
import { Button } from './Button.tsx';
import { Dialog } from './Dialog.tsx';

/** A question with one dangerous answer. Cancel has the focus. Mount it to open it. */
export function ConfirmDialog(props: {
  title: string;
  /** The label of the confirming button, such as "Turn off". */
  verb: string;
  onConfirm: () => void;
  /** Cancel, Escape and the X. */
  onClose: () => void;
  busy?: boolean;
  error?: string;
  children: ReactNode;
}) {
  return (
    <Dialog
      onClose={props.onClose}
      title={props.title}
      error={props.error}
      footer={
        <>
          <Button variant="quiet" size="lg" onClick={props.onClose} data-autofocus>
            Cancel
          </Button>
          <Button variant="danger" size="lg" busy={props.busy} onClick={props.onConfirm}>
            {props.verb}
          </Button>
        </>
      }
    >
      {props.children}
    </Dialog>
  );
}
