// The two power selects of the device form, each with its script list when "Script" is chosen.
import { FIELD } from '@/server/devices-types.ts';
import { SelectField } from '@/web/components/Select.tsx';

export type Power = { on: string; off: string; onScript: string; offScript: string };

const WAYS = {
  on: { method: FIELD.on, script: FIELD.onScript, key: 'onScript', label: 'Wake-on-LAN packet', value: 'wol' },
  off: { method: FIELD.off, script: FIELD.offScript, key: 'offScript', label: 'Shutdown over SSH', value: 'ssh' },
} as const;

export function PowerFields(props: {
  /** The host is never turned on from here, so it has no turn-on select (P33). */
  host: boolean;
  value: Power;
  /** The power-scripts folder; undefined while it loads, null when it cannot be read. */
  scripts: string[] | null | undefined;
  errors: Record<string, string>;
  onChange: (change: Partial<Power>) => void;
}) {
  const { value, scripts, errors } = props;
  const none =
    scripts === undefined
      ? 'Reading the folder…'
      : scripts?.length
        ? 'Choose a script…'
        : 'No script in the folder';

  return (['on', 'off'] as const).map((way) => {
    if (way === 'on' && props.host) return null;
    const { method, script, key, label, value: built } = WAYS[way];
    return (
      <div key={way} className="grid min-w-0 content-start gap-2.5">
        <SelectField
          name={method}
          label={method}
          error={errors[method]}
          value={value[way]}
          onValueChange={(picked) => props.onChange({ [way]: picked })}
          placeholder="Choose…"
          options={[
            { value: 'none', label: 'Nothing' },
            { value: built, label },
            { value: 'script', label: 'Script' },
          ]}
        />
        {value[way] === 'script' && (
          <SelectField
            name={script}
            label={script}
            error={errors[script]}
            hint="Scripts live in the power-scripts folder"
            value={value[key]}
            onValueChange={(picked) => props.onChange({ [key]: picked })}
            placeholder={none}
            options={(scripts ?? []).map((name) => ({ value: name, label: name }))}
          />
        )}
      </div>
    );
  });
}
