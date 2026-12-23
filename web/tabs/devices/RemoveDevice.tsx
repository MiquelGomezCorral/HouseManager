import { TrashIcon } from '@phosphor-icons/react/Trash';
import { useState } from 'react';
import { ConfirmDialog } from '../../ui/ConfirmDialog.tsx';

/** Asks before a device is removed. Mount it to open it. */
export function RemoveDevice(props: {
  name: string;
  remove: () => Promise<unknown>;
  onClose: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();

  async function confirm() {
    setBusy(true);
    setError(undefined);
    try {
      await props.remove();
      props.onClose();
    } catch (failure) {
      setBusy(false);
      setError((failure as Error).message);
    }
  }

  return (
    <ConfirmDialog
      title={`Remove ${props.name}?`}
      verb="Remove device"
      icon={<TrashIcon />}
      busy={busy}
      error={error}
      onConfirm={confirm}
      // While the request runs, its answer closes the dialog.
      onClose={() => !busy && props.onClose()}
    >
      <p>It leaves this list with its history and notes. The computer is not changed.</p>
    </ConfirmDialog>
  );
}
