import { PlusIcon } from '@phosphor-icons/react/Plus';
import { PowerIcon } from '@phosphor-icons/react/Power';
import { type ComponentProps, useEffect, useRef, useState } from 'react';
import type { DeviceHistoryView, DeviceView, NetworkView } from '../../../server/devices-types.ts';
import { read, send } from '../../api.ts';
import type { TabProps } from '../../app/tabs.ts';
import { Button } from '../../ui/Button.tsx';
import { EmptyState } from '../../ui/EmptyState.tsx';
import { List, ListSkeleton } from '../../ui/List.tsx';
import { PageTitle } from '../../ui/PageTitle.tsx';
import { StatusDot } from '../../ui/Status.tsx';
import { DeviceForm } from './DeviceForm.tsx';
import { DeviceRow } from './DeviceRow.tsx';
import { RemoveDevice } from './RemoveDevice.tsx';
import { duration, STATES } from './words.ts';

const loadNetwork = () => read<NetworkView>('/api/network');

/** The history of an open row, read when it opens and again with each poll. */
function useHistory(id: string, open: boolean, now: number) {
  const [last, setLast] = useState<{ history: DeviceHistoryView | null; historyFailed: boolean }>({
    history: null,
    historyFailed: false,
  });
  useEffect(() => {
    if (!open) return;
    let stale = false;
    read<DeviceHistoryView>(`/api/devices/${id}/history`).then(
      (history) => !stale && setLast({ history, historyFailed: false }),
      // The last good read stays on screen until the next one.
      () => !stale && setLast(({ history }) => ({ history, historyFailed: true })),
    );
    return () => {
      stale = true;
    };
  }, [id, open, now]);
  return last;
}

function LiveRow(
  props: Omit<ComponentProps<typeof DeviceRow>, 'history' | 'historyFailed' | 'open' | 'onToggle'>,
) {
  const [open, setOpen] = useState(false);
  const history = useHistory(props.device.id, open, props.now);
  return <DeviceRow {...props} {...history} open={open} onToggle={() => setOpen(!open)} />;
}

export function DevicesTab({ state }: TabProps) {
  // The device as it was when its dialog opened, so a poll never overwrites what is typed.
  const [form, setForm] = useState<{ device?: DeviceView } | null>(null);
  const [removing, setRemoving] = useState<DeviceView | null>(null);
  /** The device just removed. Its row goes with a later state, and the focus with the row. */
  const removed = useRef<string>(undefined);
  const addButton = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!removed.current || state?.devices.some((device) => device.id === removed.current)) return;
    removed.current = undefined;
    // With the last row gone, this is the button of the empty state.
    if (document.activeElement === document.body) addButton.current?.focus();
  });

  // While the first state loads, the page already has the shape of a list, so nothing jumps.
  const devices = state?.devices ?? [];
  const now = state ? Date.parse(state.now) : 0;
  const up = devices.filter((device) => device.state === 'up').length;
  const checked = Math.max(0, ...devices.map((device) => Date.parse(device.lastCheckAt ?? '') || 0));
  const lastCheck = checked ? `Last check ${duration(now - checked)} ago` : 'Not checked yet';
  const add = (
    <Button ref={addButton} variant="primary" size="lg" icon={<PlusIcon />} onClick={() => setForm({})}>
      Add device
    </Button>
  );

  return (
    <>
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
          save={(input) =>
            form.device
              ? send('PUT', `/api/devices/${form.device.id}`, input)
              : send('POST', '/api/devices', input)
          }
          loadNetwork={loadNetwork}
          onClose={() => setForm(null)}
        />
      )}
      {removing && (
        <RemoveDevice
          name={removing.name}
          remove={async () => {
            await send('DELETE', `/api/devices/${removing.id}`);
            removed.current = removing.id;
          }}
          onClose={() => setRemoving(null)}
        />
      )}
    </>
  );
}
