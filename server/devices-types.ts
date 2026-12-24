// Shapes of everything the devices feature stores and reports.
import {
  isArrayOf,
  isBootEntry,
  isHostName,
  isId,
  isIpv4,
  isMac,
  isNullableString,
  isOneOf,
  isPort,
  isRecord,
  isRecordOf,
  isScriptName,
  isSshUser,
  isString,
  isTime,
  isWeekdays,
} from './validate.ts';

const KINDS = ['pc', 'server', 'nas', 'laptop', 'pi', 'phone', 'other'] as const;
export const SYSTEM_OS = ['linux', 'windows', 'macos', 'ios', 'android'] as const;
const ON_METHODS = ['none', 'wol', 'script'] as const;
const OFF_METHODS = ['none', 'ssh', 'script'] as const;
const ACTIONS = ['wake', 'off', 'boot'] as const;
const SOURCES = ['manual', 'schedule'] as const;

export const OS: Record<(typeof SYSTEM_OS)[number], string> = {
  linux: 'Linux',
  windows: 'Windows',
  macos: 'macOS',
  ios: 'iOS',
  android: 'Android',
};

/** iOS and Android: a phone's systems, which cannot be turned off over SSH. */
export const isPhoneOs = (os: string) => os === 'ios' || os === 'android';

/** A system goes by its label, or its OS word. Unnamed ones that share the word show their address. */
export function systemName(system: System, systems: System[]): string {
  if (system.label) return system.label;
  const shared = systems.filter((each) => !each.label && each.os === system.os).length > 1;
  return shared ? system.address : OS[system.os];
}

export type System = {
  id: string;
  label: string;
  address: string;
  os: (typeof SYSTEM_OS)[number];
  sshUser: string | null;
  sshPort: number | null;
  bootEntry: string | null;
};

export type Device = {
  id: string;
  name: string;
  kind: (typeof KINDS)[number];
  lanIp: string | null;
  mac: string | null;
  systems: System[];
  power: {
    on: { method: (typeof ON_METHODS)[number]; script: string | null };
    off: { method: (typeof OFF_METHODS)[number]; script: string | null };
  };
  hardware: { cpu: string; ram: string; gpu: string; disks: string };
  note: string;
  schedule: {
    on: { enabled: boolean; time: string; days: number[]; systemId: string | null };
    off: { enabled: boolean; time: string; days: number[] };
  };
};

/** The addresses of a stored or a sent device that can be looked up: systems, then the LAN IP. */
export const addressesOf = ({ systems, lanIp }: { systems: { address: string }[]; lanIp: string | null }) =>
  [...systems.map((system) => system.address), lanIp].filter(isHostName);

/**
 * The other systems a device can be turned on into: they need a boot entry, and the default
 * system, which starts first, must be a Linux (it runs grub-reboot) with an SSH user (P33).
 */
export function bootTargets({ systems }: { systems: System[] }): System[] {
  const [first, ...others] = systems;
  return first?.os === 'linux' && first.sshUser ? others.filter((system) => system.bootEntry !== null) : [];
}

export type PowerRun = {
  deviceId: string;
  action: (typeof ACTIONS)[number];
  source: (typeof SOURCES)[number];
  at: string;
  status: string;
  steps: string[];
  error: string | null;
};

/** How the last ping of one address went; "checking" until the first one has ended. */
export type RouteStatus = 'checking' | 'ok' | 'retrying' | 'failed';

/** A device runs one system at a time: the one that answers. All are off when none does. */
export type SystemState = 'active' | 'inactive' | 'off' | 'checking';

export type DeviceView = Device & {
  isHost: boolean;
  state: 'up' | 'checking' | 'down' | 'starting';
  runningSystemId: string | null;
  /** By system id. */
  systemStates: Record<string, SystemState>;
  /** Each system's Tailscale address, keyed by the system's id, then the LAN IP, keyed "lan". */
  routes: { key: string; label: string; address: string; status: RouteStatus; lastOkAt: string | null }[];
  lastCheckAt: string | null;
  nextCheckAt: string | null;
  canWake: boolean;
  canOff: boolean;
  busy: boolean;
  lastPower: PowerRun | null;
  /** The next power time, in the server's time zone. */
  scheduleNext: { kind: 'on' | 'off'; date: string; time: string; inDays: number } | null;
};

