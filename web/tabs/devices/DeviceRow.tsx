// One device: its row (P29) and what the row opens (P30).
import { CpuIcon } from '@phosphor-icons/react/Cpu';
import { DesktopTowerIcon } from '@phosphor-icons/react/DesktopTower';
import { DevicesIcon } from '@phosphor-icons/react/Devices';
import { HardDriveIcon } from '@phosphor-icons/react/HardDrive';
import { HardDrivesIcon } from '@phosphor-icons/react/HardDrives';
import { HouseIcon } from '@phosphor-icons/react/House';
import { LaptopIcon } from '@phosphor-icons/react/Laptop';
import { PencilSimpleIcon } from '@phosphor-icons/react/PencilSimple';
import { TrashIcon } from '@phosphor-icons/react/Trash';
import { useId, useState } from 'react';
import { type Device, type DeviceHistoryView, type DeviceView, OS } from '../../../server/devices-types.ts';
import { Banner } from '../../ui/Banner.tsx';
import { Button } from '../../ui/Button.tsx';
import { Chip } from '../../ui/Chip.tsx';
import { cx } from '../../ui/cx.ts';
import { ListRow, RowToggle } from '../../ui/List.tsx';
import { Section } from '../../ui/Section.tsx';
import { IconTile, StatusLine } from '../../ui/Status.tsx';
import { PowerControl } from './PowerControl.tsx';
import { LastRun, PowerSchedule } from './PowerSchedule.tsx';
import { RouteChart } from './RouteChart.tsx';
import { ACTIONS, describe, duration, STATES } from './words.ts';

const ICONS = {
  pc: DesktopTowerIcon,
  server: HardDrivesIcon,
  nas: HardDriveIcon,
  laptop: LaptopIcon,
  pi: CpuIcon,
  other: DevicesIcon,
};

function RouteLines({ device, now }: { device: DeviceView; now: number }) {
  return (
    <ul>
      {device.routes.map((route) => (
        <StatusLine
          key={route.key}
          state={route.status}
          name={route.label}
          value={route.address}
          result={
            route.status === 'ok' && route.lastOkAt
              ? `${duration(now - Date.parse(route.lastOkAt))} ago`
              : route.status
          }
        />
      ))}
      {!device.lanIp && <StatusLine state="off" name="LAN" value="" result="not configured" />}
    </ul>
  );
}

function Facts({ device }: { device: DeviceView }) {
  const { cpu, ram, gpu, disks } = device.hardware;
  const several = device.systems.length > 1;
  const facts = [
    ['CPU', cpu],
    ['RAM', ram],
    ['GPU', gpu],
    ['Disks', disks],
    ['LAN IP', device.lanIp],
    ['MAC address', device.mac],
  ] as const;
  return (
    <dl className="grid grid-cols-3 gap-x-6 gap-y-3 rounded-control bg-inset px-4 py-3.5 wrap-break-word max-sm:grid-cols-2">
      {facts.map(([name, value]) => (
        <div key={name} className="min-w-0">
          <dt className="text-meta text-muted">{name}</dt>
          <dd className={cx(!value && 'text-muted')}>{value || 'Not added'}</dd>
        </div>
      ))}
      {/* Name and address of each system, in full here as the row cuts a long one. */}
      <div className="col-span-full min-w-0">
        <dt className="text-meta text-muted">{several ? 'Systems' : 'System'}</dt>
        {device.systems.map((system, index) => (
          <dd key={system.id}>
            {system.label || OS[system.os]}
            {several && index === 0 && ' (default)'} · {system.address}
          </dd>
        ))}
      </div>
    </dl>
  );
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
  onEdit: () => void;
  onRemove: () => void;
  onTurnOn: (action: 'wake' | 'boot', systemId?: string) => Promise<unknown>;
  /** Opens the question before a turn-off. */
  onTurnOff: () => void;
  saveSchedule: (schedule: Device['schedule']) => Promise<unknown>;
}) {
  const { device, now, history } = props;
  const panel = useId();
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
      chip={device.isHost && <Chip icon={<HouseIcon aria-hidden weight="fill" />}>This host</Chip>}
      description={describe(device, now)}
      detail={<RouteLines device={device} now={now} />}
      action={
        <PowerControl device={device} sending={sending} onTurnOn={turnOn} onTurnOff={props.onTurnOff} />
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
          <RouteChart
            routes={device.routes.map(({ key, label, address }) => ({
              key,
              label,
              // A kept read may be of an earlier address, whose day is not this one's.
              slots: history?.routes.find((route) => route.key === key && route.address === address)?.slots,
            }))}
            end={history ? Date.parse(history.end) : now - (now % 60_000)}
            failed={props.historyFailed}
          />
        )}
        <div className="mt-3">
          {!device.isHost ? (
            <PowerSchedule device={device} now={now} save={props.saveSchedule} />
          ) : (
            // The host has no schedule, so what its turn-off did is shown on its own.
            last && (
              <Section title="Last power action">
                <LastRun run={last} now={now} />
              </Section>
            )
          )}
          <Section title="Hardware">
            <Facts device={device} />
          </Section>
          <Section title="Notes">
            <p className={cx('text-small whitespace-pre-wrap wrap-break-word', !device.note && 'text-muted')}>
              {device.note || 'No notes.'}
            </p>
          </Section>
        </div>
        <div className="mt-2 flex justify-between gap-2">
          <Button variant="quiet" icon={<PencilSimpleIcon />} aria-label={`Edit ${device.name}`} onClick={props.onEdit} className="min-w-27.5">
            Edit
          </Button>
          <Button variant="remove" icon={<TrashIcon />} aria-label={`Remove ${device.name}`} onClick={props.onRemove} className="min-w-27.5">
            Remove
          </Button>
        </div>
      </div>
    </ListRow>
  );
}
