// What an opened device row shows: systems, connections, the 24 hours, hardware and schedule.
import { type ReactNode, useId } from 'react';
import {
  type DeviceHistoryView,
  type DeviceView,
  type PowerRun,
  type SystemState,
  systemName,
} from '@/server/devices-types.ts';
import { type Status, StatusDot } from '@/web/components/Status.tsx';
import { cx } from '@/web/functions/cx.ts';
import { RouteChart } from './RouteChart.tsx';
import { ACTIONS, ANSWERS, connections, DOTS, duration, mergeSlots, nextLine, scheduleLine } from './words.ts';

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
const table = 'grid content-start gap-x-2 gap-y-0.5 rounded-control bg-inset px-3 py-2 text-small';
// A long system name takes the room it needs and shares what is short with its address.
// Room to spare goes to the address column, which keeps the state at the right edge.
const systemColumns = 'grid-cols-[0.625rem_minmax(5rem,max-content)_minmax(2rem,auto)_max-content]';
const connectionColumns = 'grid-cols-[0.625rem_5rem_minmax(0,1fr)_auto]';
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
    <ul className={cx(table, systemColumns)}>
      {systems.map((system, index) => {
        const { word, dot, look } = SYSTEM_STATES[device.systemStates[system.id] ?? 'checking'];
        const name = systemName(system, systems);
        const address = system.address + (index === 0 && systems.length > 1 ? ' · default' : '');
        return (
          <li key={system.id} className={tableRow}>
            <StatusDot status={dot} small />
            <span className="truncate pr-2 font-strong" title={name}>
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
    <ul className={cx(table, connectionColumns)}>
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

const STATUSES: Record<string, string> = {
  running: 'Running',
  'dry-run': 'Dry run',
  done: 'Done',
  failed: 'Failed',
  skipped: 'Skipped',
  interrupted: 'Interrupted',
};

/** The recorded steps of one power action. */
function LastRun({ run, now }: { run: PowerRun; now: number }) {
  return (
    <div className="min-w-0">
      <p className="text-meta text-muted">
        {ACTIONS[run.action]} · {run.source === 'schedule' ? 'by the schedule' : 'by hand'} ·{' '}
        {duration(now - Date.parse(run.at))} ago ·{' '}
        <span className={cx(run.status === 'failed' && 'text-down-text')}>
          {STATUSES[run.status] ?? run.status}
        </span>
      </p>
      {run.error && <p className="text-meta text-down-text wrap-anywhere">{run.error}</p>}
      {run.steps.length > 0 && (
        <ol
          aria-label="Recorded steps"
          className="mt-1 grid gap-1 rounded-control bg-inset px-3 py-2 font-mono text-meta whitespace-pre-wrap wrap-anywhere"
        >
          {run.steps.map((step, index) => (
            <li key={index}>{step}</li>
          ))}
        </ol>
      )}
    </div>
  );
}

export function DeviceDetails({
  device,
  now,
  history,
  historyFailed,
}: {
  device: DeviceView;
  /** The server's time, for ages. */
  now: number;
  /** The last good read; null before the first one. */
  history: DeviceHistoryView | null;
  /** The newest read failed. */
  historyFailed: boolean;
}) {
  const last = device.lastPower;

  return (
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
        failed={historyFailed}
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
  );
}
