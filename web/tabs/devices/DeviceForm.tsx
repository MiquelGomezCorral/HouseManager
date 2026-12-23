// The one dialog that adds and edits a device (P32), with "Pick from the network" (P35).
import { PlusIcon } from '@phosphor-icons/react/Plus';
import { TrashIcon } from '@phosphor-icons/react/Trash';
import { type FormEvent, useEffect, useId, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import {
  type Device,
  type DeviceInput,
  deviceProblems,
  type DeviceView,
  FIELD,
  type NetworkView,
  OS,
  systemField,
} from '../../../server/devices-types.ts';
import { Button } from '../../ui/Button.tsx';
import { cx } from '../../ui/cx.ts';
import { Dialog } from '../../ui/Dialog.tsx';
import { SelectField, TextAreaField, TextField } from '../../ui/Field.tsx';
import { FormGroup } from '../../ui/FormGroup.tsx';
import type { MenuItem } from '../../ui/Menu.tsx';
import { MenuButton } from '../../ui/MenuButton.tsx';
import { Segmented } from '../../ui/Segmented.tsx';
import { StatusDot } from '../../ui/Status.tsx';
import { useDiscard } from '../../ui/useDiscard.ts';
import { type Power, PowerFields } from './PowerFields.tsx';
import { KINDS } from './words.ts';

type SystemDraft = {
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

type Draft = {
  name: string;
  kind: string;
  lanIp: string;
  mac: string;
  systems: SystemDraft[];
  hardware: Device['hardware'];
  note: string;
} & Power;

const HARDWARE = [
  ['cpu', 'CPU', '8 cores'],
  ['ram', 'RAM', '32 GB'],
  ['gpu', 'GPU', 'Built in'],
  ['disks', 'Disks', '1 TB SSD'],
] as const;

/** The fields of a system that only SSH uses, hidden while nothing uses it. */
const SSH_PARTS = ['sshUser', 'sshPort', 'bootEntry'] as const;

/** SSH turns a device off, a script is told its values, and a boot into a second system needs it. */
const usesSsh = ({ on, off, systems }: Draft) =>
  off !== 'none' || on === 'script' || (systems.length > 1 && on !== 'none');

const blankSystem = (key: string, os: SystemDraft['os']): SystemDraft => ({
  key,
  label: '',
  address: '',
  os,
  sshUser: '',
  sshPort: '',
  bootEntry: '',
});

function draftOf(device: DeviceView | undefined): Draft {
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

function inputOf(draft: Draft): DeviceInput {
  const optional = (text: string) => text.trim() || null;
  return {
    name: draft.name.trim(),
    kind: draft.kind,
    lanIp: optional(draft.lanIp),
    mac: optional(draft.mac),
    systems: draft.systems.map(({ key: _key, sshPort, ...system }) => ({
      ...system,
      label: system.label.trim(),
      address: system.address.trim(),
      sshUser: optional(system.sshUser),
      // Text that is no number becomes NaN, which the check refuses.
      sshPort: sshPort.trim() ? Number(sshPort) : null,
      bootEntry: optional(system.bootEntry),
    })),
    power: {
      on: { method: draft.on, script: draft.on === 'script' ? optional(draft.onScript) : null },
      off: { method: draft.off, script: draft.off === 'script' ? optional(draft.offScript) : null },
    },
    hardware: draft.hardware,
    note: draft.note,
  };
}

/** Names that are not prose: no correction and no capital letter from the keyboard. */
const exact = { autoCapitalize: 'none', autoComplete: 'off', autoCorrect: 'off', spellCheck: false } as const;

/** A "Pick from the network" list under a field, or why there is none. */
function Pick(props: {
  /** undefined while it loads, null when it cannot be read. */
  items: MenuItem[] | null | undefined;
  what: string;
  unavailable: string;
  empty: string;
}) {
  const { items } = props;

  if (!items?.length) {
    const why = items === undefined ? 'Reading the network…' : items === null ? props.unavailable : props.empty;
    // As tall as the button that takes its place, so the fields below stay where they are.
    return <p className="mt-0.5 flex min-h-control items-center text-meta text-muted">{why}</p>;
  }
  return (
    <MenuButton
      variant="ghost"
      aria-label={`Pick from the network: ${props.what}`}
      className="-ms-3 mt-0.5"
      menuLabel={props.what}
      items={items}
      wide
    >
      Pick from the network
    </MenuButton>
  );
}

export function DeviceForm(props: {
  /** Missing for a new device. */
  device?: DeviceView;
  save: (input: DeviceInput) => Promise<unknown>;
  loadNetwork: () => Promise<NetworkView>;
  loadScripts: () => Promise<string[]>;
  onClose: () => void;
}) {
  const { device, loadNetwork, loadScripts } = props;
  const [draft, setDraft] = useState(() => draftOf(device));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [refusal, setRefusal] = useState<string>();
  const [saving, setSaving] = useState(false);
  /** undefined while it loads, null when it cannot be read. */
  const [network, setNetwork] = useState<NetworkView | null>();
  const discard = useDiscard(props.onClose);
  const form = useRef<HTMLFormElement>(null);
  const formId = useId();
  const addSystem = useRef<HTMLButtonElement>(null);

  // Read once when the dialog opens, never with the poll (P35).
  useEffect(() => {
    let stale = false;
    loadNetwork().then(
      (found) => !stale && setNetwork(found),
      () => !stale && setNetwork(null),
    );
    return () => {
      stale = true;
    };
  }, [loadNetwork]);

  /** undefined while it loads, null when it cannot be read. */
  const [scripts, setScripts] = useState<string[] | null>();
  useEffect(() => {
    let stale = false;
    loadScripts().then(
      (found) => !stale && setScripts(found),
      () => !stale && setScripts(null),
    );
    return () => {
      stale = true;
    };
  }, [loadScripts]);

  const count = draft.systems.length;
  const first = draft.systems[0];
  const ssh = usesSsh(draft);
  const set = (change: Partial<Draft>) => setDraft((before) => ({ ...before, ...change }));
  const setSystem = (index: number, change: Partial<SystemDraft>) =>
    setDraft((before) => ({
      ...before,
      systems: before.systems.map((system, at) => (at === index ? { ...system, ...change } : system)),
    }));

  /**
   * Leaving SSH hides its fields: a value there that fails its rule would block the save unseen.
   * It goes back to the stored one, or to blank when there is none or that one fails too.
   */
  function changePower(change: Partial<Power>) {
    const next = { ...draft, ...change };
    setErrors({});
    if (usesSsh(next)) return set(change);
    /** Each failing value is replaced by the one `from` has for that system, or by blank. */
    const mend = (systems: SystemDraft[], from: SystemDraft[]) => {
      const problems = deviceProblems(inputOf({ ...next, systems }), device?.isHost);
      const bad = new Set(problems.map((problem) => problem.field));
      return systems.map((system, index) => {
        const next = { ...system };
        for (const part of SSH_PARTS) {
          if (!bad.has(systemField(FIELD[part], index, count))) continue;
          next[part] = from.find((each) => each.id === system.id)?.[part] ?? '';
        }
        return next;
      });
    };
    set({ ...change, systems: mend(mend(draft.systems, draftOf(device).systems), []) });
  }

  /** What a picked value changes; a pick is typing, too. */
  const picked = (fields: string[]) => {
    discard.edited();
    setErrors((before) => Object.fromEntries(Object.entries(before).filter(([name]) => !fields.includes(name))));
  };

  /** Puts each problem at its field and the focus on the first one. */
  function show(problems: { field: string; message: string }[]) {
    const found: Record<string, string> = {};
    for (const { field, message } of problems) found[field] ??= message;
    flushSync(() => {
      setErrors(found);
      setRefusal(undefined);
    });
    const invalid = form.current!.querySelector<HTMLElement>('[aria-invalid="true"]');
    if (invalid) {
      invalid.focus();
      // The words under it too: a field already at the lower edge would keep them out of sight.
      document.getElementById(invalid.getAttribute('aria-describedby')!)?.scrollIntoView({ block: 'nearest' });
    }
    // No field on screen for it, so it goes above the buttons.
    else setRefusal(`${problems[0].field}: ${problems[0].message}`);
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (saving) return;
    if (discard.asking) discard.edited();
    const input = inputOf(draft);
    const problems = deviceProblems(input, device?.isHost, scripts ?? undefined);
    if (problems.length > 0) return show(problems);

    setSaving(true);
    setRefusal(undefined);
    // The form turns inert while the request runs, which takes the focus from its field.
    const focused = document.activeElement as HTMLElement | null;
    try {
      await props.save(input);
      props.onClose();
    } catch (error) {
      flushSync(() => setSaving(false));
      if (document.activeElement === document.body) focused?.focus();
      const { message } = error as Error;
      // A refusal names its field: "LAN IP: Use an IPv4 address…".
      const [, field, text] = /^([^:]+): (.+)$/s.exec(message) ?? [];
      if (field) show([{ field, message: text }]);
      else setRefusal(message);
    }
  }

  const tailscale = (index: number): MenuItem[] | null | undefined =>
    network &&
    (network.tailscale?.map((machine) => ({
      label: machine.address,
      // "offline" keeps the dot's place, unseen, so both words start at one left edge.
      hint: (
        <span className={cx('inline-flex items-center gap-1', machine.online && 'text-ok-text')}>
          <StatusDot status="up" small className={machine.online ? undefined : 'invisible'} />
          {machine.online ? 'online' : 'offline'}
        </span>
      ),
      onSelect: () => {
        const name = draft.name.trim() ? draft.name : machine.address;
        setSystem(index, { address: machine.address });
        set({ name });
        picked([systemField(FIELD.address, index, count), FIELD.name]);
      },
    })) ??
      null);

  const lan: MenuItem[] | null | undefined =
    network &&
    network.lan.map(({ ip, mac }) => ({
      label: ip,
      hint: mac,
      onSelect: () => {
        set({ lanIp: ip, mac });
        picked([FIELD.lanIp, FIELD.mac]);
      },
    }));

  /** The props every field needs: its name, error, value and change. */
  const field = (name: string, value: string, onChange: (value: string) => void) => ({
    name,
    error: errors[name],
    value,
    onChange: (event: { target: { value: string } }) => onChange(event.target.value),
  });

  const address = (index: number) => {
    const name = systemField(FIELD.address, index, count);
    return (
      <div className="col-span-full">
        <TextField
          {...exact}
          {...field(name, draft.systems[index].address, (value) => setSystem(index, { address: value }))}
          label={FIELD.address}
          tag="required"
          placeholder="tower or 192.0.2.10"
        />
        <Pick
          items={tailscale(index)}
          what={name}
          unavailable="The Tailscale list is unavailable. Type the name."
          empty="Tailscale lists no machine."
        />
      </div>
    );
  };

  const system = (index: number) => {
    const each = draft.systems[index];
    const at = (name: string) => systemField(name, index, count);
    return (
      <>
        {count > 1 && (
          <TextField
            {...field(`label ${index}`, each.label, (value) => setSystem(index, { label: value }))}
            label="Name of this system"
            tag="optional"
            placeholder={OS[each.os]}
          />
        )}
        <Segmented
          label={FIELD.os}
          options={[
            { value: 'linux', label: OS.linux },
            { value: 'windows', label: OS.windows },
          ]}
          value={each.os}
          onChange={(os) => setSystem(index, { os })}
        />
        {index > 0 && address(index)}
        {ssh && (
          <>
            <TextField
              {...exact}
              {...field(at(FIELD.sshUser), each.sshUser, (value) => setSystem(index, { sshUser: value }))}
              label={FIELD.sshUser}
              tag={draft.off !== 'ssh' ? 'optional' : count > 1 ? 'needed on one system' : 'required'}
              placeholder="me"
            />
            <TextField
              {...field(at(FIELD.sshPort), each.sshPort, (value) => setSystem(index, { sshPort: value }))}
              label={FIELD.sshPort}
              tag="optional"
              inputMode="numeric"
              placeholder="22"
            />
          </>
        )}
        {/* Only a second system is started through a boot entry. */}
        {ssh && index > 0 && (
          <TextField
            {...exact}
            {...field(at(FIELD.bootEntry), each.bootEntry, (value) => setSystem(index, { bootEntry: value }))}
            label={FIELD.bootEntry}
            tag="optional"
            placeholder="osprober-efi-0000"
            hint="Its boot menu entry, to start it from the first system"
            className="col-span-full"
          />
        )}
      </>
    );
  };

  return (
    <Dialog
      onClose={discard.leave}
      title={device ? `Edit ${device.name}` : 'Add device'}
      wide
      // One height, so that nothing typed or shown moves a button. A lower window caps it.
      className="h-[51rem] min-[30rem]:h-[47rem]"
      error={refusal}
      note={discard.asking ? 'Unsaved changes. Press Discard to lose them.' : ''}
      busy={saving}
      footer={
        <>
          <Button variant="quiet" size="lg" onClick={discard.leave} disabled={saving}>
            {discard.asking ? 'Discard' : 'Cancel'}
          </Button>
          <Button variant="primary" size="lg" type="submit" form={formId} busy={saving}>
            {saving ? 'Saving…' : device ? 'Save' : 'Add device'}
          </Button>
        </>
      }
    >
      <form
        ref={form}
        id={formId}
        noValidate
        inert={saving}
        onSubmit={submit}
        // onChange, not onInput: a redraw on "input" would put a select back before it changes.
        onChange={(event) => {
          discard.edited();
          const { name } = event.target as Element as HTMLInputElement;
          setErrors(({ [name]: _fixed, ...others }) => others);
        }}
      >
        <FormGroup legend="Device">
          <TextField
            {...field(FIELD.name, draft.name, (name) => set({ name }))}
            label={FIELD.name}
            tag="required"
            placeholder="tower"
            data-autofocus
          />
          <SelectField
            {...field(FIELD.kind, draft.kind, (kind) => set({ kind }))}
            label={FIELD.kind}
            tag="required"
            placeholder="Choose a kind…"
            options={Object.entries(KINDS).map(([value, { label }]) => ({ value, label }))}
          />
        </FormGroup>

        <FormGroup legend="Network">
          {address(0)}
          <div>
            <TextField
              {...exact}
              {...field(FIELD.lanIp, draft.lanIp, (lanIp) => set({ lanIp }))}
              label={FIELD.lanIp}
              tag="optional"
              placeholder="192.0.2.20"
              hint="The list has devices this machine has seen recently."
            />
            <Pick
              items={lan}
              what={FIELD.lanIp}
              unavailable="The list is unavailable."
              empty="This machine has not seen a device recently."
            />
          </div>
          <TextField
            {...exact}
            {...field(FIELD.mac, draft.mac, (mac) => set({ mac }))}
            label={FIELD.mac}
            tag={draft.on === 'wol' && !device?.isHost ? 'required' : 'optional'}
            placeholder="02:00:00:00:00:01"
            hint={device?.isHost ? undefined : 'Needed to turn it on with Wake-on-LAN'}
          />
        </FormGroup>

        <FormGroup legend="Power">
          <PowerFields
            host={!!device?.isHost}
            value={draft}
            scripts={scripts}
            errors={errors}
            onChange={changePower}
          />
        </FormGroup>

        {count === 1 ? (
          <FormGroup legend="System">
            {system(0)}
            <div className="col-span-full">
              <Button
                ref={addSystem}
                variant="ghost"
                icon={<PlusIcon />}
                className="-ms-3"
                onClick={() => {
                  discard.edited();
                  const os = first.os === 'linux' ? 'windows' : 'linux';
                  flushSync(() => {
                    setErrors({});
                    set({ systems: [first, blankSystem('added', os)] });
                  });
                  // This button is gone: on to the new system's first field.
                  form.current!.querySelector<HTMLElement>('[name="label 1"]')?.focus();
                }}
              >
                Add another system (dual boot)
              </Button>
            </div>
          </FormGroup>
        ) : (
          draft.systems.map((each, index) => (
            <FormGroup key={each.key} legend={`System ${index + 1}${index === 0 ? ' (default)' : ''}`}>
              {system(index)}
              {index > 0 && (
                <div className="col-span-full">
                  <Button
                    variant="ghost"
                    icon={<TrashIcon />}
                    className="-ms-3"
                    onClick={() => {
                      discard.edited();
                      flushSync(() => {
                        setErrors({});
                        set({ systems: draft.systems.filter((other) => other.key !== each.key) });
                      });
                      // With one system left the add button is back; otherwise, the first one.
                      (addSystem.current ?? form.current!.querySelector<HTMLElement>('[name="label 0"]'))?.focus();
                    }}
                  >
                    Remove this system
                  </Button>
                </div>
              )}
            </FormGroup>
          ))
        )}

        <FormGroup legend="Hardware and notes">
          {HARDWARE.map(([part, label, placeholder]) => (
            <TextField
              key={part}
              {...field(part, draft.hardware[part], (value) =>
                set({ hardware: { ...draft.hardware, [part]: value } }),
              )}
              label={label}
              tag="optional"
              placeholder={placeholder}
            />
          ))}
          <TextAreaField
            name="note"
            value={draft.note}
            onChange={(event) => set({ note: event.target.value })}
            label="Notes"
            tag="optional"
            placeholder="Where it is, what it is for, anything useful"
            className="col-span-full"
          />
        </FormGroup>
      </form>
    </Dialog>
  );
}
