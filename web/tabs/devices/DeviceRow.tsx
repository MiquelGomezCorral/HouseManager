// One device: its row (P29) and what the row opens (P30).
import { CpuIcon } from '@phosphor-icons/react/Cpu';
import { DesktopTowerIcon } from '@phosphor-icons/react/DesktopTower';
import { DevicesIcon } from '@phosphor-icons/react/Devices';
import { DotsThreeIcon } from '@phosphor-icons/react/DotsThree';
import { HardDriveIcon } from '@phosphor-icons/react/HardDrive';
import { HardDrivesIcon } from '@phosphor-icons/react/HardDrives';
import { HouseIcon } from '@phosphor-icons/react/House';
import { LaptopIcon } from '@phosphor-icons/react/Laptop';
import { PencilSimpleIcon } from '@phosphor-icons/react/PencilSimple';
import { TrashIcon } from '@phosphor-icons/react/Trash';
import { type ReactNode, useId, useState } from 'react';
import {
  type DeviceHistoryView,
  type DeviceView,
  type RouteStatus,
  type SystemState,
  systemName,
} from '@/server/devices-types.ts';
import { Banner } from '@/web/components/Banner.tsx';
import { Chip } from '@/web/components/Chip.tsx';
import { cx } from '@/web/functions/cx.ts';
import { ListRow, RowToggle } from '@/web/components/List.tsx';
import { MenuButton } from '@/web/components/MenuButton.tsx';
import { IconTile, type Status, StatusDot } from '@/web/components/Status.tsx';
import { PowerControl } from './PowerControl.tsx';
import { LastRun, nextLine } from './PowerSchedule.tsx';
import { RouteChart } from './RouteChart.tsx';
import { ACTIONS, connections, describe, duration, mergeSlots, scheduleLine, STATES } from './words.ts';

const ICONS = {
  pc: DesktopTowerIcon,
  server: HardDrivesIcon,
  nas: HardDriveIcon,
  laptop: LaptopIcon,
  pi: CpuIcon,
  other: DevicesIcon,
};

const DOTS: Record<RouteStatus, Status> = { ok: 'up', failed: 'down', retrying: 'checking', checking: 'checking' };
const ANSWERS: Record<RouteStatus, string> = {
  ok: 'answering',
  failed: 'no answer',
  retrying: 'retrying',
  checking: 'checking',
};

/** The collapsed row's columns after the name: the two connections and when they were checked. */
function Marks({ device, now }: { device: DeviceView; now: number }) {
  return (
    <>
      {connections(device).map((connection) => (
        <span
          key={connection.key}
          data-mark={connection.key}
          className={cx(
            'flex items-center gap-1.5 text-small font-strong whitespace-nowrap',
            connection.status === 'failed' && 'text-down-text',
          )}
        >
          <StatusDot status={DOTS[connection.status]} small />
          {connection.label}
          <span className="sr-only">: {ANSWERS[connection.status]}</span>
        </span>
      ))}
      <span data-mark="time" className="justify-self-end text-meta whitespace-nowrap text-muted tabular-nums">
        <span className="sr-only">Last check </span>
        {device.lastCheckAt ? `${duration(now - Date.parse(device.lastCheckAt))} ago` : 'not yet'}
      </span>
    </>
  );
}

/** A titled part of the opened row. */
function Part(props: { title: string; note?: ReactNode; children: ReactNode }) {
  const id = useId();
  return (
    <section aria-labelledby={id} className="min-w-0">
      <div className="mb-1.5 flex flex-wrap items-baseline justify-between gap-x-3">
        <h3 id={id} className="text-body font-heavy">
          {props.title}
        </h3>
        {props.note && <p className="text-small text-muted tabular-nums">{props.note}</p>}
      </div>
      {props.children}
    </section>
  );
}

// One grid for the whole table, so every column, the last one too, starts at one x in each row.
const table =
  'grid grid-cols-[0.625rem_5rem_minmax(0,1fr)_auto] content-start gap-x-2 gap-y-0.5 rounded-control bg-inset px-3 py-2 text-small';
const tableRow = 'col-span-full grid min-h-6 grid-cols-subgrid items-center';