export type DevicesState = { devices: DeviceView[] };
export type DeviceConfig = { devices: Device[] };
export type DeviceJournal = { scheduleKeys: Record<string, string>; powerRuns: PowerRun[] };
/** One-minute slots in the history of a route: 24 hours (P13). */
export const SLOTS = 1440;
/**
 * The history of one address: a mark per minute, "1" answered, "0" failed, "-" not checked.
 * The last mark is the minute `end`, counted from 1970.
 */
export type RouteHistory = { address: string; end: number; slots: string };
export type DeviceHistory = { routes: Record<string, RouteHistory> };

/** GET /api/devices/:id/history: SLOTS marks per route, the last one for the minute `end`. */
export type DeviceHistoryView = {
  end: string;
  routes: { key: string; label: string; address: string; slots: string }[];
};

/** GET /api/network: what "Pick from the network" offers. tailscale is null when it cannot be read. */
export type NetworkView = {
  tailscale: { name: string; address: string; ip: string; os: string; online: boolean }[] | null;
  lan: { ip: string; mac: string }[];
};

/** What a save sends: a device without its own id and schedule, and nothing checked yet. */
export type SystemInput = Omit<System, 'id' | 'os'> & { id?: string; os: string };
export type DeviceInput = Pick<Device, 'name' | 'lanIp' | 'mac' | 'hardware' | 'note'> & {
  kind: string;
  systems: SystemInput[];
  power: {
    on: { method: string; script: string | null };
    off: { method: string; script: string | null };
  };
};

/** What each field is called in a refusal ("LAN IP: …"), so the form can show it there. */
export const FIELD = {
  name: 'Name',
  kind: 'Kind',
  address: 'Tailscale name or IP',
  lanIp: 'LAN IP',
  mac: 'MAC address',
  os: 'Operating system',
  sshUser: 'SSH user',
  sshPort: 'SSH port',
  bootEntry: 'Boot entry',
  on: 'Turn on with',
  off: 'Turn off with',
  onScript: 'Turn-on script',
  offScript: 'Turn-off script',
} as const;

/** A field of one system, numbered only when the device has several. */
export const systemField = (field: string, index: number, count: number): string =>
  count > 1 ? `${field} of system ${index + 1}` : field;

/**
 * Everything wrong with a device about to be saved. The form and the server both ask this.
 * The host's turn-on method is kept but never used, and hidden, so it is not checked (P33).
 * A chosen script must be one of `scripts`, the folder's list, where that list is known.
 */
export function deviceProblems(
  input: DeviceInput,
  isHost = false,
  scripts?: string[],
): { field: string; message: string }[] {
  const problems: { field: string; message: string }[] = [];
  const need = (ok: boolean, field: string, message: string) => {
    if (!ok) problems.push({ field, message });
  };
  const count = input.systems.length;
  const { on, off } = input.power;

  need(input.name !== '', FIELD.name, 'Give it a name.');
  need(isOneOf(input.kind, KINDS), FIELD.kind, 'Choose a kind.');
  need(count > 0, FIELD.address, 'Enter its Tailscale name or IP.');
  input.systems.forEach((system, index) => {
    const at = (field: string) => systemField(field, index, count);
    need(
      isHostName(system.address),
      at(FIELD.address),
      system.address === '' ? 'Enter its Tailscale name or IP.' : 'Use letters, digits, dots and hyphens only.',
    );
    need(isOneOf(system.os, SYSTEM_OS), at(FIELD.os), 'Choose Linux, Windows, macOS, iOS or Android.');
    need(
      system.sshUser === null || isSshUser(system.sshUser),
      at(FIELD.sshUser),
      'Start with a letter or "_", then letters, digits, "_", "." or "-".',
    );
    need(system.sshPort === null || isPort(system.sshPort), at(FIELD.sshPort), 'Use a number from 1 to 65535.');
    need(
      system.bootEntry === null || isBootEntry(system.bootEntry),
      at(FIELD.bootEntry),
      'Use up to 80 letters, digits, ".", "_", ":" or "-".',
    );
  });
  need(input.lanIp === null || isIpv4(input.lanIp), FIELD.lanIp, 'Use an IPv4 address, such as 192.0.2.10.');
  need(input.mac === null || isMac(input.mac), FIELD.mac, 'Use six pairs with colons, such as 02:00:00:00:00:01.');
  need(isOneOf(on.method, ON_METHODS), FIELD.on, 'Choose how to turn it on.');
  need(isOneOf(off.method, OFF_METHODS), FIELD.off, 'Choose how to turn it off.');
  const listed = (name: string | null) => isScriptName(name) && (scripts?.includes(name) ?? true);
  const pick = 'Choose a script from the power-scripts folder.';
  need(isHost || on.method !== 'script' || listed(on.script), FIELD.onScript, pick);
  need(off.method !== 'script' || listed(off.script), FIELD.offScript, pick);
  need(isHost || on.method !== 'wol' || input.mac !== null, FIELD.mac, 'Needed for the Wake-on-LAN packet.');
  const phone = input.systems.some((system) => isPhoneOs(system.os));
  need(off.method !== 'ssh' || !phone, FIELD.off, 'A phone cannot be turned off over SSH.');
  need(
    off.method !== 'ssh' || phone || input.systems.some((system) => system.sshUser !== null),
    systemField(FIELD.sshUser, 0, count),
    'Needed to turn it off over SSH.',
  );
  return problems;
}

