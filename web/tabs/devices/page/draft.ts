// What the device page holds while it is edited, and how that becomes what the server takes.
import {
  type Device,
  type DeviceInput,
  deviceProblems,
  type DeviceView,
  FIELD,
  isPhoneOs,
  OS,
  systemField,
} from '@/server/devices-types.ts';

export type SystemDraft = {
  /** Only for React: stays the same while the form is open. */
  key: string;
  id?: string;
  label: string;
  address: string;
  os: keyof typeof OS;
  sshUser: string;
  sshPort: string;
  bootEntry: string;
};

/** The two power selects, and the script of each. */
export type Power = { on: string; off: string; onScript: string; offScript: string };

export type Draft = {
  name: string;
  kind: string;
  lanIp: string;
  mac: string;
  systems: SystemDraft[];
  hardware: Device['hardware'];
  note: string;
} & Power;

/** The fields of a system that only SSH uses, hidden while nothing uses it. */
const SSH_PARTS = ['sshUser', 'sshPort', 'bootEntry'] as const;

/** SSH turns a device off, a script is told its values, and a boot into a second system needs it. */
export const usesSsh = ({ on, off, systems }: Draft) =>
  off !== 'none' || on === 'script' || (systems.length > 1 && on !== 'none');

export const blankSystem = (key: string, os: SystemDraft['os']): SystemDraft => ({
  key,
  label: '',
  address: '',
  os,
  sshUser: '',
  sshPort: '',
  bootEntry: '',
});

export function draftOf(device: DeviceView | undefined): Draft {
  const systems = device?.systems.map((system) => ({
    key: system.id,
    id: system.id,
    label: system.label,
    address: system.address,
    os: system.os,
    sshUser: system.sshUser ?? '',
    sshPort: system.sshPort?.toString() ?? '',
    bootEntry: system.bootEntry ?? '',
  }));
  return {
    name: device?.name ?? '',
    kind: device?.kind ?? '',
    lanIp: device?.lanIp ?? '',
    mac: device?.mac ?? '',
    systems: systems?.length ? systems : [blankSystem('new', 'linux')],
    on: device?.power.on.method ?? 'none',
    off: device?.power.off.method ?? 'none',
    onScript: device?.power.on.script ?? '',
    offScript: device?.power.off.script ?? '',
    hardware: device?.hardware ?? { cpu: '', ram: '', gpu: '', disks: '' },
    note: device?.note ?? '',
  };
}

export function inputOf(draft: Draft): DeviceInput {
  const optional = (text: string) => text.trim() || null;
  return {
    name: draft.name.trim(),
    kind: draft.kind,
    lanIp: optional(draft.lanIp),
    mac: optional(draft.mac),
    systems: draft.systems.map(({ key: _key, sshUser, sshPort, bootEntry, ...system }) => {
      // A phone's SSH fields are hidden, so what was typed there is not sent.
      const ssh = !isPhoneOs(system.os);
      return {
        ...system,
        label: system.label.trim(),
        address: system.address.trim(),
        sshUser: ssh ? optional(sshUser) : null,
        // Text that is no number becomes NaN, which the check refuses.
        sshPort: ssh && sshPort.trim() ? Number(sshPort) : null,
        bootEntry: ssh ? optional(bootEntry) : null,
      };
    }),
    power: {
      on: { method: draft.on, script: draft.on === 'script' ? optional(draft.onScript) : null },
      off: { method: draft.off, script: draft.off === 'script' ? optional(draft.offScript) : null },
    },
    hardware: draft.hardware,
    note: draft.note,
  };
}

export const nameOf = (system: SystemDraft) => system.label.trim() || OS[system.os];
/** The id of a system's box on the page. */
export const boxId = (system: SystemDraft) => `system-${system.key}`;

/**
 * The systems of `next`, a change of `draft` that no longer uses SSH: each SSH value that fails its
 * rule goes back to the stored one, or to blank when there is none or that one fails too.
 */
export function mendedSystems(draft: Draft, next: Draft, device: DeviceView | undefined): SystemDraft[] {
  const count = draft.systems.length;
  /** Each failing value is replaced by the one `from` has for that system, or by blank. */
  const mend = (systems: SystemDraft[], from: SystemDraft[]) => {
    const problems = deviceProblems(inputOf({ ...next, systems }), device?.isHost);
    const bad = new Set(problems.map((problem) => problem.field));
    return systems.map((system, index) => {
      const mended = { ...system };
      for (const part of SSH_PARTS) {
        if (!bad.has(systemField(FIELD[part], index, count))) continue;
        mended[part] = from.find((each) => each.id === system.id)?.[part] ?? '';
      }
      return mended;
    });
  };
  return mend(mend(draft.systems, draftOf(device).systems), []);
}
