// The power schedule of a device, edited on its page.
import { type KeyboardEvent, useState } from 'react';
import { bootTargets, type Device, type DeviceView, systemName } from '@/server/devices-types.ts';
import { TimeField } from '@/web/components/Field.tsx';
import { Segmented } from '@/web/components/Segmented.tsx';
import { Switch } from '@/web/components/Switch.tsx';
import { WeekdayPicker } from '@/web/components/WeekdayPicker.tsx';
import { nextLine } from './words.ts';

type Schedule = Device['schedule'];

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
    if (event.key !== 'Enter') return;
    // Not the page's Save.
    event.preventDefault();
    props.onApply({});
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

/** Each change is saved at once. */
export function PowerSchedule(props: { device: DeviceView; save: (schedule: Schedule) => Promise<unknown> }) {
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
    <div className="grid grid-cols-[minmax(0,1fr)] gap-3.5">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3">
        <h3 className="text-body font-heavy">Power schedule</h3>
        {usable && <p className="text-meta text-muted tabular-nums">{nextLine(device.scheduleNext)}</p>}
      </div>
      {!usable && (
        <p className="text-small text-muted">To schedule it, choose how to turn it on or off above, then save.</p>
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
    </div>
  );
}
