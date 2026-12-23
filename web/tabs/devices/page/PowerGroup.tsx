// The power group of the device page: how it is turned on and off, and its schedule.
import { type DeviceView, FIELD } from '@/server/devices-types.ts';
import { fieldGrid, Group } from '@/web/components/FormPage.tsx';
import { SelectField } from '@/web/components/Select.tsx';
import { send } from '@/web/functions/api.ts';
import { PowerSchedule } from '@/web/tabs/devices/PowerSchedule.tsx';
import type { Draft, Power } from './draft.ts';

const WAYS = {
  on: { method: FIELD.on, script: FIELD.onScript, key: 'onScript', label: 'Wake-on-LAN packet', value: 'wol' },
  off: { method: FIELD.off, script: FIELD.offScript, key: 'offScript', label: 'Shutdown over SSH', value: 'ssh' },
} as const;

export function PowerGroup({
  device,
  draft,
  errors,
  scripts,
  onChange,
}: {
  /** Missing for a new device. */
  device?: DeviceView;
  draft: Draft;
  errors: Record<string, string>;
  /** undefined while it loads, null when it cannot be read. */
  scripts: string[] | null | undefined;
  onChange: (change: Partial<Power>) => void;
}) {
  const none =
    scripts === undefined
      ? 'Reading the folder…'
      : scripts?.length
        ? 'Choose a script…'
        : 'No script in the folder';

  return (
    <Group id="power" title="Power">
      <div className={fieldGrid}>
        {(['on', 'off'] as const).map((way) => {
          // The host is never turned on from here, so it has no turn-on select.
          if (way === 'on' && device?.isHost) return null;
          const { method, script, key, label, value: built } = WAYS[way];
          return (
            <div key={way} className="grid min-w-0 content-start gap-2.5">
              <SelectField
                name={method}
                label={method}
                error={errors[method]}
                value={draft[way]}
                onValueChange={(picked) => onChange({ [way]: picked })}
                placeholder="Choose…"
                options={[
                  { value: 'none', label: 'Nothing' },
                  { value: built, label },
                  { value: 'script', label: 'Script' },
                ]}
              />
              {draft[way] === 'script' && (
                <SelectField
                  name={script}
                  label={script}
                  error={errors[script]}
                  hint="Scripts live in the power-scripts folder"
                  value={draft[key]}
                  onValueChange={(picked) => onChange({ [key]: picked })}
                  placeholder={none}
                  options={(scripts ?? []).map((name) => ({ value: name, label: name }))}
                />
              )}
            </div>
          );
        })}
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
