// Each device's power times (P19): saving them, the next one, and running the ones that are due.
import { isDeepStrictEqual } from 'node:util';
import { latestDue, localDate, nextDue } from './calendar.ts';
import { addressesOf, bootTargets, type Device, type DeviceView } from './devices-types.ts';
import { isThisHost } from './hostself.ts';
import { HttpError } from './http.ts';
import { isBusy, power, type PowerRequest } from './power.ts';
import { data } from './store.ts';
import { isRecord, isString, isTime, isWeekdays } from './validate.ts';

const KINDS = ['on', 'off'] as const;
type Kind = (typeof KINDS)[number];

/** A time noticed later than this after its moment is missed, and never replayed. */
const WINDOW_MS = 5 * 60_000;
/** Keys of older occurrences are dropped. */
const KEPT_DAYS = 40;
const DAY_MS = 86_400_000;

/** What this kind of time asks for, or null when the device has no method for it. */
function requestFor(device: Device, kind: Kind): PowerRequest | null {
  if (device.power[kind].method === 'none') return null;
  if (kind === 'off') return { action: 'off' };
  const system = device.systems.find((each) => each.id === device.schedule.on.systemId);
  return system && system !== device.systems[0]
    ? { action: 'boot', systemId: system.id }
    : { action: 'wake' };
}

const weekly = (device: Device, kind: Kind) => {
  const { days, time } = device.schedule[kind];
  return { kind: 'weekdays', days, time } as const;
};

/** The occurrence of this time that may run now: due at most five minutes ago. */
function dueNow(device: Device, kind: Kind, now: Date) {
  if (!device.schedule[kind].enabled) return null;
  const due = latestDue(weekly(device, kind), now);
  if (!due || now.getTime() - due.at.getTime() >= WINDOW_MS) return null;
  return { ...due, key: `${device.id}|${kind}|${due.date}` };
}

/** The next time the schedule will do something, by the server's calendar. */
export function nextPowerTime(device: Device, now: Date): DeviceView['scheduleNext'] {
  const next = KINDS.filter((kind) => device.schedule[kind].enabled && requestFor(device, kind))
    .flatMap((kind) => {
      const found = nextDue(weekly(device, kind), now);
      return found ? [{ kind, ...found }] : [];
    })
    .sort((a, b) => a.at.getTime() - b.at.getTime())[0];
  if (!next) return null;
  const inDays = Math.round((Date.parse(next.date) - Date.parse(localDate(now))) / DAY_MS);
  return { kind: next.kind, date: next.date, time: device.schedule[next.kind].time, inDays };
}

/** Writes keys, so that these occurrences never run (again), and drops old ones. */
async function take(keys: string[]) {
  if (keys.length === 0) return;
  await data.journal.update((draft) => {
    const now = new Date();
    for (const key of keys) draft.scheduleKeys[key] = now.toISOString();
    const oldest = localDate(new Date(now.getTime() - KEPT_DAYS * DAY_MS));
    for (const key of Object.keys(draft.scheduleKeys)) {
      if ((key.split('|')[2] ?? '') < oldest) delete draft.scheduleKeys[key];
    }
  });
}

/**
 * Starts what is due, without waiting for it. The key is on disk before the action. `hosts` are
 * the devices seen to be this machine.
 */
export async function runSchedules(hosts: ReadonlySet<string>, onWake: (id: string) => void): Promise<void> {
  for (const device of data.config.value.devices) {
    for (const kind of KINDS) {
      const now = new Date();
      const request = requestFor(device, kind);
      const due = request && dueNow(device, kind, now);
      if (!due) continue;
      const { scheduleKeys, resetAt } = data.journal.value;
      // A busy device is tried again on the next tick, until the five minutes are over.
      if (scheduleKeys[due.key] || (resetAt && due.at.toISOString() < resetAt) || isBusy(device.id)) {
        continue;
      }
      // The host has no schedule, whatever the settings file says (P18).
      if (hosts.has(device.id) || (await isThisHost(addressesOf(device)))) continue;
      await take([due.key]);
      power(device, request, 'schedule', () => onWake(device.id)).catch((error: unknown) =>
        console.error(`Scheduled turn-${kind} of ${device.name}: ${(error as Error).message}`),
      );
    }
  }
}

function readSchedule(body: unknown): Device['schedule'] {
  const refuse = (message: string) => new HttpError(400, 'bad_field', `Power schedule: ${message}`);
  const timing = (value: unknown) => {
    if (!isRecord(value) || typeof value.enabled !== 'boolean') throw refuse('Send both times.');
    const { enabled, time, days, systemId } = value;
    if (!isTime(time)) throw refuse('Enter a time.');
    if (!isWeekdays(days)) throw refuse('Send the days as numbers from 1 to 7.');
    return { enabled, time, days: [...days].sort(), systemId: isString(systemId) ? systemId : null };
  };
  const input = isRecord(body) ? body : {};
  const on = timing(input.on);
  const { enabled, time, days } = timing(input.off);
  return { on, off: { enabled, time, days } };
}

function scheduleProblem(device: Device, { on, off }: Device['schedule']): string | null {
  const system = device.systems.find((each) => each.id === on.systemId);
  if (on.systemId !== null && !system) return 'That system no longer exists.';
  if (on.enabled && device.power.on.method === 'none') return 'Choose how to turn it on in Edit first.';
  if (off.enabled && device.power.off.method === 'none') return 'Choose how to turn it off in Edit first.';
  if (on.enabled && system && system !== device.systems[0] && !bootTargets(device).includes(system)) {
    return 'Booting into that system needs its boot entry, and an SSH user on the first one.';
  }
  if (on.enabled && off.enabled && on.time === off.time && on.days.some((day) => off.days.includes(day))) {
    return 'Turn on and turn off cannot be at the same time on the same day.';
  }
  return null;
}

/** Replaces a device's schedule. A save never makes anything run at once. */
export async function saveSchedule(id: string, body: unknown) {
  const gone = () => new HttpError(404, 'not_found', 'This device no longer exists.');
  const device = data.config.value.devices.find((each) => each.id === id);
  if (!device) throw gone();
  if (await isThisHost(addressesOf(device))) {
    throw new HttpError(409, 'host', 'This is the host. It has no power schedule.');
  }
  const schedule = readSchedule(body);
  const problem = scheduleProblem(device, schedule);
  if (problem) throw new HttpError(400, 'bad_field', `Power schedule: ${problem}`);

  // A new time that passed a moment ago counts as done: taken before the schedule is stored.
  const changed = { ...device, schedule };
  await take(
    KINDS.filter((kind) => !isDeepStrictEqual(schedule[kind], device.schedule[kind])).flatMap(
      (kind) => dueNow(changed, kind, new Date())?.key ?? [],
    ),
  );
  await data.config.update((draft) => {
    const stored = draft.devices.find((each) => each.id === id);
    if (!stored) throw gone();
    stored.schedule = schedule;
  });
  return {};
}
