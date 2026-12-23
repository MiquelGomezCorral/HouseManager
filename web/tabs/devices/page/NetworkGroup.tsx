// The network group of the device page: the LAN address and the MAC, with what the network offers.
import { type DeviceView, FIELD, type NetworkView } from '@/server/devices-types.ts';
import { AutocompleteField, type Suggestion } from '@/web/components/Autocomplete.tsx';
import { fieldGrid, Group } from '@/web/components/FormPage.tsx';
import { exact, fieldProps, type FormProps } from './fields.ts';

export function NetworkGroup({
  device,
  draft,
  errors,
  set,
  picked,
  network,
}: FormProps & {
  /** Missing for a new device. */
  device?: DeviceView;
  picked: (fields: string[]) => void;
  /** undefined while it loads, null when it cannot be read. */
  network: NetworkView | null | undefined;
}) {
  const { typed } = fieldProps(errors);

  const fillLan = (ip: string, mac: string) => () => {
    set({ lanIp: ip, mac });
    picked([FIELD.lanIp, FIELD.mac]);
  };
  const lan: Suggestion[] =
    network?.lan.map(({ ip, mac }) => ({ value: ip, hint: mac, words: [mac], onSelect: fillLan(ip, mac) })) ?? [];
  /** The same list from the MAC field, led by the address it fills. */
  const macs: Suggestion[] =
    network?.lan.map(({ ip, mac }) => ({ value: mac, hint: ip, words: [ip], onSelect: fillLan(ip, mac) })) ?? [];

  return (
    <Group id="network" title="Network">
      <div className={fieldGrid}>
        <AutocompleteField
          {...exact}
          {...typed(FIELD.lanIp, draft.lanIp, (lanIp) => set({ lanIp }))}
          label={FIELD.lanIp}
          placeholder="192.0.2.20"
          hint="The list has devices this machine has seen recently."
          listLabel={FIELD.lanIp}
          items={lan}
        />
        <AutocompleteField
          {...exact}
          {...typed(FIELD.mac, draft.mac, (mac) => set({ mac }))}
          label={FIELD.mac}
          required={draft.on === 'wol' && !device?.isHost}
          placeholder="02:00:00:00:00:01"
          hint={device?.isHost ? undefined : 'Needed to turn it on with Wake-on-LAN'}
          listLabel={FIELD.mac}
          items={macs}
        />
      </div>
    </Group>
  );
}
