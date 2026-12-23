// The devices feature: its routes, jobs and part of GET /api/state.
import {
  addressesOf,
  type Device,
  type DeviceHistoryView,
  type DeviceInput,
  deviceProblems,
  type DevicesState,
  type DeviceView,
  FIELD,
  systemField,
  type SystemState,
  type SystemInput,
  systemName,
} from './devices-types.ts';
import { env } from './env.ts';
import { isThisHost } from './hostself.ts';
import { HttpError, type Route } from './http.ts';
import type { Job } from './jobs.ts';
import { readNetwork } from './network.ts';
import { ping } from './ping.ts';
import { isBusy, lastRun, listScripts, power, readRequest, recoverRuns } from './power.ts';
import { nextPowerTime, runSchedules, saveSchedule } from './schedule.ts';
import { data } from './store.ts';
import { isRecord, isString, newId } from './validate.ts';
import { createWatch, readSlots, writeSlot } from './watch.ts';

/** Ids of the devices that are the machine this server runs on, as last looked up. */
const hosts = new Set<string>();

const watch = createWatch({
  ping,
  record: (id, key, address, minute, answered) =>
    data.history.change((history) =>
      writeSlot(history.routes, `${id}/${key}`, address, minute, answered),
    ),
  onRound: (id) => void detectHost(id),
  roundMs: env.watchRoundS * 1000,
  retryMs: env.watchRetryS * 1000,
  downMs: env.watchDownS * 1000,
  startMs: env.startWindowS * 1000,
});

const find = (id: string) => data.config.value.devices.find((device) => device.id === id);

const gone = () => new HttpError(404, 'not_found', 'This device no longer exists.');

/** The addresses that are watched: one per system, then the LAN IP. */
function routesOf(device: Device) {
  const { systems, lanIp } = device;
  const named = systems.map((system) => ({
    key: system.id,
    label: systems.length === 1 ? 'Tailscale' : systemName(system, systems),
    address: system.address,
  }));
  return lanIp ? [...named, { key: 'lan', label: 'LAN', address: lanIp }] : named;
}

async function detectHost(id: string) {
  const device = find(id);
  if (!device) return;
  const addresses = addressesOf(device);
  const isHost = await isThisHost(addresses);
  const now = find(id);
  // Edited or removed during the lookup: the answer is about something else.
  if (!now || addressesOf(now).join() !== addresses.join()) return;
  if (isHost) hosts.add(id);
  else hosts.delete(id);
}

/**
 * The history of a route goes with its device, its system or its address (P13). Only an edit
 * or a removal says so: a damaged settings file lists no device and must not cost the history.
 */
function dropHistory(id: string, kept: ReturnType<typeof routesOf>) {
  const addresses = new Map(kept.map((route) => [`${id}/${route.key}`, route.address]));
  const stale = Object.entries(data.history.value.routes)
    .filter(([key, entry]) => key.startsWith(`${id}/`) && addresses.get(key) !== entry.address)
    .map(([key]) => key);
  if (stale.length > 0) {
    data.history.change((history) => stale.forEach((key) => delete history.routes[key]));
  }
}

/** Brings watching in line with the settings, and starts what is due. */
function apply() {
  const { devices } = data.config.value;
  watch.tick(devices.map((device) => ({ id: device.id, routes: routesOf(device) })));
}

const iso = (time: number | null | undefined) => (time ? new Date(time).toISOString() : null);

/** An up device with one system runs that one, even when only its LAN address answers. */
function systemState(device: Device, state: DeviceView['state'], id: string, running: string | null): SystemState {
  if (state === 'checking') return 'checking';
  if (state !== 'up') return 'off';
  return id === running || device.systems.length === 1 ? 'active' : 'inactive';
}