const SYSTEM_STATES: Record<SystemState, { word: string; dot: Status; look: string }> = {
  active: { word: 'Active', dot: 'up', look: 'bg-accent-soft text-on-accent-soft' },
  inactive: { word: 'Inactive', dot: 'unsent', look: 'bg-soft text-muted' },
  off: { word: 'Off', dot: 'unsent', look: 'bg-soft text-muted' },
  checking: { word: 'Checking', dot: 'checking', look: 'bg-soft text-muted' },
};

function Systems({ device }: { device: DeviceView }) {
  const { systems } = device;
  return (
    <ul className={table}>
      {systems.map((system, index) => {
        const { word, dot, look } = SYSTEM_STATES[device.systemStates[system.id] ?? 'checking'];
        const name = systemName(system, systems);
        const address = system.address + (index === 0 && systems.length > 1 ? ' · default' : '');
        return (
          <li key={system.id} className={tableRow}>
            <StatusDot status={dot} small />
            <span className="truncate font-strong" title={name}>
              {name}
            </span>
            <span className="truncate text-muted" title={address}>
              {address}
            </span>
            <span className={cx('justify-self-start rounded-chip px-1.5 text-meta font-heavy', look)}>{word}</span>
          </li>
        );
      })}
    </ul>
  );
}

function Connections({ device, now }: { device: DeviceView; now: number }) {
  return (
    <ul className={table}>
      {connections(device).map((connection) => (
        <li key={connection.key} className={tableRow}>
          <StatusDot status={DOTS[connection.status]} small />
          <span className="font-strong">{connection.label}</span>
          <span className="truncate text-muted" title={connection.address}>
            {connection.address}
          </span>
          <span
            className={cx(
              'justify-self-end text-meta tabular-nums',
              connection.status === 'failed' && 'font-strong text-down-text',
            )}
          >
            {connection.status === 'ok' && connection.lastOkAt
              ? `${duration(now - Date.parse(connection.lastOkAt))} ago`
              : connection.status === 'failed'
                ? 'No answer'
                : ANSWERS[connection.status]}
          </span>
        </li>
      ))}
      {!device.lanIp && (
        <li className={tableRow}>
          <StatusDot status="unsent" small />
          <span className="font-strong">LAN</span>
          <span className="col-span-2 text-muted">not configured</span>
        </li>
      )}
    </ul>
  );
}

/** Hardware on one line, and the notes under it. */
function Hardware({ device }: { device: DeviceView }) {
  const { cpu, ram, gpu, disks } = device.hardware;
  const facts = [
    ['CPU', cpu],
    ['RAM', ram],
    ['GPU', gpu],
    ['Disks', disks],
  ].filter(([, value]) => value);
  return (
    <div className="grid gap-1 text-small wrap-break-word">
      {facts.length === 0 ? (
        <p className="text-muted">Not added.</p>
      ) : (
        <dl className="flex flex-wrap gap-x-5 gap-y-1">
          {facts.map(([name, value]) => (
            <div key={name} className="flex min-w-0 gap-1.5">
              <dt className="text-muted">{name}</dt>
              <dd className="min-w-0">{value}</dd>
            </div>
          ))}
        </dl>
      )}
      {device.note && <p className="whitespace-pre-wrap text-muted">Notes: {device.note}</p>}
    </div>
  );
}

/** The 24 hours of the device as a whole: all Tailscale addresses in one strip, then the LAN. */
function strips(device: DeviceView, history: DeviceHistoryView | null) {
  // A kept read may be of an earlier address, whose day is not this one's.
  const slotsOf = ({ key, address }: DeviceView['routes'][number]) =>
    history?.routes.find((route) => route.key === key && route.address === address)?.slots;
  const systems = device.routes.filter((route) => route.key !== 'lan').map(slotsOf);
  const lan = device.routes.find((route) => route.key === 'lan');
  return [
    {
      key: 'tailscale',
      label: 'Tailscale',
      slots: systems.every((slots) => slots !== undefined) ? mergeSlots(systems) : undefined,
    },
    ...(lan ? [{ key: 'lan', label: 'LAN', slots: slotsOf(lan) }] : []),
  ];
}

