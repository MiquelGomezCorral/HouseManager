// "Power schedule" in an open row (P19, P30): the two times, and what the last action did.
import { type KeyboardEvent, useState } from 'react';
import { bootTargets, type Device, type DeviceView, type PowerRun, systemName } from '../../../server/devices-types.ts';
import { cx } from '../../ui/cx.ts';
import { TimeField } from '../../ui/Field.tsx';
import { Section } from '../../ui/Section.tsx';
import { Segmented } from '../../ui/Segmented.tsx';
import { Switch } from '../../ui/Switch.tsx';
import { DAYS, WeekdayPicker } from '../../ui/WeekdayPicker.tsx';
import { ACTIONS, duration } from './words.ts';

type Schedule = Device['schedule'];

const STATUSES: Record<string, string> = {
  running: 'Running',
  'dry-run': 'Dry run',
  done: 'Done',
  failed: 'Failed',
  skipped: 'Skipped',
  interrupted: 'Interrupted',
};

/** The recorded steps of one power action. */
export function LastRun({ run, now }: { run: PowerRun; now: number }) {
  return (
    <div className="min-w-0">
      <p className="text-meta text-muted">
        {ACTIONS[run.action]} · {run.source === 'schedule' ? 'by the schedule' : 'by hand'} ·{' '}
        {duration(now - Date.parse(run.at))} ago ·{' '}
        <span className={cx(run.status === 'failed' && 'text-down-text')}>{STATUSES[run.status] ?? run.status}</span>
      </p>
      {run.error && <p className="text-meta text-down-text wrap-anywhere">{run.error}</p>}
      {run.steps.length > 0 && (
        <ol aria-label="Recorded steps" className="mt-1 grid gap-1 rounded-control bg-inset px-3 py-2 font-mono text-meta whitespace-pre-wrap wrap-anywhere">
          {run.steps.map((step, index) => (
            <li key={index}>{step}</li>
          ))}
        </ol>
      )}
    </div>
  );
}

export function nextLine(next: DeviceView['scheduleNext']): string {
  if (!next) return 'Next: nothing scheduled';
  const weekday = DAYS[(new Date(`${next.date}T00:00:00Z`).getUTCDay() || 7) - 1];
  const day = next.inDays === 0 ? 'today' : next.inDays === 1 ? 'tomorrow' : weekday;
  return `Next: turn ${next.kind} ${day} at ${next.time}`;
}

function Timing(props: {
  kind: 'on' | 'off';
  name: string;
  value: { enabled: boolean; time: string; days: number[] };
  /** Keeps a change on screen. */
  onEdit: (part: { time: string }) => void;
  /** Stores the schedule with this change. */
  onApply: (part: { enabled?: boolean; time?: string; days?: number[] }) => void;
  /** The "Boot into" choice, for a turn-on time of a device with several systems. */
  boot?: React.ReactNode;
}) {
  const { kind, value } = props;
  const enter = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Enter') props.onApply({});
  };
  return (
    <div
      role="group"
      aria-label={`Turn ${kind}`}
      className="grid grid-cols-[2.5rem_8rem_minmax(0,23rem)_minmax(0,13rem)] items-end gap-x-4 gap-y-2 @max-[46.25rem]:grid-cols-[2.5rem_8rem_minmax(0,1fr)] @max-[32.25rem]:grid-cols-[2.5rem_minmax(0,1fr)] @max-[32.25rem]:gap-x-3"
    >
      <Switch
        label={`Schedule for turning ${props.name} ${kind}`}
        checked={value.enabled}
        onChange={(event) => props.onApply({ enabled: event.target.checked })}
      />
      {/* A typed time is stored on leaving the field, never half-typed. */}
      <TimeField
        label={`Turn ${kind} at`}
        value={value.time}
        onChange={(event) => props.onEdit({ time: event.target.value })}
        onBlur={() => props.onApply({})}
        onKeyDown={enter}
      />
      <div className="min-w-0 @max-[32.25rem]:col-span-full">
        <WeekdayPicker label="Days" value={value.days} onChange={(days) => props.onApply({ days })} />
      </div>
      {props.boot && (
        <div className="min-w-0 @max-[46.25rem]:col-start-3 @max-[32.25rem]:col-span-full @max-[32.25rem]:col-start-1">
          {props.boot}
        </div>
      )}
    </div>
  );
}

export function PowerSchedule(props: {
  device: DeviceView;
  /** The server's time, for ages. */
  now: number;
  save: (schedule: Schedule) => Promise<unknown>;
}) {
  const { device } = props;
  const { systems } = device;
  const stored = JSON.stringify(device.schedule);
  const [draft, setDraft] = useState(device.schedule);
  const [seen, setSeen] = useState(stored);
  const [error, setError] = useState<string>();
  // A new answer of the server replaces what is on screen; a poll with the same one does not.
  if (seen !== stored) {
    setSeen(stored);
    setDraft(device.schedule);
  }

  async function apply(next: Schedule) {
    // A cleared time field goes back to the stored time.
    const whole = {
      on: { ...next.on, time: next.on.time || device.schedule.on.time },
      off: { ...next.off, time: next.off.time || device.schedule.off.time },
    };
    setDraft(whole);
    if (JSON.stringify(whole) === stored) return;
    setError(undefined);
    try {
      await props.save(whole);
    } catch (failure) {
      setDraft(device.schedule);
      setError((failure as Error).message);
    }
  }

  const others = bootTargets(device);
  const target = draft.on.systemId ?? systems[0]?.id;
  const usable = device.canWake || device.canOff;

  return (
    <Section title="Power schedule" meta={usable ? nextLine(device.scheduleNext) : undefined}>
      <div className="grid grid-cols-[minmax(0,1fr)] gap-3.5">
        {!usable && (
          <p className="text-small text-muted">To schedule it, choose how to turn it on or off in Edit.</p>
        )}
        {device.canWake && (
          <Timing
            kind="on"
            name={device.name}
            value={draft.on}
            onEdit={(part) => setDraft({ ...draft, on: { ...draft.on, ...part } })}
            onApply={(part) => apply({ ...draft, on: { ...draft.on, ...part } })}
            boot={
              others.length > 0 && (
                <Segmented
                  label="Boot into"
                  options={[systems[0], ...others].map((system) => ({
                    value: system.id,
                    label: systemName(system, systems),
                  }))}
                  value={target}
                  onChange={(systemId) => apply({ ...draft, on: { ...draft.on, systemId } })}
                />
              )
            }
          />
        )}
        {device.canOff && (
          <Timing
            kind="off"
            name={device.name}
            value={draft.off}
            onEdit={(part) => setDraft({ ...draft, off: { ...draft.off, ...part } })}
            onApply={(part) => apply({ ...draft, off: { ...draft.off, ...part } })}
          />
        )}
        <p role="alert" className="text-small text-down-text empty:hidden">
          {error}
        </p>
        {device.lastPower && (
          <div className="min-w-0">
            <h3 className="text-small font-bold">Last power action</h3>
            <LastRun run={device.lastPower} now={props.now} />
          </div>
        )}
      </div>
    </Section>
  );
}
