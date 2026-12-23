// A confirmation, built from kit parts. Forms are pages; their parts are under Fields.
import { useEffect, useState } from 'react';
import { Button } from '../../ui/Button.tsx';
import { ConfirmDialog } from '../../ui/ConfirmDialog.tsx';
import { Demo, Line } from './Demo.tsx';

function TurnOffConfirm({ onClose }: { onClose: () => void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();

  // Stands in for a request that fails, to show the busy and the error state.
  useEffect(() => {
    if (!busy) return;
    const timer = window.setTimeout(() => {
      setBusy(false);
      setError('tower did not turn off: SSH refused the key.');
    }, 1500);
    return () => window.clearTimeout(timer);
  }, [busy]);

  return (
    <ConfirmDialog
      title="Turn off tower?"
      verb="Turn off"
      busy={busy}
      error={error}
      onConfirm={() => {
        setError(undefined);
        setBusy(true);
      }}
      onClose={onClose}
    >
      <p>It will shut down now. Unsaved work on it is lost.</p>
    </ConfirmDialog>
  );
}

export function ExampleDialogs() {
  const [open, setOpen] = useState(false);
  return (
    <Demo title="Dialogs">
      <Line>
        <Button onClick={() => setOpen(true)}>Open a confirmation</Button>
      </Line>
      {open && <TurnOffConfirm onClose={() => setOpen(false)} />}
    </Demo>
  );
}
