// Power actions (P14 to P18, P33, P34): the commands, the three guarded sends and one run per device.
import { spawn } from 'node:child_process';
import { createSocket } from 'node:dgram';
import { readdir } from 'node:fs/promises';
import { connect } from 'node:net';
import path from 'node:path';
import {
  addressesOf,
  bootTargets,
  type Device,
  deviceProblems,
  type PowerRun,
  type System,
  systemName,
} from './devices-types.ts';
import { env } from './env.ts';
import { isThisHost } from './hostself.ts';
import { HttpError } from './http.ts';
import { ping } from './ping.ts';
import { data } from './store.ts';
import {
  isBootEntry,
  isHostName,
  isMac,
  isOneOf,
  isPort,
  isRecord,
  isScriptName,
  isSshUser,
  isString,
} from './validate.ts';

/** How many runs the journal keeps. */
const KEPT = 50;
/** How often a woken device's default system is asked whether it is there. */
const BOOT_POLL_MS = 5000;

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
const invalid = (what: string) => new HttpError(400, 'bad_field', `${what} is not valid.`);

// The commands. Every value is checked again here, just before it is used (P15).

const knownHosts = () => path.resolve(env.dataDir, 'known_hosts');

/** The arguments of one ssh call that runs `command` on one system. No local shell is involved. */
export function sshArgs(system: Pick<System, 'address' | 'sshUser' | 'sshPort'>, command: string): string[] {
  const port = system.sshPort ?? 22;
  if (!isHostName(system.address)) throw invalid('The address');
  if (!isSshUser(system.sshUser)) throw invalid('The SSH user');
  if (!isPort(port)) throw invalid('The SSH port');
  const options = [
    'BatchMode=yes',
    'ConnectTimeout=5',
    'ServerAliveInterval=2',
    'ServerAliveCountMax=2',
    'StrictHostKeyChecking=accept-new',
    `UserKnownHostsFile=${knownHosts()}`,
  ];
  return [
    ...options.flatMap((option) => ['-o', option]),
    '-i',
    env.sshKey,
    '-p',
    String(port),
    `${system.sshUser}@${system.address}`,
    command,
  ];
}

/** Phones have none. */
const OFF_COMMANDS: Partial<Record<System['os'], string>> = {
  linux: 'sudo poweroff',
  windows: 'shutdown /s /t 0',
  macos: 'sudo shutdown -h now',
};

export function offCommand(os: System['os']): string {
  const command = OFF_COMMANDS[os];
  if (!command) throw new HttpError(400, 'bad_field', 'A phone cannot be turned off over SSH.');
  return command;
}

/**
 * Run on the default system: the next boot goes to the entry, once. It reboots only a machine
 * that started in the last 10 minutes, so a machine already in use, which the app merely could
 * not reach, is never rebooted: the command fails instead.
 */
export function bootCommand(entry: string | null): string {
  if (!isBootEntry(entry)) throw invalid('The boot entry');
  return `[ "$(cut -d. -f1 /proc/uptime)" -lt 600 ] && sudo grub-reboot '${entry}' && sudo reboot`;
}

/** A command line as it would be typed, for the record. */
export const commandLine = (parts: string[]) =>
  parts.map((part) => (/^[\w@%+=:,./-]+$/.test(part) ? part : `"${part}"`)).join(' ');

// The script folder (P34).

/** The names that can be chosen as a power script: plain files directly in the folder. */
export async function listScripts(): Promise<string[]> {
  const entries = await readdir(env.scriptsDir, { withFileTypes: true }).catch((error: NodeJS.ErrnoException) => {
    if (error.code !== 'ENOENT') console.error(`Cannot read the script folder: ${error.message}`);
    return [];
  });
  return entries
    .filter((entry) => entry.isFile() && isScriptName(entry.name))
    .map((entry) => entry.name)
    .sort();
}

