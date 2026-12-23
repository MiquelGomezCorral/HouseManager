import { type ReactNode, useId } from 'react';
import { Button } from './Button.tsx';
import { Dialog } from './Dialog.tsx';

/** A question with one dangerous answer. Cancel has the focus. Mount it to open it. */
export function ConfirmDialog(props: {
  title: string;
  /** The label of the confirming button, such as "Turn off". */
  verb: string;
  /** The label of the safe button, which also takes Escape and the X. */
  keep?: string;
  /** Before the label; the busy spinner takes its place, so the button keeps its width. */
  icon?: ReactNode;
  onConfirm: () => void;
  /** The safe button, Escape and the X. */
  onClose: () => void;
  busy?: boolean;
  error?: string;
  children: ReactNode;
}) {
  const textId = useId();
  return (
    <Dialog
      onClose={props.onClose}
      title={props.title}
      error={props.error}
      busy={props.busy}
      footer={
        <>
          {/* The focus is here, so this reads the consequence out. */}
          <Button
            variant="quiet"
            size="lg"
            onClick={props.onClose}
            disabled={props.busy}
            aria-describedby={textId}
            data-autofocus
          >
            {props.keep ?? 'Cancel'}
          </Button>
          <Button variant="danger" size="lg" icon={props.icon} busy={props.busy} onClick={props.onConfirm}>
            {props.verb}
          </Button>
        </>
      }
    >
      <div id={textId}>{props.children}</div>
    </Dialog>
  );
}
