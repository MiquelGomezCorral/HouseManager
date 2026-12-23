// Rows shaped like the device and reminder rows, built from kit parts.
import { ArrowSquareOutIcon } from '@phosphor-icons/react/ArrowSquareOut';
import { CpuIcon } from '@phosphor-icons/react/Cpu';
import { DesktopTowerIcon } from '@phosphor-icons/react/DesktopTower';
import { EyeIcon } from '@phosphor-icons/react/Eye';
import { HardDrivesIcon } from '@phosphor-icons/react/HardDrives';
import { HouseIcon } from '@phosphor-icons/react/House';
import { PencilSimpleIcon } from '@phosphor-icons/react/PencilSimple';
import { PowerIcon } from '@phosphor-icons/react/Power';
import { TrashIcon } from '@phosphor-icons/react/Trash';
import { type ReactNode, useId, useState } from 'react';
import { Banner } from '../../ui/Banner.tsx';
import { Button } from '../../ui/Button.tsx';
import { Chip } from '../../ui/Chip.tsx';
import { cx } from '../../ui/cx.ts';
import { TimeField } from '../../ui/Field.tsx';
import { List, ListRow, RowToggle } from '../../ui/List.tsx';
import { Section } from '../../ui/Section.tsx';
import { Segmented } from '../../ui/Segmented.tsx';
import { SplitButton } from '../../ui/SplitButton.tsx';
import { IconTile, StatusDot, StatusLine } from '../../ui/Status.tsx';
import { Switch } from '../../ui/Switch.tsx';
import { Tooltip } from '../../ui/Tooltip.tsx';
import { WeekdayPicker } from '../../ui/WeekdayPicker.tsx';

type Route = { state: 'ok' | 'failed' | 'retrying' | 'off'; name: string; value: string; result: string };

const routes = (state: Route['state'], result: string, name: string, ip: string): Route[] => [
  { state, name: 'Tailscale', value: name, result },
  { state, name: 'LAN', value: ip, result },
];

const RouteList = ({ items }: { items: Route[] }) => (
  <ul>
    {items.map((route) => (
      <StatusLine key={route.name} {...route} />
    ))}
  </ul>
);

const PowerOff = ({ name }: { name: string }) => (
  <Button icon={<PowerIcon />} aria-label={`Turn off ${name}`} className="w-full">
    Turn off
  </Button>
);

function Schedule() {
  const [on, setOn] = useState(true);
  const [off, setOff] = useState(false);
  const [onDays, setOnDays] = useState([1, 2, 3, 4, 5]);
  const [offDays, setOffDays] = useState([1, 2, 3, 4, 5, 6, 7]);
  const [system, setSystem] = useState<'ubuntu' | 'windows'>('ubuntu');
  // Two groups to a line, so what wraps on the right goes under the days, not under the switch.
  const line = 'flex flex-wrap items-start gap-x-3 gap-y-2';
  const when = 'flex items-end gap-3';
  const rest = 'flex min-w-0 grow basis-80 flex-wrap items-end gap-x-3 gap-y-2';
  return (
    // The column may be narrower than the weekday picker asks for.
    <div className="grid grid-cols-[minmax(0,1fr)] gap-3">
      <div className={line}>
        <div className={when}>
          <Switch label="Turn on on a schedule" checked={on} onChange={(e) => setOn(e.target.checked)} />
          <TimeField label="Turn on at" defaultValue="08:00" className="w-36" />
        </div>
        <div className={rest}>
          <div className="w-80 max-w-full">
            <WeekdayPicker label="Days" value={onDays} onChange={setOnDays} />
          </div>
          <div className="w-48 max-w-full">
            <Segmented
              label="Boot into"
              options={[
                { value: 'ubuntu', label: 'Ubuntu' },
                { value: 'windows', label: 'Windows' },
              ]}
              value={system}
              onChange={setSystem}
            />
          </div>
        </div>
      </div>
      <div className={line}>
        <div className={when}>
          <Switch label="Turn off on a schedule" checked={off} onChange={(e) => setOff(e.target.checked)} />
          <TimeField label="Turn off at" defaultValue="23:30" className="w-36" />
        </div>
        <div className={rest}>
          <div className="w-80 max-w-full">
            <WeekdayPicker label="Days" value={offDays} onChange={setOffDays} />
          </div>
        </div>
      </div>
    </div>
  );
}

const facts = [
  ['CPU', '8 cores'],
  ['RAM', '32 GB'],
  ['GPU', 'Not added'],
  ['MAC address', '02:00:00:00:00:01'],
  ['Systems', 'Ubuntu (default), Windows'],
];

