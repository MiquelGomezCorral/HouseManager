// The real device row and form with made-up data: every state the tab can show.
import { PlusIcon } from '@phosphor-icons/react/Plus';
import { type ComponentProps, useState } from 'react';
import type { DeviceView, NetworkView } from '../../../server/devices-types.ts';
import { Button } from '../../ui/Button.tsx';
import { List, ListSkeleton } from '../../ui/List.tsx';
import { PageTitle } from '../../ui/PageTitle.tsx';
import { DeviceForm } from '../devices/DeviceForm.tsx';
import { DeviceRow } from '../devices/DeviceRow.tsx';
import { RemoveDevice } from '../devices/RemoveDevice.tsx';
import { Demo, Line } from './Demo.tsx';

const NOW = Date.parse('2026-01-15T14:10:00Z');
const ago = (seconds: number) => new Date(NOW - seconds * 1000).toISOString();
const DAY = 86_400;

type Route = DeviceView['routes'][number];
const route = (key: string, label: string, address: string, status: Route['status'], seconds?: number): Route => ({
  key,
  label,
  address,
  status,
  lastOkAt: seconds === undefined ? null : ago(seconds),
});

const system = (id: string, label: string, address: string, os: 'linux' | 'windows') => ({
  id,
  label,
  address,
  os,
  sshUser: 'me',
  sshPort: null,
  bootEntry: null,
});

function example(part: Partial<DeviceView> & Pick<DeviceView, 'id' | 'name' | 'routes'>): DeviceView {
  return {
    kind: 'pc',
    lanIp: '192.0.2.10',
    mac: null,
    systems: [system('s_a', '', part.name, 'linux')],
    power: { on: { method: 'none', script: null }, off: { method: 'ssh', script: null } },
    hardware: { cpu: '', ram: '', gpu: '', disks: '' },
    note: '',
    schedule: {
      on: { enabled: false, time: '08:00', days: [], systemId: null },
      off: { enabled: false, time: '23:00', days: [] },
    },
    isHost: false,
    state: 'up',
    runningSystemId: null,
    lastCheckAt: ago(12),
    nextCheckAt: null,
    canWake: part.power?.on.method === 'wol',
    canOff: part.power?.off.method !== 'none',
    busy: false,
    lastPower: null,
    scheduleNext: null,
    ...part,
  };
}

const wol = { on: { method: 'wol', script: null }, off: { method: 'ssh', script: null } } as const;
const none = { on: { method: 'none', script: null }, off: { method: 'none', script: null } } as const;

const DEVICES = [
  example({
    id: 'd_1',
    name: 'tower',
    mac: '02:00:00:00:00:01',
    systems: [system('s_a', 'Ubuntu', 'tower-linux', 'linux'), system('s_b', 'Windows', 'tower-win', 'windows')],
    power: wol,
    hardware: { cpu: '8 cores', ram: '32 GB', gpu: '', disks: '1 TB SSD' },
    note: 'Main PC. Ubuntu by default, Windows second.',
    schedule: {
      on: { enabled: true, time: '08:00', days: [1, 2, 3, 4, 5], systemId: 's_a' },
      off: { enabled: true, time: '23:30', days: [1, 2, 3, 4, 5, 6, 7] },
    },
    runningSystemId: 's_a',
    routes: [
      route('s_a', 'Ubuntu', 'tower-linux', 'ok', 12),
      route('s_b', 'Windows', 'tower-win', 'failed'),
      route('lan', 'LAN', '192.0.2.10', 'ok', 12),
    ],
  }),
  example({
    id: 'd_2',
    name: 'pantry-pi',
    kind: 'pi',
    isHost: true,
    routes: [route('s_a', 'Tailscale', 'pantry-pi', 'ok', 12), route('lan', 'LAN', '192.0.2.11', 'ok', 12)],
  }),
  example({
    id: 'd_3',
    name: 'shelf-nas',
    kind: 'nas',
    state: 'down',
    power: none,
    routes: [
      route('s_a', 'Tailscale', 'shelf-nas', 'failed', 3 * DAY),
      route('lan', 'LAN', '192.0.2.12', 'failed', 3 * DAY),
    ],
  }),
  example({
    id: 'd_4',
    name: 'attic-pc',
    lanIp: null,
    state: 'starting',
    power: wol,
    systems: [system('s_a', '', 'attic-pc', 'windows')],
    routes: [route('s_a', 'Tailscale', 'attic-pc', 'retrying')],
  }),
  example({
    id: 'd_5',
    name: 'loft-server',
    kind: 'server',
    state: 'down',
    power: wol,
    routes: [
      route('s_a', 'Tailscale', 'loft-server', 'failed', 300),
      route('lan', 'LAN', '192.0.2.13', 'failed', 300),
    ],
  }),
  example({
    id: 'd_6',
    name: 'living-room-media-computer-with-a-name-far-too-long-for-its-row',
    kind: 'other',
    state: 'checking',
    routes: [
      route('s_a', 'Tailscale', 'living-room-media.example.invalid', 'retrying'),
      route('lan', 'LAN', '192.0.2.14', 'checking'),
    ],
  }),
];