export const emptyDeviceConfig = (): DeviceConfig => ({ devices: [] });
export const emptyDeviceJournal = (): DeviceJournal => ({ scheduleKeys: {}, powerRuns: [] });
export const emptyDeviceHistory = (): DeviceHistory => ({ routes: {} });

const isSystem = (value: unknown): value is System =>
  isRecord(value) &&
  isId(value.id, 's') &&
  isString(value.label) &&
  isString(value.address) &&
  isOneOf(value.os, SYSTEM_OS) &&
  isNullableString(value.sshUser) &&
  (value.sshPort === null || Number.isInteger(value.sshPort)) &&
  isNullableString(value.bootEntry);

const isMethod = (value: unknown, methods: readonly string[]): boolean =>
  isRecord(value) && isOneOf(value.method, methods) && isNullableString(value.script);

const isTiming = (value: unknown): value is Record<string, unknown> =>
  isRecord(value) && typeof value.enabled === 'boolean' && isTime(value.time) && isWeekdays(value.days);

const isDevice = (value: unknown): value is Device => {
  if (!isRecord(value)) return false;
  const { power, hardware, schedule } = value;
  return (
    isId(value.id, 'd') &&
    isString(value.name) &&
    isOneOf(value.kind, KINDS) &&
    isNullableString(value.lanIp) &&
    isNullableString(value.mac) &&
    isArrayOf(value.systems, isSystem) &&
    isRecord(power) &&
    isMethod(power.on, ON_METHODS) &&
    isMethod(power.off, OFF_METHODS) &&
    isRecord(hardware) &&
    ['cpu', 'ram', 'gpu', 'disks'].every((key) => isString(hardware[key])) &&
    isString(value.note) &&
    isRecord(schedule) &&
    isTiming(schedule.on) &&
    isNullableString(schedule.on.systemId) &&
    isTiming(schedule.off)
  );
};

const isPowerRun = (value: unknown): value is PowerRun =>
  isRecord(value) &&
  isString(value.deviceId) &&
  isOneOf(value.action, ACTIONS) &&
  isOneOf(value.source, SOURCES) &&
  isString(value.at) &&
  isString(value.status) &&
  isArrayOf(value.steps, isString) &&
  isNullableString(value.error);

export const isDeviceConfig = (value: Record<string, unknown>): boolean => isArrayOf(value.devices, isDevice);

export const isDeviceJournal = (value: Record<string, unknown>): boolean =>
  isRecordOf(value.scheduleKeys, isString) && isArrayOf(value.powerRuns, isPowerRun);

const isRouteHistory = (value: unknown): value is RouteHistory =>
  isRecord(value) &&
  isString(value.address) &&
  Number.isSafeInteger(value.end) &&
  isString(value.slots) &&
  value.slots.length <= SLOTS &&
  /^[01-]*$/.test(value.slots);

export const isDeviceHistory = (value: Record<string, unknown>): boolean =>
  isRecordOf(value.routes, isRouteHistory);
