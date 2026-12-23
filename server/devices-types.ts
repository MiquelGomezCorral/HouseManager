// Shapes of everything the devices feature stores and reports.
import {
  isArrayOf,
  isId,
  isNullableString,
  isOneOf,
  isRecord,
  isRecordOf,
  isString,
  isTime,
  isWeekdays,
} from './validate.ts';

const KINDS = ['pc', 'server', 'nas', 'laptop', 'pi', 'other'] as const;
const SYSTEM_OS = ['linux', 'windows'] as const;
const ON_METHODS = ['none', 'wol', 'script'] as const;
const OFF_METHODS = ['none', 'ssh', 'script'] as const;
const ACTIONS = ['wake', 'off', 'boot'] as const;
const SOURCES = ['manual', 'schedule'] as const;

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

export type PowerRun = {
  deviceId: string;
  action: (typeof ACTIONS)[number];
  source: (typeof SOURCES)[number];
  at: string;
  status: string;
  steps: string[];
  error: string | null;
};

export type DeviceView = Device & {
  isHost: boolean;
  state: 'up' | 'checking' | 'down' | 'starting';
  runningSystemId: string | null;
  routes: { key: string; label: string; address: string; status: string; lastOkAt: string | null }[];
  lastCheckAt: string | null;
  nextCheckAt: string | null;
  canWake: boolean;
  canOff: boolean;
  busy: boolean;
  lastPower: PowerRun | null;
  scheduleNext: string | null;
};

export type DevicesState = { devices: DeviceView[] };
export type DeviceConfig = { devices: Device[] };
export type DeviceJournal = { scheduleKeys: Record<string, string>; powerRuns: PowerRun[] };
// The encoding of a route's history is chosen by the history code.
export type DeviceHistory = { routes: Record<string, unknown> };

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
  isRecord(value) &&
  typeof value.enabled === 'boolean' &&
  isTime(value.time) &&
  isWeekdays(value.days);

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

export const isDeviceConfig = (value: Record<string, unknown>): boolean =>
  isArrayOf(value.devices, isDevice);

export const isDeviceJournal = (value: Record<string, unknown>): boolean =>
  isRecordOf(value.scheduleKeys, isString) && isArrayOf(value.powerRuns, isPowerRun);

export const isDeviceHistory = (value: Record<string, unknown>): boolean => isRecord(value.routes);
