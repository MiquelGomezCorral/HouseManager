// Watching each device (P11, P12) and the history of each of its routes (P13).
import {
  type DeviceHistory,
  type DeviceView,
  type RouteHistory,
  type RouteStatus,
  SLOTS,
} from './devices-types.ts';

/** A round tries an address this many times before it counts as failed. */
const ATTEMPTS = 3;
/** Rounds in a row with no answer before a device is down. */
const DOWN_AFTER = 3;
/** How often a device that was just woken is checked. */
const STARTING_EVERY_MS = 10_000;

export type Target = { id: string; routes: { key: string; address: string }[] };

type Route = {
  address: string;
  status: RouteStatus;
  lastOkAt: number | null;
  /** An attempt of the round under way, or of the last one, got no answer. */
  missed: boolean;
};

type Watched = {
  routes: Map<string, Route>;
  running: boolean;
  dueAt: number;
  lastCheckAt: number | null;
  /** The newest minute for which the routes have a mark. */
  markedMinute: number;
  /** Rounds in a row with no answer. */
  misses: number;
  /** An answer came, and no whole round of first attempts has failed since. */
  up: boolean;
  /** While this is in the future and nothing has answered, the device is starting. */
  startingUntil: number;
};

const minuteOf = (time: number) => Math.floor(time / 60_000);
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export function createWatch(options: {
  /** `wanted` turns false when the result would be dropped anyway. */
  ping: (address: string, wanted: () => boolean) => Promise<boolean>;
  /** One route's result for one minute. */
  record: (id: string, key: string, address: string, minute: number, answered: boolean) => void;
  onRound?: (id: string) => void;
  roundMs: number;
  retryMs: number;
  downMs: number;
  startMs: number;
}) {
  const devices = new Map<string, Watched>();

  /** A new state for new or changed addresses. What is known of an unchanged one stays. */
  const fresh = (target: Target, previous?: Watched): Watched => ({
    routes: new Map(
      target.routes.map(({ key, address }) => {
        const old = previous?.routes.get(key);
        const known = old?.address === address ? old : undefined;
        const status: RouteStatus = known?.status === 'retrying' ? 'failed' : (known?.status ?? 'checking');
        return [key, { address, status, lastOkAt: known?.lastOkAt ?? null, missed: false }];
      }),
    ),
    running: false,
    dueAt: 0,
    lastCheckAt: previous?.lastCheckAt ?? null,
    markedMinute: previous?.markedMinute ?? 0,
    misses: 0,
    up: false,
    startingUntil: previous?.startingUntil ?? 0,
  });

  const isSame = (device: Watched, target: Target) =>
    device.routes.size === target.routes.length &&
    target.routes.every(({ key, address }) => device.routes.get(key)?.address === address);

  async function round(id: string, device: Watched) {
    const startedAt = Date.now();
    // A round belongs to the minute it started in.
    const minute = minuteOf(startedAt);
    // Removed or re-addressed: this round's results are about something that is gone.
    const gone = () => devices.get(id) !== device;
    let answered = false;
    // While starting, the next round is the retry: rounds must stay 10 s apart.
    const starting = startedAt < device.startingUntil;
    const attempts = starting ? 1 : ATTEMPTS;
    device.running = true;
    device.markedMinute = minute;
    for (const route of device.routes.values()) route.missed = false;
    options.onRound?.(id);

    await Promise.all(
      [...device.routes].map(async ([key, route]) => {
        let ok = false;
        for (let attempt = 1; attempt <= attempts && !ok; attempt++) {
          if (attempt > 1) await sleep(options.retryMs);
          if (gone()) return;
          ok = await options.ping(route.address, () => !gone());
          if (gone()) return;
          if (ok) {
            route.status = 'ok';
            route.lastOkAt = Date.now();
            answered = device.up = true;
            device.misses = 0;
            device.startingUntil = 0;
          } else {
            route.status = attempt < attempts || starting ? 'retrying' : 'failed';
            route.missed = true;
            if (!answered && [...device.routes.values()].every((other) => other.missed)) {
              device.up = false;
            }
          }
        }
        options.record(id, key, route.address, minute, ok);
      }),
    );
    if (gone()) return;

    device.lastCheckAt = Date.now();
    // Failures inside the starting window do not count towards down.
    if (!answered && !starting && device.lastCheckAt >= device.startingUntil) device.misses++;
    if (device.lastCheckAt < device.startingUntil) {
      device.dueAt = startedAt + STARTING_EVERY_MS;
    } else {
      // Counted from the start of the round's slot, not from now, so that the cadence does
      // not drift and no minute is left without a round. After a pause, one round runs.
      const slot = Math.floor(startedAt / options.roundMs) * options.roundMs;
      device.dueAt = slot + (device.misses >= DOWN_AFTER ? options.downMs : options.roundMs);
    }
  }

  const stateOf = (device: Watched): DeviceView['state'] => {
    if (Date.now() < device.startingUntil) return 'starting';
    if (device.misses >= DOWN_AFTER) return 'down';
    return device.up ? 'up' : 'checking';
  };

  return {
    /** Starts every round that is due, without waiting for any of them. */
    tick(targets: Target[]): void {
      const wanted = new Set(targets.map((target) => target.id));
      for (const id of devices.keys()) if (!wanted.has(id)) devices.delete(id);
      const now = Date.now();
      for (const target of targets) {
        let device = devices.get(target.id);
        if (!device || !isSame(device, target)) {
          device = fresh(target, device);
          devices.set(target.id, device);
        }
        const down = device.misses >= DOWN_AFTER;
        // A due time more than one wait ahead means the clock was set back.
        const wait = Math.max(down ? options.downMs : options.roundMs, STARTING_EVERY_MS);
        // One round of a device at a time.
        if (!device.running && (now >= device.dueAt || device.dueAt - now > wait)) {
          const started = device;
          round(target.id, started)
            .catch((error: unknown) => console.error(`Watching ${target.id} failed:`, error))
            .finally(() => (started.running = false));
        }
        // A down device is checked rarely: the minutes in between count as failed.
        if (device.misses >= DOWN_AFTER && device.markedMinute < minuteOf(now)) {
          device.markedMinute = minuteOf(now);
          for (const [key, route] of device.routes) {
            options.record(target.id, key, route.address, device.markedMinute, false);
          }
        }
      }
    },

    /** For a device that was just woken (P12): check often until it answers or the window ends. */
    expectStart(id: string): void {
      const device = devices.get(id);
      if (!device) return;
      device.startingUntil = Date.now() + options.startMs;
      device.dueAt = 0;
      device.misses = 0;
      device.up = false;
    },

    status(id: string) {
      const device = devices.get(id);
      if (!device) return undefined;
      return {
        state: stateOf(device),
        lastCheckAt: device.lastCheckAt,
        nextCheckAt: device.running ? null : device.dueAt || null,
        routes: device.routes as ReadonlyMap<string, Readonly<Route>>,
      };
    },
  };
}

