// How the devices tab puts stored values and times into words.
import { type Device, type DeviceView, systemName } from '../../../server/devices-types.ts';

export const KINDS: Record<Device['kind'], { label: string; noun: string }> = {
  pc: { label: 'PC', noun: 'PC' },
  server: { label: 'Server', noun: 'server' },
  nas: { label: 'NAS', noun: 'NAS' },
  laptop: { label: 'Laptop', noun: 'laptop' },
  pi: { label: 'Raspberry Pi', noun: 'Raspberry Pi' },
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
  const windows = count === 1 && device.systems[0].os === 'windows';
  const prefix = count === 2 ? 'Dual-boot ' : count > 2 ? 'Multi-boot ' : windows ? 'Windows ' : '';
  const kind = prefix + noun;

  const answered = Math.max(0, ...device.routes.map((route) => Date.parse(route.lastOkAt ?? '') || 0));
  const running = device.systems.find((system) => system.id === device.runningSystemId);
  const state = {
    up: count > 1 && running ? systemName(running, device.systems) : '',
    down: answered ? `down ${duration(now - answered)}` : 'down',
    starting: 'starting',
    checking: 'checking',
  }[device.state];
  const sentence = kind[0].toUpperCase() + kind.slice(1);
  return state ? `${sentence} · ${state}` : sentence;
}

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

function days(chosen: number[]): string {
  const sorted = [...chosen].sort();
  if (sorted.length === 7) return 'every day';
  if (sorted.join() === '1,2,3,4,5') return 'Mon to Fri';
  return sorted.map((day) => DAYS[day - 1]).join(', ');
}

/** The stored schedule in one line. */
export function scheduleLine({ schedule, systems }: DeviceView): string {
  const { on, off } = schedule;
  const system = systems.length > 1 ? systems.find((each) => each.id === on.systemId) : undefined;
  const parts = [
    on.enabled &&
      on.days.length > 0 &&
      `Turn on at ${on.time}, ${days(on.days)}${system ? `, into ${systemName(system, systems)}` : ''}.`,
    off.enabled && off.days.length > 0 && `Turn off at ${off.time}, ${days(off.days)}.`,
  ].filter(Boolean);
  return parts.join(' ') || 'No times are set.';
}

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
  for (let minute = 0; minute < (routes[0]?.length ?? 0); minute++) {
    if (routes.some((slots) => slots[minute] === '1')) {
      answered++;
      out = false;
    } else if (routes.some((slots) => slots[minute] === '0')) {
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
  return routes[0].length - checked > UNSAID ? `${duration(checked * 60_000)} checked: ${found}` : found;
}
