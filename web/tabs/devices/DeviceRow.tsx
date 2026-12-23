// One device: its row (P29) and what the row opens (P30).
import { CircleNotchIcon } from '@phosphor-icons/react/CircleNotch';
import { CpuIcon } from '@phosphor-icons/react/Cpu';
import { DesktopTowerIcon } from '@phosphor-icons/react/DesktopTower';
import { DevicesIcon } from '@phosphor-icons/react/Devices';
import { EyeIcon } from '@phosphor-icons/react/Eye';
import { HardDriveIcon } from '@phosphor-icons/react/HardDrive';
import { HardDrivesIcon } from '@phosphor-icons/react/HardDrives';
import { HouseIcon } from '@phosphor-icons/react/House';
import { LaptopIcon } from '@phosphor-icons/react/Laptop';
import { PencilSimpleIcon } from '@phosphor-icons/react/PencilSimple';
import { PowerIcon } from '@phosphor-icons/react/Power';
import { TrashIcon } from '@phosphor-icons/react/Trash';
import { useId } from 'react';
import type { DeviceHistoryView, DeviceView } from '../../../server/devices-types.ts';
import { Button } from '../../ui/Button.tsx';
import { Chip } from '../../ui/Chip.tsx';
import { cx } from '../../ui/cx.ts';
import { ListRow, RowToggle } from '../../ui/List.tsx';
import { Section } from '../../ui/Section.tsx';
import { IconTile, StatusLine } from '../../ui/Status.tsx';
import { Tooltip } from '../../ui/Tooltip.tsx';
import { RouteChart } from './RouteChart.tsx';
import { describe, duration, scheduleLine, STATES, systemName } from './words.ts';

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

/** The power control. Turning devices on and off comes later, so the button only explains. */
function Power({ device }: { device: DeviceView }) {
  if (!device.canWake && !device.canOff) {
    return (
      <Tooltip
        label={`Watch only: ${device.name}`}
        text={
          device.isHost
            ? 'This is the host, and it has no turn-off method.'
            : 'This device has no turn-on and no turn-off method.'
        }
      >
        <EyeIcon aria-hidden />
        Watch only
      </Tooltip>
    );
  }
  if (device.state === 'starting') {
    return (
      <Tooltip disabledButton label={`Starting ${device.name}`} text="Waiting for it to answer.">
        <CircleNotchIcon aria-hidden className="animate-spin" />
        Starting…
      </Tooltip>
    );
  }
  // Without a sign that it runs, offer to turn it on: that is the harmless one of the two.
  const word = device.canOff && (device.state === 'up' || !device.canWake) ? 'Turn off' : 'Turn on';
  return (
    <Tooltip disabledButton label={`${word} ${device.name}`} text="Power control is not available yet.">
      <PowerIcon aria-hidden />
      {word}
    </Tooltip>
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
    ['MAC address', device.mac ?? ''],
    [
      several ? 'Systems' : 'System',
      device.systems
        .map((system, index) => systemName(system) + (several && index === 0 ? ' (default)' : ''))
        .join(', '),
    ],
  ];
  return (
    <dl className="grid grid-cols-3 gap-x-6 gap-y-3 rounded-control bg-inset px-4 py-3.5 max-sm:grid-cols-2">
      {facts.map(([name, value]) => (
        // A long value takes a whole line on a phone rather than breaking.
        <div key={name} className={cx('min-w-0', value.length > 15 && 'max-sm:col-span-full')}>
          <dt className="text-meta text-muted">{name}</dt>
          <dd className={cx('wrap-break-word', !value && 'text-muted')}>{value || 'Not added'}</dd>
        </div>
      ))}
    </dl>
  );
}

export function DeviceRow(props: {
  device: DeviceView;
  /** The server's time of this state, for ages. */
  now: number;
  /** The last good read; null before the first one. */
  history: DeviceHistoryView | null;
  /** The newest read failed. */
  historyFailed: boolean;
  open: boolean;
  onToggle: () => void;
  onEdit: () => void;
  onRemove: () => void;
}) {
  const { device, now, history } = props;
  const panel = useId();
  const Icon = ICONS[device.kind];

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
      action={<Power device={device} />}
    >
      <div id={panel} hidden={!props.open} className="border-t border-border px-3.5 py-3">
        {props.open && (
          <RouteChart
            routes={device.routes.map(({ key, label }) => ({
              key,
              label,
              slots: history?.routes.find((route) => route.key === key)?.slots,
            }))}
            end={history ? Date.parse(history.end) : now - (now % 60_000)}
            failed={props.historyFailed}
          />
        )}
        <div className="mt-3">
          {!device.isHost && (
            <Section title="Power schedule">
              <p className="text-small">{scheduleLine(device)}</p>
            </Section>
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