/** Puts one result into the history of a route. */
export function writeSlot(
  routes: DeviceHistory['routes'],
  key: string,
  address: string,
  minute: number,
  answered: boolean,
): void {
  const mark = answered ? '1' : '0';
  const entry = routes[key];
  // How far back of the newest mark this minute is; negative when it is newer.
  const back = entry ? entry.end - minute : 0;
  if (!entry || entry.address !== address || Math.abs(back) >= SLOTS) {
    routes[key] = { address, end: minute, slots: mark };
  } else if (back >= 0) {
    // A round that ended after a newer minute was marked, or a clock that was set back.
    const slots = entry.slots.padStart(back + 1, '-');
    const at = slots.length - 1 - back;
    entry.slots = slots.slice(0, at) + mark + slots.slice(at + 1);
  } else {
    // Minutes in between were not checked: the app was not running.
    entry.slots = (entry.slots + '-'.repeat(-back - 1) + mark).slice(-SLOTS);
    entry.end = minute;
  }
}

/** The SLOTS marks that end at `minute`, for the address the route has now. */
export function readSlots(entry: RouteHistory | undefined, address: string, minute: number): string {
  if (!entry || entry.address !== address) return '-'.repeat(SLOTS);
  const since = minute - entry.end;
  const slots =
    since >= 0
      ? entry.slots + '-'.repeat(Math.min(since, SLOTS))
      : // The clock was set back: marks after `minute` are not shown.
        entry.slots.slice(0, Math.max(0, entry.slots.length + since));
  return slots.slice(-SLOTS).padStart(SLOTS, '-');
}