export function DeviceRow(props: {
  device: DeviceView;
  /** The server's time, for ages. */
  now: number;
  /** The last good read; null before the first one. */
  history: DeviceHistoryView | null;
  /** The newest read failed. */
  historyFailed: boolean;
  open: boolean;
  onToggle: () => void;
  /** The address of the device's page. */
  editHref: string;
  onRemove: () => void;
  onTurnOn: (action: 'wake' | 'boot', systemId?: string) => Promise<unknown>;
  /** Opens the question before a turn-off. */
  onTurnOff: () => void;
}) {
  const { device, now, history } = props;
  // Also how a page that closes finds the row's chevron again.
  const panel = `panel-${device.id}`;
  const Icon = ICONS[device.kind];
  const [sending, setSending] = useState(false);
  /** Why the server refused the last press. */
  const [refused, setRefused] = useState<string>();
  const [dismissed, setDismissed] = useState<string>();

  const last = device.lastPower;
  // A failure of today stays in sight until it is dismissed or another action runs.
  const failed =
    last?.status === 'failed' && last.at !== dismissed && now - Date.parse(last.at) < 86_400_000
      ? `${ACTIONS[last.action]} failed: ${last.error}`
      : undefined;
  const warning = refused ?? failed;

  async function turnOn(action: 'wake' | 'boot', systemId?: string) {
    setSending(true);
    setRefused(undefined);
    try {
      await props.onTurnOn(action, systemId);
    } catch (error) {
      setRefused(`Turn on failed: ${(error as Error).message}`);
    } finally {
      setSending(false);
    }
  }

  return (
    <ListRow
      lead={
        <RowToggle
          open={props.open}
          onToggle={props.onToggle}
          label={`Details of ${device.name}`}
          controls={panel}
        />
      }
      mark={<IconTile icon={<Icon />} status={device.state} statusLabel={STATES[device.state]} />}
      title={device.name}
      chip={
        device.isHost && (
          // On a phone the house alone: the name needs the room.
          <Chip icon={<HouseIcon aria-hidden weight="fill" />}>
            <span className="@max-[32.25rem]:sr-only">This host</span>
          </Chip>
        )
      }
      description={describe(device, now)}
      detail={<Marks device={device} now={now} />}
      action={
        <>
          <PowerControl device={device} sending={sending} onTurnOn={turnOn} onTurnOff={props.onTurnOff} />
          {/* Its own box: the row styles every direct child, and the menu must stay out of that. */}
          <div data-part="more" className="flex">
            <MenuButton
              variant="plain"
              icon={<DotsThreeIcon weight="bold" />}
              aria-label={`More actions for ${device.name}`}
              menuLabel={`Actions for ${device.name}`}
              items={[
                {
                  label: 'Edit',
                  icon: <PencilSimpleIcon />,
                  onSelect: () => {
                    location.hash = props.editHref;
                  },
                },
                { label: 'Remove', icon: <TrashIcon />, danger: true, separated: true, onSelect: props.onRemove },
              ]}
            />
          </div>
        </>
      }
    >
      {warning && (
        <div className="px-3.5 pb-2.5">
          <Banner
            action={{
              label: 'Dismiss',
              name: `Dismiss the warning of ${device.name}`,
              onClick: () => {
                setRefused(undefined);
                setDismissed(last?.at);
              },
            }}
          >
            {warning}
          </Banner>
        </div>
      )}
      <div id={panel} hidden={!props.open} className="border-t border-border px-3.5 py-3">
        {props.open && (
          <div className="grid grid-cols-[minmax(0,1fr)] gap-4">
            <div className="grid grid-cols-2 gap-3 @max-[40rem]:grid-cols-1">
              <Part title="Systems">
                <Systems device={device} />
              </Part>
              <Part title="Connections">
                <Connections device={device} now={now} />
              </Part>
            </div>
            <RouteChart
              routes={strips(device, history)}
              end={history ? Date.parse(history.end) : now - (now % 60_000)}
              failed={props.historyFailed}
            />
            <Part title="Hardware">
              <Hardware device={device} />
            </Part>
            <Part title="Power schedule" note={device.scheduleNext && nextLine(device.scheduleNext)}>
              <p className="text-small">{device.isHost ? 'The host has no schedule.' : scheduleLine(device)}</p>
              {last && (
                <div className="mt-2">
                  <h4 className="text-small font-bold">Last power action</h4>
                  <LastRun run={last} now={now} />
                </div>
              )}
            </Part>
          </div>
        )}
      </div>
    </ListRow>
  );
}
