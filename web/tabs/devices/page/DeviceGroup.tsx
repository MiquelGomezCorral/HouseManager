// The first group of the device page: the name and the kind.
import { type DeviceView, FIELD, isPhoneOs } from '@/server/devices-types.ts';
import { TextField } from '@/web/components/Field.tsx';
import { fieldGrid, Group } from '@/web/components/FormPage.tsx';
import { SelectField } from '@/web/components/Select.tsx';
import { KINDS } from '@/web/tabs/devices/words.ts';
import { fieldProps, type FormProps } from './fields.ts';

export function DeviceGroup({
  device,
  draft,
  errors,
  set,
  picked,
}: FormProps & {
  /** Missing for a new device. */
  device?: DeviceView;
  picked: (fields: string[]) => void;
}) {
  const { typed, field } = fieldProps(errors);

  return (
    <Group id="device" title="Device">
      <div className={fieldGrid}>
        <TextField
          {...field(FIELD.name, draft.name, (name) => set({ name }))}
          label={FIELD.name}
          required
          placeholder="tower"
          data-autofocus={device ? undefined : true}
        />
        <SelectField
          {...typed(FIELD.kind, draft.kind, (kind) => {
            // A phone runs a phone system: Android until iOS is picked.
            const systems = draft.systems.map((system) =>
              kind !== 'phone' || isPhoneOs(system.os) ? system : { ...system, os: 'android' as const },
            );
            set({ kind, systems });
            picked([FIELD.kind]);
          })}
          label={FIELD.kind}
          required
          placeholder="Choose a kind…"
          options={Object.entries(KINDS).map(([value, { label }]) => ({ value, label }))}
        />
      </div>
    </Group>
  );
}
