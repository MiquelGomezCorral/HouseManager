import { PowerIcon } from '@phosphor-icons/react/Power';
import { useState } from 'react';
import type { DeviceView } from '@/server/devices-types.ts';
import { ConfirmDialog } from '@/web/components/ConfirmDialog.tsx';

function consequence(device: DeviceView): string {
  if (device.isHost) {
    return 'This is the host. Turning it off stops this app, and it will not turn on again until it is unplugged and plugged back in.';
  }
  const { method, script } = device.power.off;
  const how = method === 'script' ? `The script ${script} turns it off.` : 'It shuts down over SSH.';
  return `${how} Anything running on it stops.`;
}

/** Asks before a device is turned off. Mount it to open it. */
export function TurnOff(props: {
  device: DeviceView;
  turnOff: () => Promise<unknown>;
  onClose: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();

  async function confirm() {
    setBusy(true);
    setError(undefined);
    try {
      await props.turnOff();
      props.onClose();
    } catch (failure) {
      setBusy(false);
      setError((failure as Error).message);
    }
  }

  return (
    <ConfirmDialog
      title={`Turn off ${props.device.name}?`}
      verb="Turn off"
      icon={<PowerIcon />}
      busy={busy}
      error={error}
      onConfirm={confirm}
      onClose={props.onClose}
    >
      <p>{consequence(props.device)}</p>
    </ConfirmDialog>
  );
}
