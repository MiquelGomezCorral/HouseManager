import { PlusIcon } from '@phosphor-icons/react/Plus';
import { PowerIcon } from '@phosphor-icons/react/Power';
import { type ComponentProps, useEffect, useRef, useState } from 'react';
import type { DeviceHistoryView, DeviceView, NetworkView } from '../../../server/devices-types.ts';
import { read, send } from '../../api.ts';
import type { TabProps } from '../../app/tabs.ts';
import { Banner } from '../../ui/Banner.tsx';
import { Button } from '../../ui/Button.tsx';
import { EmptyState } from '../../ui/EmptyState.tsx';
import { List, ListSkeleton } from '../../ui/List.tsx';
import { PageTitle } from '../../ui/PageTitle.tsx';
import { StatusDot } from '../../ui/Status.tsx';
import { DeviceForm } from './DeviceForm.tsx';
import { DeviceRow } from './DeviceRow.tsx';
import { RemoveDevice } from './RemoveDevice.tsx';
import { TurnOff } from './TurnOff.tsx';
import { duration, STATES } from './words.ts';

const loadNetwork = () => read<NetworkView>('/api/network');
const loadScripts = async () => (await read<{ scripts: string[] }>('/api/power-scripts')).scripts;
const power = (id: string, action: 'wake' | 'off' | 'boot', systemId?: string) =>
  send('POST', `/api/devices/${id}/power`, { action, systemId });

/**
 * The history of an open row, read when it opens and again with each answer of the server,
 * which brings a new device object. A poll that fails keeps the old one.
 */
function useHistory(device: DeviceView, open: boolean) {
  const [last, setLast] = useState<{ history: DeviceHistoryView | null; historyFailed: boolean }>({
    history: null,
    historyFailed: false,
  });
  useEffect(() => {
    if (!open) return;
    let stale = false;
    read<DeviceHistoryView>(`/api/devices/${device.id}/history`).then(
      (history) => !stale && setLast({ history, historyFailed: false }),
      // The last good read stays on screen until the next one.
      () => !stale && setLast(({ history }) => ({ history, historyFailed: true })),
    );
    return () => {
      stale = true;
    };
  }, [device, open]);
  return last;
}

function LiveRow(
  props: Omit<ComponentProps<typeof DeviceRow>, 'history' | 'historyFailed' | 'open' | 'onToggle'>,
) {
  const [open, setOpen] = useState(false);
  const history = useHistory(props.device, open);
  return <DeviceRow {...props} {...history} open={open} onToggle={() => setOpen(!open)} />;
}

export function DevicesTab({ state, now }: TabProps) {
  // The device as it was when its dialog opened, so a poll never overwrites what is typed.
  const [form, setForm] = useState<{ device?: DeviceView } | null>(null);
  const [removing, setRemoving] = useState<DeviceView | null>(null);
  const [turningOff, setTurningOff] = useState<DeviceView | null>(null);
  /**
   * Set when a dialog may leave the focus on the page body; `done` turns true once the state shows
   * what it did. The empty page and the list each have their own "Add device" button, so the browser
   * cannot give the focus back when one takes the other's place; a removed row goes too.
   */
  const settled = useRef<{
    done: (devices: DeviceView[]) => boolean;
    /** Where the removed row was, and how far down the page was then. */
    removed?: { row: number; scrollY: number };
  }>(undefined);
  const addButton = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (form || removing || !state || !settled.current?.done(state.devices)) return;
    const { removed } = settled.current;
    settled.current = undefined;
    if (document.activeElement !== document.body) return;
    // The chevron now in the removed one's place, or of the new last row.
    const chevrons = document.querySelectorAll<HTMLElement>('ul[aria-label="Devices"] [aria-controls]');
    const target = (removed && chevrons[Math.min(removed.row, chevrons.length - 1)]) || addButton.current!;
    // The state may come late: a page moved since then stays where it is. A page that only got
    // shorter has not been moved.
    const end = document.documentElement.scrollHeight - window.innerHeight;
    const unmoved = removed && Math.abs(window.scrollY - Math.min(removed.scrollY, end)) < 2;
    target.focus({ preventScroll: true });
    if (unmoved) target.scrollIntoView({ block: 'nearest' });
  });

  // While the first state loads, the page already has the shape of a list, so nothing jumps.
  const devices = state?.devices ?? [];
  const up = devices.filter((device) => device.state === 'up').length;
  const checked = Math.max(0, ...devices.map((device) => Date.parse(device.lastCheckAt ?? '') || 0));
  const lastCheck = checked ? `Last check ${duration(now - checked)} ago` : 'Not checked yet';
  const openNew = () => {
    settled.current = { done: () => true };
    setForm({});
  };
  const add = (
    <Button ref={addButton} variant="primary" size="lg" icon={<PlusIcon />} onClick={openNew}>
      Add device
    </Button>
  );

  return (
    <>
      {state?.dryRun && (
        <Banner tone="info" className="mb-3">
          Power is in dry run: nothing is sent.
        </Banner>
      )}
      {state && devices.length === 0 ? (
        <>
          <PageTitle>Devices</PageTitle>
          <EmptyState
            icon={<PowerIcon />}
            title="No devices yet"
            text="Add one to see if it is up."
            action={add}
          />
        </>
      ) : (
        <>
          <PageTitle note={state ? lastCheck : 'Loading…'} action={add}>
            {state ? `${up} of ${devices.length} ${devices.length === 1 ? 'device' : 'devices'} up` : 'Devices'}
          </PageTitle>
          <ul aria-label="States" className="mb-2 flex flex-wrap gap-x-3.5 gap-y-1 text-meta text-muted">
            {(Object.keys(STATES) as DeviceView['state'][]).map((status) => (
              <li key={status} className="flex items-center gap-1.5">
                <StatusDot status={status} small />
                {STATES[status]}
              </li>
            ))}
          </ul>
          {state ? (
            <List label="Devices">
              {devices.map((device) => (
                <LiveRow
                  key={device.id}
                  device={device}
                  now={now}
                  onEdit={() => setForm({ device })}
                  onRemove={() => setRemoving(device)}
                  onTurnOn={(action, systemId) => power(device.id, action, systemId)}
                  onTurnOff={() => setTurningOff(device)}
                  saveSchedule={(schedule) => send('PUT', `/api/devices/${device.id}/schedule`, schedule)}
                />
              ))}
            </List>
          ) : (
            <ListSkeleton label="Loading devices…" />
          )}
        </>
      )}

      {form && (
        <DeviceForm
          device={form.device}
          save={async (input) => {
            if (form.device) return send('PUT', `/api/devices/${form.device.id}`, input);
            const { id } = await send<{ id: string }>('POST', '/api/devices', input);
            settled.current = { done: (devices) => devices.some((device) => device.id === id) };
          }}
          loadNetwork={loadNetwork}
          loadScripts={loadScripts}
          onClose={() => setForm(null)}
        />
      )}
      {turningOff && (
        <TurnOff
          device={turningOff}
          turnOff={() => power(turningOff.id, 'off')}
          onClose={() => setTurningOff(null)}
        />
      )}
      {removing && (
        <RemoveDevice
          name={removing.name}
          remove={async () => {
            await send('DELETE', `/api/devices/${removing.id}`);
            settled.current = {
              done: (devices) => devices.every((device) => device.id !== removing.id),
              removed: { row: devices.findIndex((device) => device.id === removing.id), scrollY: window.scrollY },
            };
          }}
          onClose={() => setRemoving(null)}
        />
      )}
    </>
  );
}
