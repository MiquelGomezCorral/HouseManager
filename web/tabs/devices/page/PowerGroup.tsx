// The power group of the device page: how it is turned on and off, and its schedule.
import type { DeviceView } from '@/server/devices-types.ts';
import { fieldGrid, Group } from '@/web/components/FormPage.tsx';
import { send } from '@/web/functions/api.ts';
import { type Power, PowerFields } from '@/web/tabs/devices/PowerFields.tsx';
import { PowerSchedule } from '@/web/tabs/devices/PowerSchedule.tsx';
import type { Draft } from './draft.ts';

export function PowerGroup({ device, draft, errors, scripts, onChange }: {
  /** Missing for a new device. */
  device?: DeviceView;
  draft: Draft;
  errors: Record<string, string>;
  /** undefined while it loads, null when it cannot be read. */
  scripts: string[] | null | undefined;
  onChange: (change: Partial<Power>) => void;
}) {
  return (
    <Group id="power" title="Power">
      <div className={fieldGrid}>
        <PowerFields
          host={!!device?.isHost}
          value={draft}
          scripts={scripts}
          errors={errors}
          onChange={onChange}
        />
      </div>
      {/* The schedule saves itself: its changes are not the form's. */}
      <div className="mt-4 border-t border-border pt-3" onChange={(event) => event.stopPropagation()}>
        {device?.isHost ? (
          <p className="text-small text-muted">The host has no schedule.</p>
        ) : device ? (
          <PowerSchedule
            device={device}
            save={(schedule) => send('PUT', `/api/devices/${device.id}/schedule`, schedule)}
          />
        ) : (
          <p className="text-small text-muted">Its power schedule can be set once it is saved.</p>
        )}
      </div>
    </Group>
  );
}