function DeviceRows() {
  const [open, setOpen] = useState(false);
  const panel = useId();
  return (
    <List label="Example devices">
      <ListRow
        lead={<RowToggle open={open} onToggle={() => setOpen(!open)} label="Details of tower" controls={panel} />}
        mark={<IconTile icon={<DesktopTowerIcon />} status="up" statusLabel="Up" />}
        title="tower"
        description="Dual-boot PC · Ubuntu"
        detail={<RouteList items={routes('ok', '12 s ago', 'tower', '192.0.2.10')} />}
        action={<PowerOff name="tower" />}
      >
        <Banner
          className="mx-2 mb-2"
          action={{ label: 'Edit device', name: 'Edit device tower', onClick: () => {} }}
        >
          SSH refused the key.
        </Banner>
        <div id={panel} hidden={!open} className="border-t border-border px-3.5 py-2">
          <Section title="Power schedule" meta="Next: turn on tomorrow at 08:00">
            <Schedule />
          </Section>
          <Section title="Hardware">
            <dl className="grid grid-cols-3 gap-x-5 gap-y-2.5 rounded-control bg-inset px-3.5 py-3 max-sm:grid-cols-2">
              {facts.map(([name, value]) => (
                // A long value takes a whole line on a phone rather than breaking.
                <div key={name} className={cx('min-w-0', value.length > 15 && 'max-sm:col-span-full')}>
                  <dt className="text-meta text-muted">{name}</dt>
                  <dd className="wrap-break-word">{value}</dd>
                </div>
              ))}
            </dl>
          </Section>
          <Section title="Notes">
            <p>Main PC. Ubuntu by default, Windows second.</p>
          </Section>
          <div className="mt-2 flex justify-between gap-2">
            <Button variant="quiet" icon={<PencilSimpleIcon />} aria-label="Edit tower">
              Edit
            </Button>
            <Button variant="remove" icon={<TrashIcon />} aria-label="Remove tower">
              Remove
            </Button>
          </div>
        </div>
      </ListRow>
      <Row
        title="pantry-pi"
        chip={<Chip icon={<HouseIcon aria-hidden weight="fill" />}>This host</Chip>}
        description="Raspberry Pi"
        mark={<IconTile icon={<CpuIcon />} status="up" statusLabel="Up" />}
        routes={routes('ok', '12 s ago', 'pantry-pi', '192.0.2.11')}
        action={<PowerOff name="pantry-pi" />}
      />
      <Row
        title="shelf-nas"
        description="NAS · down 3 days"
        mark={<IconTile icon={<HardDrivesIcon />} status="down" statusLabel="Down" />}
        routes={routes('failed', 'failed', 'shelf-nas', '192.0.2.12')}
        action={
          <Tooltip label="Watch only: shelf-nas" text="This device has no turn-on and no turn-off method.">
            <EyeIcon aria-hidden />
            Watch only
          </Tooltip>
        }
      />
      <Row
        title="attic-pc"
        description="Windows PC · starting"
        mark={<IconTile icon={<DesktopTowerIcon />} status="starting" statusLabel="Starting" />}
        routes={[
          { state: 'retrying', name: 'Tailscale', value: 'attic-pc', result: 'retrying' },
          { state: 'off', name: 'LAN', value: '', result: 'not configured' },
        ]}
        action={
          <Button busy aria-label="Starting attic-pc" className="w-full">
            Starting…
          </Button>
        }
      />
      <Row
        title="loft-tower"
        description="Dual-boot PC · off 5 min"
        mark={<IconTile icon={<DesktopTowerIcon />} status="down" statusLabel="Down" />}
        routes={routes('failed', 'failed', 'loft-tower', '192.0.2.13')}
        action={
          <SplitButton
            variant="tonal"
            icon={<PowerIcon />}
            onClick={() => {}}
            label="Turn on loft-tower"
            menuLabel="Choose the system to start on loft-tower"
            items={[
              { label: 'Ubuntu', hint: 'default', onSelect: () => {} },
              { label: 'Windows', onSelect: () => {} },
            ]}
          >
            Turn on
          </SplitButton>
        }
      />
      <Row
        title="living-room-media-computer-with-a-name-far-too-long-for-its-row"
        chip={<Chip>Long name</Chip>}
        description="Other · checking, with a description that is also too long to fit on the line"
        mark={<IconTile icon={<DesktopTowerIcon />} status="checking" statusLabel="Checking" />}
        routes={routes('retrying', 'retrying', 'living-room-media.example.invalid', '192.0.2.14')}
        action={
          <Button
            icon={<PowerIcon />}
            aria-label="Turn off living-room-media-computer-with-a-name-far-too-long-for-its-row"
            disabled
            className="w-full"
          >
            Turn off
          </Button>
        }
      />
    </List>
  );
}