function view(device: Device): DeviceView {
  const seen = watch.status(device.id);
  const isHost = hosts.has(device.id);
  const state = seen?.state ?? 'checking';
  const lines = routesOf(device).map((route) => ({
    ...route,
    status: seen?.routes.get(route.key)?.status ?? 'checking',
    lastOkAt: iso(seen?.routes.get(route.key)?.lastOkAt),
  }));
  // The running system is the one whose Tailscale address answered.
  const running = device.systems.find(
    (system) => lines.find((line) => line.key === system.id)?.status === 'ok',
  );
  const runningSystemId = state === 'up' ? (running?.id ?? null) : null;
  return {
    ...device,
    isHost,
    state,
    runningSystemId,
    systemStates: Object.fromEntries(
      device.systems.map((system) => [system.id, systemState(device, state, system.id, runningSystemId)]),
    ),
    routes: lines,
    lastCheckAt: iso(seen?.lastCheckAt),
    nextCheckAt: iso(seen?.nextCheckAt),
    // The host can only be turned off, whatever the settings file says (P33).
    canWake: !isHost && device.power.on.method !== 'none',
    canOff: device.power.off.method !== 'none',
    busy: isBusy(device.id),
    lastPower: lastRun(device.id),
    scheduleNext: isHost ? null : nextPowerTime(device, new Date()),
  };
}

/**
 * The body of a save, trimmed. Missing and null read as empty. Another wrong type is refused
 * by name: read as empty, it would erase what is stored.
 */
function readInput(body: unknown): DeviceInput {
  const refuse = (field: string, kind: string) =>
    new HttpError(400, 'bad_field', `${field}: Send it as ${kind}.`);
  const record = (value: unknown) => (isRecord(value) ? value : {});
  const text = (value: unknown, field: string) => {
    if (value === undefined || value === null) return '';
    if (!isString(value)) throw refuse(field, 'text');
    return value.trim();
  };
  const optional = (value: unknown, field: string) => text(value, field) || null;
  const input = record(body);
  const hardware = input.hardware ?? {};
  if (!isRecord(hardware)) throw refuse('Hardware', 'an object');
  const power = record(input.power);
  const systems = Array.isArray(input.systems) ? input.systems : [];

  return {
    name: text(input.name, FIELD.name),
    kind: text(input.kind, FIELD.kind),
    lanIp: optional(input.lanIp, FIELD.lanIp),
    mac: optional(input.mac, FIELD.mac),
    systems: systems.map((value, index): SystemInput => {
      const system = record(value);
      const at = (field: string) => systemField(field, index, systems.length);
      const port = system.sshPort ?? null;
      return {
        id: optional(system.id, at('System id')) ?? undefined,
        label: text(system.label, at('Name of this system')),
        address: text(system.address, at(FIELD.address)),
        os: text(system.os, at(FIELD.os)),
        sshUser: optional(system.sshUser, at(FIELD.sshUser)),
        // Anything but a number is refused as a port, not dropped.
        sshPort: port === null || typeof port === 'number' ? port : Number.NaN,
        bootEntry: optional(system.bootEntry, at(FIELD.bootEntry)),
      };
    }),
    power: {
      on: {
        method: text(record(power.on).method, FIELD.on),
        script: optional(record(power.on).script, FIELD.onScript),
      },
      off: {
        method: text(record(power.off).method, FIELD.off),
        script: optional(record(power.off).script, FIELD.offScript),
      },
    },
    hardware: {
      cpu: text(hardware.cpu, 'CPU'),
      ram: text(hardware.ram, 'RAM'),
      gpu: text(hardware.gpu, 'GPU'),
      disks: text(hardware.disks, 'Disks'),
    },
    note: text(input.note, 'Notes'),
  };
}

const noSchedule = (): Device['schedule'] => ({
  on: { enabled: false, time: '08:00', days: [], systemId: null },
  off: { enabled: false, time: '23:00', days: [] },
});

/** A checked input as a device. Ids and the schedule stay as they were. */
function build(input: DeviceInput, previous: Device | undefined): Device {
  const kept = new Set(previous?.systems.map((system) => system.id));
  const systems = input.systems.map((system) => ({
    // delete() is false for an id that is new here or was already taken.
    id: system.id !== undefined && kept.delete(system.id) ? system.id : newId('s'),
    label: system.label,
    address: system.address,
    os: system.os as Device['systems'][number]['os'],
    sshUser: system.sshUser,
    sshPort: system.sshPort,
    bootEntry: system.bootEntry,
  }));
  const schedule = previous?.schedule ?? noSchedule();
  const scheduled = systems.some((system) => system.id === schedule.on.systemId);

  return {
    id: previous?.id ?? newId('d'),
    name: input.name,
    kind: input.kind as Device['kind'],
    lanIp: input.lanIp,
    mac: input.mac,
    systems,
    power: input.power as Device['power'],
    hardware: input.hardware,
    note: input.note,
    // A schedule for a system that was removed falls back to none.
    schedule: { ...schedule, on: { ...schedule.on, systemId: scheduled ? schedule.on.systemId : null } },
  };
}