/** Starts a process without a shell and waits for it, for at most `timeoutMs`. */
export function run(
  command: string,
  args: string[],
  options: { cwd?: string; env?: NodeJS.ProcessEnv; timeoutMs: number },
): Promise<{ failed: string | null; output: string }> {
  return new Promise((resolve) => {
    const child = spawn(command, args, {
      cwd: options.cwd,
      env: options.env,
      stdio: ['ignore', 'pipe', 'pipe'],
      timeout: options.timeoutMs,
      killSignal: 'SIGKILL',
    });
    // The last 2 KB, which is where a failure says why.
    let output = '';
    const keep = (chunk: Buffer) => (output = (output + chunk.toString()).slice(-2048));
    child.stdout.on('data', keep);
    child.stderr.on('data', keep);
    child.on('error', (error) => resolve({ failed: error.message, output: '' }));
    // A child of the child may hold the pipes open after it has ended.
    child.on('exit', () =>
      setTimeout(() => {
        child.stdout.destroy();
        child.stderr.destroy();
      }, 500).unref(),
    );
    child.on('close', (code, signal) => {
      const failed = code === 0 ? null : signal ? `stopped by ${signal}` : `exit ${code}`;
      resolve({ failed, output: output.trim() });
    });
  });
}

// The three ways anything leaves this process. Each one checks the dry run itself (P17).

/** What was really sent since the start, for the log. All stay 0 in a dry run. */
const sent = { wake: 0, ssh: 0, script: 0 };

/** Puts one stage into the journal, before what it describes happens. */
type Note = (step: string) => Promise<void>;

async function sendWake(mac: string, note: Note) {
  if (!isMac(mac)) throw invalid('The MAC address');
  await note(`Wake-on-LAN: 3 packets for ${mac} to 255.255.255.255, UDP port 9`);
  if (env.powerDryRun) return;
  sent.wake++;
  const target = Buffer.from(mac.replaceAll(':', ''), 'hex');
  const packet = Buffer.concat([Buffer.alloc(6, 0xff), ...Array<Buffer>(16).fill(target)]);
  const socket = createSocket('udp4');
  try {
    await new Promise<void>((resolve, reject) => {
      socket.once('error', reject);
      socket.bind(resolve);
    });
    socket.setBroadcast(true);
    for (let i = 0; i < 3; i++) {
      await new Promise<void>((resolve, reject) =>
        socket.send(packet, 9, '255.255.255.255', (error) => (error ? reject(error) : resolve())),
      );
    }
  } finally {
    socket.close();
  }
}

async function runSsh(args: string[], note: Note) {
  await note(commandLine(['ssh', ...args]));
  if (env.powerDryRun) return;
  sent.ssh++;
  const { failed, output } = await run('ssh', args, { timeoutMs: 15_000 });
  if (output) await note(output);
  if (failed) {
    throw new HttpError(502, 'ssh_failed', `SSH failed (${failed}). ${output.split('\n').at(-1)}`.trim());
  }
}

async function runScript(name: string, variables: Record<string, string>, note: Note) {
  // Checked against the folder again before every run: the file may be gone.
  if (!(await listScripts()).includes(name)) {
    throw new HttpError(400, 'bad_script', `The script ${name} is not in the power-scripts folder.`);
  }
  const given = Object.entries(variables).map(([key, value]) => `${key}=${value}`);
  await note(`script ${name} with ${given.join(' ')}`);
  if (env.powerDryRun) return;
  sent.script++;
  const { failed, output } = await run(name.endsWith('.sh') ? 'sh' : process.execPath, [name], {
    cwd: env.scriptsDir,
    env: { PATH: process.env.PATH, ...variables },
    timeoutMs: 60_000,
  });
  if (output) await note(output);
  if (failed) throw new HttpError(502, 'script_failed', `The script ${name} failed (${failed}).`);
}

/** What a script is told about the device: the default system's values, empty when unset. */
function scriptVariables(device: Device, action: 'on' | 'off'): Record<string, string> {
  const [first] = device.systems;
  return {
    HM_ACTION: action,
    HM_DEVICE_NAME: device.name,
    HM_MAC: device.mac ?? '',
    HM_LAN_IP: device.lanIp ?? '',
    HM_ADDRESS: first?.address ?? '',
    HM_SSH_USER: first?.sshUser ?? '',
    HM_SSH_PORT: first?.sshPort?.toString() ?? '',
    HM_SSH_KEY: env.sshKey,
    HM_KNOWN_HOSTS: knownHosts(),
  };
}