/** A device row with nothing to show in its panel. */
function Row(props: {
  title: string;
  chip?: ReactNode;
  description: string;
  mark: ReactNode;
  routes: Route[];
  action: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const panel = useId();
  return (
    <ListRow
      lead={<RowToggle open={open} onToggle={() => setOpen(!open)} label={`Details of ${props.title}`} controls={panel} />}
      mark={props.mark}
      title={props.title}
      chip={props.chip}
      description={props.description}
      detail={<RouteList items={props.routes} />}
      action={props.action}
    >
      <div id={panel} hidden={!open} className="border-t border-border px-3.5 py-3 text-small">
        Nothing to show in this example.
      </div>
    </ListRow>
  );
}

const results = {
  sent: { word: 'Sent', color: undefined },
  failed: { word: 'Failed', color: 'text-down-text' },
  unsent: { word: 'Not sent yet', color: undefined },
  sending: { word: 'Sending…', color: undefined },
  unknown: { word: 'May have been sent', color: 'text-pending-text' },
};

function ReminderRow(props: {
  title: string;
  schedule: string;
  page: string;
  /** A warning that belongs to this row, shown under it. */
  notice?: string;
  enabled?: boolean;
  status: keyof typeof results;
  /** Missing while nothing was ever sent. */
  when?: string;
  onManage: () => void;
}) {
  const [on, setOn] = useState(props.enabled ?? true);
  const result = results[props.status];
  return (
    <ListRow
      lead={<Switch label={`${props.title} reminder`} checked={on} onChange={(e) => setOn(e.target.checked)} />}
      title={props.title}
      description={
        <span className="flex">
          <span className="shrink-0 whitespace-pre">{props.schedule} · </span>
          {/* Cuts itself and draws its focus ring inside: the row clips whatever sticks out.
              The 3 px on each side keep the ring off the text. */}
          <a
            href="#/kit"
            className="relative -ms-[3px] min-w-0 overflow-x-clip px-[3px] text-ellipsis font-semibold text-accent underline underline-offset-2 focus-visible:-outline-offset-3 pointer-coarse:after:absolute pointer-coarse:after:inset-x-0 pointer-coarse:after:-inset-y-[11px]"
          >
            {props.page}
            <ArrowSquareOutIcon aria-hidden className="ms-1 inline size-3" />
          </a>
        </span>
      }
      detail={
        <div className="tabular-nums">
          <p className={cx('flex items-center gap-1.75 text-small font-bold', result.color)}>
            <StatusDot status={props.status} small />
            {result.word}
          </p>
          {props.when && <p className="text-meta text-muted">{props.when}</p>}
        </div>
      }
      action={
        <Button aria-label={`Manage ${props.title}`} onClick={props.onManage}>
          Manage
        </Button>
      }
    >
      {props.notice && <Banner className="mx-2 mb-2">{props.notice}</Banner>}
    </ListRow>
  );
}

export function ExampleRows() {
  const [managed, setManaged] = useState('');
  return (
    <>
      <section aria-labelledby="kit-devices">
        <h2 id="kit-devices" className="mb-2 text-body font-heavy">Device rows</h2>
        <DeviceRows />
      </section>
      <section aria-labelledby="kit-reminders">
        <h2 id="kit-reminders" className="mb-2 text-body font-heavy">Reminder rows</h2>
        <Banner action={{ label: 'Connect', onClick: () => setManaged('Connect') }} className="mb-2">
          Not connected to Notion.
        </Banner>
        <List label="Example reminders">
          <ReminderRow
            title="Water the fern"
            schedule="Mon and Thu at 09:00"
            page="Fern"
            status="sent"
            when="Mon 09:00"
            onManage={() => setManaged('Water the fern')}
          />
          <ReminderRow
            title="Descale the kettle"
            schedule="Every 3 days at 09:00"
            page="Kitchen"
            status="sent"
            when="2 days ago"
            onManage={() => setManaged('Descale the kettle')}
          />
          <ReminderRow
            title="Test the smoke alarm"
            schedule="Monthly, day 1 at 10:00"
            page="House things"
            enabled={false}
            status="failed"
            when="1 Dec 10:00"
            notice="Page not shared with the Notion connection."
            onManage={() => setManaged('Test the smoke alarm')}
          />
          <ReminderRow
            title="Clean the air filter"
            schedule="Monthly, day 15 at 09:00"
            page="House things"
            status="unsent"
            onManage={() => setManaged('Clean the air filter')}
          />
          <ReminderRow
            title="Check the mailbox"
            schedule="Fri at 18:00"
            page="House things"
            status="unknown"
            when="Fri 18:00"
            onManage={() => setManaged('Check the mailbox')}
          />
          <ReminderRow
            title="Take out the recycling"
            schedule="Tue at 19:00"
            page="House things"
            status="sending"
            when="Tue 19:00"
            onManage={() => setManaged('Take out the recycling')}
          />
          <ReminderRow
            title="Change the water filter under the kitchen sink before the guests arrive"
            schedule="Every 90 days at 18:30"
            page="A page with a very long title that must be cut"
            status="sent"
            when="Yesterday"
            onManage={() => setManaged('the water filter')}
          />
        </List>
        <p aria-live="polite" className="mt-1 min-h-[1lh] text-meta text-muted">
          {managed && `Chosen: ${managed}`}
        </p>
      </section>
    </>
  );
}