/** Adds a device, or replaces the one with this id. */
async function save(id: string | undefined, body: unknown) {
  const input = readInput(body);
  const stored = id === undefined ? undefined : find(id);
  const addresses = addressesOf(input);
  // The host skips the turn-on checks, but not with a save that moves its entry to another machine.
  // Looked up before the write only when the addresses changed, so a slow name service does not
  // hold every other save.
  const isHost =
    stored !== undefined &&
    hosts.has(stored.id) &&
    (addressesOf(stored).join() === addresses.join() || (await isThisHost(addresses)));
  const [problem] = deviceProblems(input, isHost, await listScripts());
  if (problem) throw new HttpError(400, 'bad_field', `${problem.field}: ${problem.message}`);

  let saved = '';
  let kept: ReturnType<typeof routesOf> = [];
  await data.config.update((draft) => {
    const index =
      id === undefined ? draft.devices.length : draft.devices.findIndex((d) => d.id === id);
    if (index < 0) throw gone();
    const device = build(input, draft.devices[index]);
    draft.devices[index] = device;
    saved = device.id;
    kept = routesOf(device);
  });
  // False for a known host means the lookup above said no: a moved entry stops being it at once.
  if (!isHost) hosts.delete(saved);
  dropHistory(saved, kept);
  apply();
  // So that the first state after a save knows the host. A slow lookup does not hold the save.
  await Promise.race([detectHost(saved), new Promise((resolve) => setTimeout(resolve, 2000))]);
  return { id: saved };
}

async function remove(id: string) {
  await data.config.update((draft) => {
    const index = draft.devices.findIndex((device) => device.id === id);
    if (index < 0) throw gone();
    draft.devices.splice(index, 1);
  });
  hosts.delete(id);
  dropHistory(id, []);
  apply();
  return {};
}

function history(id: string): DeviceHistoryView {
  const device = find(id);
  if (!device) throw gone();
  const minute = Math.floor(Date.now() / 60_000);
  return {
    end: new Date(minute * 60_000).toISOString(),
    routes: routesOf(device).map((route) => ({
      ...route,
      slots: readSlots(data.history.value.routes[`${id}/${route.key}`], route.address, minute),
    })),
  };
}

/** A button press. Refused before anything runs, or recorded stage by stage in the journal. */
function press(id: string, body: unknown) {
  const device = find(id);
  if (!device) throw gone();
  return power(device, readRequest(body), 'manual', () => watch.expectStart(id), hosts.has(id));
}

export const routes: Route[] = [
  { method: 'POST', path: '/api/devices', handle: ({ body }) => save(undefined, body) },
  { method: 'PUT', path: '/api/devices/:id', handle: ({ params, body }) => save(params.id, body) },
  { method: 'DELETE', path: '/api/devices/:id', handle: ({ params }) => remove(params.id) },
  { method: 'GET', path: '/api/devices/:id/history', handle: ({ params }) => history(params.id) },
  { method: 'POST', path: '/api/devices/:id/power', handle: ({ params, body }) => press(params.id, body) },
  {
    method: 'PUT',
    path: '/api/devices/:id/schedule',
    handle: ({ params, body }) => saveSchedule(params.id, body),
  },
  { method: 'GET', path: '/api/power-scripts', handle: async () => ({ scripts: await listScripts() }) },
  { method: 'GET', path: '/api/network', handle: () => readNetwork() },
];
export const jobs: Job[] = [
  { name: 'watch', run: apply },
  // Before the first request can start an action: one left "running" is from before a restart.
  { name: 'power-recovery', run: recoverRuns },
  { name: 'power-schedule', run: () => runSchedules(hosts, (id) => watch.expectStart(id)) },
];

export const state = (): DevicesState => ({ devices: data.config.value.devices.map(view) });