// Looking, which changes nothing and so happens in a dry run too.

/** Whether the system's SSH port takes a connection. No login is tried. */
function answers({ address, sshPort }: System): Promise<boolean> {
  const port = sshPort ?? 22;
  if (!isHostName(address) || !isPort(port)) return Promise.resolve(false);
  return new Promise((resolve) => {
    const socket = connect({ host: address, port });
    const done = (ok: boolean) => {
      socket.destroy();
      resolve(ok);
    };
    socket.setTimeout(3000, () => done(false));
    socket.once('connect', () => done(true));
    socket.once('error', () => done(false));
  });
}

/** A fresh round for a scheduled action: up to three pings of each address, as the watch tries. */
async function isUp(device: Device): Promise<boolean> {
  for (let attempt = 0; attempt < 3; attempt++) {
    if (attempt > 0) await sleep(env.watchRetryS * 1000);
    const round = await Promise.all(addressesOf(device).map((address) => ping(address, () => true)));
    if (round.includes(true)) return true;
  }
  return false;
}

// The runs.

export type PowerRequest = { action: PowerRun['action']; systemId?: string };

export function readRequest(body: unknown): PowerRequest {
  const { action, systemId } = isRecord(body) ? body : {};
  if (!isOneOf(action, ['wake', 'off', 'boot'])) {
    throw new HttpError(400, 'bad_field', 'Action: Send "wake", "off" or "boot".');
  }
  return { action, systemId: isString(systemId) ? systemId : undefined };
}

/** Devices with a power action in progress: one at a time (P16). */
const busy = new Set<string>();

export const isBusy = (id: string) => busy.has(id);

export const lastRun = (id: string): PowerRun | null =>
  data.journal.value.powerRuns.findLast((each) => each.deviceId === id) ?? null;

const save = (record: PowerRun) =>
  data.journal.update((draft) => {
    const at = draft.powerRuns.findIndex((each) => each.deviceId === record.deviceId && each.at === record.at);
    if (at < 0) draft.powerRuns.push(structuredClone(record));
    else draft.powerRuns[at] = structuredClone(record);
    draft.powerRuns.splice(0, draft.powerRuns.length - KEPT);
  });

let recovered = false;

/** After a restart an unfinished action is marked, and never replayed (P16). Acts once. */
export async function recoverRuns(): Promise<void> {
  if (recovered) return;
  recovered = true;
  if (!data.journal.value.powerRuns.some((each) => each.status === 'running')) return;
  await data.journal.update((draft) => {
    for (const each of draft.powerRuns) {
      if (each.status !== 'running') continue;
      each.status = 'interrupted';
      each.error = 'The app stopped while this ran.';
    }
  });
}

/** Refuses what may not run, and returns the system a boot goes to. */
async function check(device: Device, request: PowerRequest, knownHost: boolean): Promise<System | undefined> {
  // Known from before, or found out now: a name that does not resolve just now changes nothing.
  const isHost = knownHost || (await isThisHost(addressesOf(device)));
  if (isHost && request.action !== 'off') {
    throw new HttpError(409, 'host', 'This is the host. It can only be turned off.');
  }
  const [problem] = deviceProblems(device, isHost);
  if (problem) throw new HttpError(400, 'bad_field', `${problem.field}: ${problem.message}`);
  const way = request.action === 'off' ? 'off' : 'on';
  if (device.power[way].method === 'none') {
    throw new HttpError(409, 'no_method', `This device has no turn-${way} method.`);
  }
  if (request.action === 'off') return undefined;

  const target = bootTargets(device).find((system) => system.id === request.systemId);
  if (request.action === 'boot' && !target) {
    throw new HttpError(
      400,
      'bad_system',
      'Booting into a system needs its boot entry, and an SSH user on the first system.',
    );
  }
  if ((await Promise.all(device.systems.map(answers))).includes(true)) {
    throw new HttpError(409, 'already_on', 'It is on already.');
  }
  return target;
}

async function turnOn(device: Device, note: Note) {
  const { method, script } = device.power.on;
  if (method === 'wol') await sendWake(device.mac ?? '', note);
  else await runScript(script ?? '', scriptVariables(device, 'on'), note);
}

