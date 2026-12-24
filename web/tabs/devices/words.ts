// How the devices tab puts stored values and times into words.
import {
  type Device,
  type DeviceView,
  OS,
  type PowerRun,
  type RouteStatus,
  systemName,
} from '@/server/devices-types.ts';
import type { Status } from '@/web/components/Status.tsx';
import { DAYS } from '@/web/components/WeekdayPicker.tsx';
import { weekdayWords } from '@/web/functions/weekdayWords.ts';

export const KINDS: Record<Device['kind'], { label: string; noun: string }> = {
  pc: { label: 'PC', noun: 'PC' },
  server: { label: 'Server', noun: 'server' },
  nas: { label: 'NAS', noun: 'NAS' },
  laptop: { label: 'Laptop', noun: 'laptop' },
  pi: { label: 'Raspberry Pi', noun: 'Raspberry Pi' },
  phone: { label: 'Phone', noun: 'phone' },
  other: { label: 'Other', noun: 'device' },
};

export const STATES: Record<DeviceView['state'], string> = {
  up: 'Up',
  down: 'Down',
  starting: 'Starting',
  checking: 'Checking',
};

/** A length of time in its largest whole unit. The space does not break, here and below. */
export function duration(ms: number): string {
  const seconds = Math.max(0, Math.round(ms / 1000));
  if (seconds < 60) return `${seconds}\u00a0s`;
  if (seconds < 3600) return `${Math.floor(seconds / 60)}\u00a0min`;
  if (seconds < 86_400) return `${Math.floor(seconds / 3600)}\u00a0h`;
  const days = Math.floor(seconds / 86_400);
  return days === 1 ? '1\u00a0day' : `${days}\u00a0days`;
}

/** The one line under a device's name, such as "Dual-boot PC · Ubuntu" or "NAS · down 3 days". */
export function describe(device: DeviceView, now: number): string {
  const { noun } = KINDS[device.kind];
  const count = device.systems.length;
  const only = count === 1 ? device.systems[0].os : 'linux';
  let prefix = only === 'linux' ? '' : `${OS[only]} `;
  if (count === 2) prefix = 'Dual-boot ';
  else if (count > 2) prefix = 'Multi-boot ';
  // A prefix brings its own capitals, as "iOS" and "macOS" do.
  let title = prefix ? prefix + noun : noun[0].toUpperCase() + noun.slice(1);
  // A phone names its one system after its kind: "Phone · Android".
  if (device.kind === 'phone' && count === 1) title = `${KINDS.phone.label} · ${OS[device.systems[0].os]}`;

  const answered = Math.max(0, ...device.routes.map((route) => Date.parse(route.lastOkAt ?? '') || 0));
  const running = device.systems.find((system) => system.id === device.runningSystemId);
  const state = {
    up: count > 1 && running ? systemName(running, device.systems) : '',
    down: answered ? `down ${duration(now - answered)}` : 'down',
    starting: 'starting',
    checking: 'checking',
  }[device.state];
  return state ? `${title} · ${state}` : title;
}

export const DOTS: Record<RouteStatus, Status> = {
  ok: 'up',
  failed: 'down',
  retrying: 'checking',
  checking: 'checking',
};
export const ANSWERS: Record<RouteStatus, string> = {
  ok: 'answering',
  failed: 'no answer',
  retrying: 'retrying',
  checking: 'checking',
};

type Connection = DeviceView['routes'][number];

/** Which status of several Tailscale addresses speaks for the device: only one system runs. */
const SPEAKS: RouteStatus[] = ['ok', 'retrying', 'checking', 'failed'];

/** The connections of the device as a whole: Tailscale, and the LAN when it has an IP. */
export function connections(device: DeviceView): Connection[] {
  const [best] = device.routes
    .filter((route) => route.key !== 'lan')
    .toSorted((a, b) => SPEAKS.indexOf(a.status) - SPEAKS.indexOf(b.status));
  const lan = device.routes.find((route) => route.key === 'lan');
  return [...(best ? [{ ...best, key: 'tailscale', label: 'Tailscale' }] : []), ...(lan ? [lan] : [])];
}

/**
 * The days of several addresses as one: a minute is answered when any of them answered, failed
 * when none did and one failed. So a system that was not running never draws a failure.
 */
export function mergeSlots(routes: string[]): string {
  return Array.from(routes[0] ?? '', (_, minute) =>
    routes.some((slots) => slots[minute] === '1')
      ? '1'
      : routes.some((slots) => slots[minute] === '0')
        ? '0'
        : '-',
  ).join('');
}

/** The power schedule in one line, such as "Turn on at 08:00, Mon to Fri. Turn off at 23:30, every day." */
export function scheduleLine(device: DeviceView): string {
  const { on, off } = device.schedule;
  const target = on.systemId && device.systems.slice(1).find((system) => system.id === on.systemId);
  const line = (kind: 'on' | 'off', timing: { enabled: boolean; time: string; days: number[] }, into: string) => {
    if (!timing.enabled || timing.days.length === 0) return undefined;
    const days = weekdayWords(timing.days);
    return `Turn ${kind} at ${timing.time}${into}, ${days === 'Every day' ? 'every day' : days}.`;
  };
  return (
    [
      device.canWake && line('on', on, target ? ` into ${systemName(target, device.systems)}` : ''),
      device.canOff && line('off', off, ''),
    ]
      .filter(Boolean)
      .join(' ') || 'No schedule.'
  );
}

export function nextLine(next: DeviceView['scheduleNext']): string {
  if (!next) return 'Next: nothing scheduled';
  const weekday = DAYS[(new Date(`${next.date}T00:00:00Z`).getUTCDay() || 7) - 1];
  let day = weekday;
  if (next.inDays === 0) day = 'today';
  else if (next.inDays === 1) day = 'tomorrow';
  return `Next: turn ${next.kind} ${day} at ${next.time}`;
}

/** What a recorded power action did. */
export const ACTIONS: Record<PowerRun['action'], string> = {
  wake: 'Turn on',
  off: 'Turn off',
  boot: 'Turn on into another system',
};

/** An outage's length in full, without an empty part: "48 min", "24 h", "11 h 48 min". */
const minutes = (count: number) =>
  [count >= 60 && `${Math.floor(count / 60)}\u00a0h`, count % 60 > 0 && `${count % 60}\u00a0min`]
    .filter(Boolean)
    .join(' ');

/** Minutes of the day that may go unchecked without a word: the running one, a restart. */
const UNSAID = 30;

/**
 * The 24 hours of a device in words. A minute counts as answered when any route answered,
 * and as failed when none did and one failed. A gap with no check does not end an outage.
 */
export function summary(routes: string[]): string {
  let answered = 0;
  let failed = 0;
  let outages = 0;
  let out = false;
  const day = mergeSlots(routes);
  for (const mark of day) {
    if (mark === '1') {
      answered++;
      out = false;
    } else if (mark === '0') {
      failed++;
      if (!out) outages++;
      out = true;
    }
  }
  const checked = answered + failed;
  if (checked === 0) return 'Not checked yet';
  // Rounded down, so 100% is only said when nothing failed.
  const share = `${Math.floor((answered / checked) * 1000) / 10}% answered`;
  const found =
    outages === 0
      ? `${share}, no outage`
      : `${share}, ${outages} ${outages === 1 ? 'outage' : 'outages'}, ${minutes(failed)}`;
  // The share and the outages are of what was checked, which may be far from the whole day.
  return day.length - checked > UNSAID ? `${duration(checked * 60_000)} checked: ${found}` : found;
}
