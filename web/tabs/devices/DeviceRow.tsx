// One device: its row and what the row opens.
import { CpuIcon } from '@phosphor-icons/react/Cpu';
import { DesktopTowerIcon } from '@phosphor-icons/react/DesktopTower';
import { DeviceMobileIcon } from '@phosphor-icons/react/DeviceMobile';
import { DevicesIcon } from '@phosphor-icons/react/Devices';
import { DotsThreeIcon } from '@phosphor-icons/react/DotsThree';
import { HardDriveIcon } from '@phosphor-icons/react/HardDrive';
import { HardDrivesIcon } from '@phosphor-icons/react/HardDrives';
import { HouseIcon } from '@phosphor-icons/react/House';
import { LaptopIcon } from '@phosphor-icons/react/Laptop';
import { PencilSimpleIcon } from '@phosphor-icons/react/PencilSimple';
import { TrashIcon } from '@phosphor-icons/react/Trash';
import { useEffect, useState } from 'react';
import type { DeviceHistoryView, DeviceView } from '@/server/devices-types.ts';
import { read } from '@/web/functions/api.ts';
import { Banner } from '@/web/components/Banner.tsx';
import { Chip } from '@/web/components/Chip.tsx';
import { cx } from '@/web/functions/cx.ts';
import { ListRow, RowToggle } from '@/web/components/List.tsx';
import { MenuButton } from '@/web/components/MenuButton.tsx';
import { IconTile, StatusDot } from '@/web/components/Status.tsx';
import { DeviceDetails } from './DeviceDetails.tsx';
import { PowerControl } from './PowerControl.tsx';
import { ACTIONS, ANSWERS, connections, describe, DOTS, duration, STATES } from './words.ts';

const ICONS = {
  pc: DesktopTowerIcon,
  server: HardDrivesIcon,
  nas: HardDriveIcon,
  laptop: LaptopIcon,
  pi: CpuIcon,
  phone: DeviceMobileIcon,
  other: DevicesIcon,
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

// Kept outside the rows, so a row is still open on the way back from a device's page.
const openRows = new Set<string>();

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

export function DeviceRow(props: {
  device: DeviceView;
  /** The server's time, for ages. */
  now: number;
  /** The address of the device's page. */
  editHref: string;
  onRemove: () => void;
  onTurnOn: (action: 'wake' | 'boot', systemId?: string) => Promise<unknown>;
  /** Opens the question before a turn-off. */
  onTurnOff: () => void;
}) {
  const { device, now } = props;
  const [open, setOpen] = useState(() => openRows.has(device.id));
  const { history, historyFailed } = useHistory(device, open);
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

  function toggle() {
    if (open) openRows.delete(device.id);
    else openRows.add(device.id);
    setOpen(!open);
  }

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
      lead={<RowToggle open={open} onToggle={toggle} label={`Details of ${device.name}`} controls={panel} />}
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
      folded={{ time: device.lastCheckAt ? duration(now - Date.parse(device.lastCheckAt)) : 'not yet' }}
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
                {
                  label: 'Remove',
                  icon: <TrashIcon />,
                  danger: true,
                  separated: true,
                  onSelect: props.onRemove,
                },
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
      <div id={panel} hidden={!open} className="border-t border-border px-3.5 py-3">
        {open && <DeviceDetails device={device} now={now} history={history} historyFailed={historyFailed} />}
      </div>
    </ListRow>
  );
}
