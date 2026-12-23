import { MagnifyingGlassIcon } from '@phosphor-icons/react/MagnifyingGlass';
import { PlusIcon } from '@phosphor-icons/react/Plus';
import { PowerIcon } from '@phosphor-icons/react/Power';
import { useEffect, useRef, useState } from 'react';
import type { DeviceView } from '@/server/devices-types.ts';
import { send } from '@/web/functions/api.ts';
import type { TabProps } from '@/web/constants/tabs.ts';
import { useReturnFocus } from '@/web/functions/useRoute.ts';
import { Banner } from '@/web/components/Banner.tsx';
import { Button } from '@/web/components/Button.tsx';
import { EmptyState } from '@/web/components/EmptyState.tsx';
import { List, ListSkeleton } from '@/web/components/List.tsx';
import { PageTitle } from '@/web/components/PageTitle.tsx';
import { StatusDot } from '@/web/components/Status.tsx';
import { DevicePage } from './DevicePage.tsx';
import { DeviceRow } from './DeviceRow.tsx';
import { RemoveDevice } from './RemoveDevice.tsx';
import { TurnOff } from './TurnOff.tsx';
import { STATES } from './words.ts';

const power = (id: string, action: 'wake' | 'off' | 'boot', systemId?: string) =>
  send('POST', `/api/devices/${id}/power`, { action, systemId });

const ABOUT = 'See which machines are up and turn them on or off.';

const dryRunBanner = (
  <Banner tone="info" className="mb-3">
    Dry run: nothing is sent.
  </Banner>
);

/** The list, or the page at #/devices/new or #/devices/<id>/edit. */
export function DevicesTab(props: TabProps) {
  if (props.path.length === 0) return <DeviceList {...props} />;
  return <DeviceRoute key={props.path.join('/')} {...props} />;
}

function DeviceRoute({ state, path }: TabProps) {
  const adding = path.length === 1 && path[0] === 'new';
  const id = path.length === 2 && path[1] === 'edit' ? path[0] : undefined;
  const found = state?.devices.find((each) => each.id === id);
  // Removed elsewhere, the page stays with what was typed and last seen.
  const [seen, setSeen] = useState(found);
  if (found && found !== seen) setSeen(found);
  const device = found ?? seen;
  if (!state) {
    return <p className="text-small text-muted">Loading…</p>;
  }
  if (!adding && !device) {
    return (
      <EmptyState
        icon={<MagnifyingGlassIcon />}
        title="Device not found"
        text="It may have been removed."
        action={
          <Button variant="primary" size="lg" href="#/devices">
            Back to Devices
          </Button>
        }
      />
    );
  }
  return (
    <>
      {state.dryRun && dryRunBanner}
      <DevicePage key={device?.id ?? 'new'} device={device} />
    </>
  );
}

function DeviceList({ state, now }: TabProps) {
  useReturnFocus();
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
    if (removing || !state || !settled.current?.done(state.devices)) return;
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
  const noun = devices.length === 1 ? 'device' : 'devices';
  const add = (
    <Button ref={addButton} variant="primary" size="lg" icon={<PlusIcon />} href="#/devices/new" data-primary>
      Add device
    </Button>
  );

  return (
    <>
      {state?.dryRun && dryRunBanner}
      {state && devices.length === 0 ? (
        <>
          <PageTitle note={ABOUT}>Devices</PageTitle>
          <EmptyState
            icon={<PowerIcon />}
            title="No devices yet"
            text="Add one to see if it is up."
            action={add}
          />
        </>
      ) : (
        <>
          <PageTitle note={ABOUT} action={add}>
            {state ? `${up} of ${devices.length} ${noun} up` : 'Devices'}
          </PageTitle>
          {/* As tall as the line in this place on the other tabs, so the list starts at one height. */}
          <ul
            aria-label="States"
            className="mb-2 flex min-h-control flex-wrap items-center gap-x-3.5 gap-y-1 text-meta text-muted"
          >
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
                <DeviceRow
                  key={device.id}
                  device={device}
                  now={now}
                  editHref={`#/devices/${device.id}/edit`}
                  onRemove={() => setRemoving(device)}
                  onTurnOn={(action, systemId) => power(device.id, action, systemId)}
                  onTurnOff={() => setTurningOff(device)}
                />
              ))}
            </List>
          ) : (
            <ListSkeleton label="Loading devices…" />
          )}
        </>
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
          onClose={() => {
            setRemoving(null);
          }}
        />
      )}
    </>
  );
}
