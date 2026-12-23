import { ConfirmDialog } from './ConfirmDialog.tsx';

/** Asks before unsaved changes are lost. Takes what useDiscard returns. */
export function DiscardDialog(props: { discard: { asking: boolean; stay: () => void; drop: () => void } }) {
  if (!props.discard.asking) return null;
  return (
    <ConfirmDialog
      title="Discard changes?"
      verb="Discard"
      keep="Keep editing"
      onConfirm={props.discard.drop}
      onClose={props.discard.stay}
    >
      <p>What you changed is not saved yet.</p>
    </ConfirmDialog>
  );
}