async function turnOff(device: Device, note: Note) {
  const { method, script } = device.power.off;
  if (method === 'script') return runScript(script ?? '', scriptVariables(device, 'off'), note);
  // The first system that is there gets the command of its operating system, the default one first.
  const usable = device.systems.filter((system) => system.sshUser !== null);
  const there = await Promise.all(usable.map(answers));
  let system = usable[there.indexOf(true)];
  if (!system) {
    if (!env.powerDryRun) {
      throw new HttpError(502, 'no_system', 'No system answers on its SSH port.');
    }
    await note('No system answers on its SSH port. The dry run goes on with the first one.');
    system = usable[0];
  }
  await runSsh(sshArgs(system, offCommand(system.os)), note);
}

/** The second half of a boot: once the default system is there, send it to the other one. */
async function bootInto(device: Device, target: System, note: Note) {
  const [first] = device.systems;
  const name = systemName(target, device.systems);
  await note(
    `Wait up to ${env.startWindowS} s for ${first.address} port ${first.sshPort ?? 22}, then boot ${name}`,
  );
  if (!env.powerDryRun) {
    const end = Date.now() + env.startWindowS * 1000;
    while (!(await answers(first))) {
      if (Date.now() >= end) {
        throw new HttpError(502, 'boot_timeout', `${first.address} did not come up, so ${name} was not booted.`);
      }
      await sleep(BOOT_POLL_MS);
    }
  }
  await runSsh(sshArgs(first, bootCommand(target.bootEntry)), note);
}

/**
 * One action on one device, at most one at a time. A refused button press throws and leaves no
 * record; everything a schedule asks for is recorded. A scheduled action first looks whether it
 * is still needed (P19). `onWake` runs when the device was told to start; `knownHost` says that
 * it was seen to be the machine this server runs on.
 */
export async function power(
  device: Device,
  request: PowerRequest,
  source: PowerRun['source'],
  onWake: () => void,
  knownHost = false,
): Promise<PowerRun> {
  if (busy.has(device.id)) {
    throw new HttpError(409, 'busy', 'A power action is already running for this device.');
  }
  busy.add(device.id);
  const record: PowerRun = {
    deviceId: device.id,
    action: request.action,
    source,
    at: new Date().toISOString(),
    status: 'running',
    steps: [],
    error: null,
  };
  const note: Note = (step) => {
    record.steps.push(step);
    return save(record);
  };
  const finish = async (status: string, error: string | null = null) => {
    record.status = status;
    record.error = error;
    await save(record);
    console.log(
      `Power ${record.action} (${source}) of ${device.name}: ${status}${error ? `, ${error}` : ''}. ` +
        `Sent since start: ${sent.wake} Wake-on-LAN, ${sent.ssh} SSH, ${sent.script} scripts`,
    );
  };
  const done = () => finish(env.powerDryRun ? 'dry-run' : 'done');
  const failed = (error: unknown) => finish('failed', (error as Error).message);

  let inBackground = false;
  try {
    if (source === 'schedule') {
      const up = await isUp(device);
      if (up !== (request.action === 'off')) {
        await note(`Skipped: it is ${up ? 'on' : 'off'} already.`);
        await finish('skipped');
        return record;
      }
    }
    let target: System | undefined;
    try {
      target = await check(device, request, knownHost);
    } catch (error) {
      if (source === 'schedule') await failed(error);
      throw error;
    }
    try {
      await save(record);
      if (request.action === 'off') {
        await turnOff(device, note);
      } else {
        await turnOn(device, note);
        onWake();
      }
      if (target) {
        // The wait can take minutes, so the request does not: the device stays busy meanwhile.
        const rest = bootInto(device, target, note)
          .then(() => {
            onWake();
            return done();
          }, failed)
          .finally(() => busy.delete(device.id));
        inBackground = true;
        if (env.powerDryRun) await rest;
        else rest.catch((error: unknown) => console.error('A power record was not saved:', error));
      } else {
        await done();
      }
    } catch (error) {
      await failed(error);
      throw error;
    }
    return record;
  } finally {
    if (!inBackground) busy.delete(device.id);
  }
}