/** A day of marks, all answered but for the given stretches. */
const day = (...stretches: [from: number, length: number, mark: '0' | '-'][]) =>
  stretches.reduce(
    (slots, [from, length, mark]) => slots.slice(0, from) + mark.repeat(length) + slots.slice(from + length),
    '1'.repeat(1440),
  );

/** What a row has of its history: nothing yet, a good read, or a failed one. */
function historyOf(device: DeviceView): Pick<ComponentProps<typeof DeviceRow>, 'history' | 'historyFailed'> {
  if (device.id === 'd_5') return { history: null, historyFailed: true };
  if (device.id === 'd_6') return { history: null, historyFailed: false };
  const slots =
    device.id === 'd_3'
      ? day([0, 1440, '0'])
      : day([180, 1, '0'], [430, 41, '0'], [700, 90, '-'], [1100, 3, '0']);
  const history = {
    end: new Date(NOW).toISOString(),
    routes: device.routes.map(({ key, label, address }) => ({
      key,
      label,
      address,
      slots: key === 's_b' ? day([0, 1440, '0']) : slots,
    })),
  };
  // The host's row shows a good read kept after a failed one.
  return { history, historyFailed: device.id === 'd_2' };
}

const NETWORK: NetworkView = {
  tailscale: [
    { name: 'tower', address: 'tower-linux', ip: '100.64.0.1', os: 'linux', online: true },
    { name: 'shelf-nas', address: 'shelf-nas', ip: '100.64.0.2', os: 'linux', online: false },
  ],
  lan: [
    { ip: '192.0.2.10', mac: '02:00:00:00:00:01' },
    { ip: '192.0.2.12', mac: '02:00:00:00:00:02' },
  ],
};
const loadNetwork = async () => NETWORK;
const loadNothing = async (): Promise<NetworkView> => ({ tailscale: null, lan: [] });
/** Stands in for a request, long enough to see the busy state. */
const wait = () => new Promise((resolve) => setTimeout(resolve, 1500));
const refuse = async () => {
  await wait();
  throw new Error('The server could not save: the data folder is read-only.');
};

function Row({ device, ...props }: Pick<ComponentProps<typeof DeviceRow>, 'device' | 'onEdit' | 'onRemove'>) {
  const [open, setOpen] = useState(device.id === 'd_1');
  return (
    <DeviceRow
      {...props}
      device={device}
      now={NOW}
      {...historyOf(device)}
      open={open}
      onToggle={() => setOpen(!open)}
    />
  );
}

type Form = Pick<ComponentProps<typeof DeviceForm>, 'device' | 'save' | 'loadNetwork'>;

export function DeviceExamples() {
  const [form, setForm] = useState<Form | null>(null);
  const [removing, setRemoving] = useState<string>();
  return (
    <>
      <Demo title="Page title with a note and an action">
        <PageTitle
          note="Last check 12 s ago"
          action={
            <Button variant="primary" size="lg" icon={<PlusIcon />} onClick={() => setForm({ save: wait, loadNetwork })}>
              Add device
            </Button>
          }
        >
          3 of 6 devices up
        </PageTitle>
      </Demo>
      <section aria-labelledby="kit-devices">
        <h2 id="kit-devices" className="mb-2 text-body font-heavy">Device rows</h2>
        <List label="Example devices">
          {DEVICES.map((device) => (
            <Row
              key={device.id}
              device={device}
              onEdit={() => setForm({ device, save: wait, loadNetwork })}
              onRemove={() => setRemoving(device.name)}
            />
          ))}
        </List>
      </section>
      <section aria-labelledby="kit-loading">
        <h2 id="kit-loading" className="mb-2 text-body font-heavy">Loading</h2>
        <ListSkeleton label="Loading example" />
      </section>
      <Demo title="Device form">
        <Line>
          <Button variant="primary" icon={<PlusIcon />} onClick={() => setForm({ save: wait, loadNetwork })}>
            Open the device form
          </Button>
          <Button onClick={() => setForm({ save: refuse, loadNetwork })}>Open a form the server refuses</Button>
          <Button onClick={() => setForm({ save: wait, loadNetwork: loadNothing })}>
            Open a form with no network lists
          </Button>
        </Line>
      </Demo>
      {form && <DeviceForm {...form} onClose={() => setForm(null)} />}
      {removing && <RemoveDevice name={removing} remove={wait} onClose={() => setRemoving(undefined)} />}
    </>
  );
}
