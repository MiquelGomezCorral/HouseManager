// The page that adds and edits a device (P32), with what the network offers (P35).
import { AppleLogoIcon } from '@phosphor-icons/react/AppleLogo';
import { CaretRightIcon } from '@phosphor-icons/react/CaretRight';
import { DevicesIcon } from '@phosphor-icons/react/Devices';
import { LinuxLogoIcon } from '@phosphor-icons/react/LinuxLogo';
import { NotepadIcon } from '@phosphor-icons/react/Notepad';
import { PlusIcon } from '@phosphor-icons/react/Plus';
import { PowerIcon } from '@phosphor-icons/react/Power';
import { ShareNetworkIcon } from '@phosphor-icons/react/ShareNetwork';
import { TerminalWindowIcon } from '@phosphor-icons/react/TerminalWindow';
import { TrashIcon } from '@phosphor-icons/react/Trash';
import { WindowsLogoIcon } from '@phosphor-icons/react/WindowsLogo';
import { type FormEvent, type ReactNode, useEffect, useId, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import {
  type Device,
  type DeviceInput,
  deviceProblems,
  type DeviceView,
  FIELD,
  type NetworkView,
  OS,
  SYSTEM_OS,
  systemField,
} from '@/server/devices-types.ts';
import { read, send } from '@/web/functions/api.ts';
import { closePage } from '@/web/functions/useRoute.ts';
import { AutocompleteField, type Suggestion } from '@/web/components/Autocomplete.tsx';
import { Button } from '@/web/components/Button.tsx';
import { Chip } from '@/web/components/Chip.tsx';
import { cx } from '@/web/functions/cx.ts';
import { TextAreaField, TextField } from '@/web/components/Field.tsx';
import { fieldGrid, footerButtons, FormPage, Group, type PageSection } from '@/web/components/FormPage.tsx';
import { Segmented } from '@/web/components/Segmented.tsx';
import { SelectField } from '@/web/components/Select.tsx';
import { SortableList, sortableGutter } from '@/web/components/SortableList.tsx';
import { StatusDot } from '@/web/components/Status.tsx';
import { useDiscard } from '@/web/functions/useDiscard.ts';
import { type Power, PowerFields } from './PowerFields.tsx';
import { PowerSchedule } from './PowerSchedule.tsx';
import { RemoveDevice } from './RemoveDevice.tsx';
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

const OS_ICONS = { linux: <LinuxLogoIcon />, windows: <WindowsLogoIcon />, macos: <AppleLogoIcon /> };

const loadNetwork = () => read<NetworkView>('/api/network');
const loadScripts = async () => (await read<{ scripts: string[] }>('/api/power-scripts')).scripts;

/** undefined while it loads, null when it cannot be read. */
function useRead<T>(load: () => Promise<T>): T | null | undefined {
  const [value, setValue] = useState<T | null>();
  useEffect(() => {
    let stale = false;
    load().then(
      (found) => !stale && setValue(found),
      () => !stale && setValue(null),
    );
    return () => {
      stale = true;
    };
  }, [load]);
  return value;
}

export function DevicePage({ device }: {
  /** Missing for a new device. */
  device?: DeviceView;
}) {
  const [draft, setDraft] = useState(() => draftOf(device));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [refusal, setRefusal] = useState<string>();
  const [saving, setSaving] = useState(false);
  const [removing, setRemoving] = useState(false);
  /** The collapsed systems, by their keys. */
  const [closed, setClosed] = useState<string[]>([]);
  // Read once when the page opens, never with the poll (P35).
  const network = useRead(loadNetwork);
  const scripts = useRead(loadScripts);
  const discard = useDiscard(() => closePage('#/devices', device && `[aria-controls="panel-${device.id}"]`));
  const form = useRef<HTMLFormElement>(null);
  const formId = useId();
  const added = useRef(0);

  const count = draft.systems.length;
  const first = draft.systems[0];
  const ssh = usesSsh(draft);
  const set = (change: Partial<Draft>) => setDraft((before) => ({ ...before, ...change }));
  const setSystem = (index: number, change: Partial<SystemDraft>) =>
    setDraft((before) => ({
      ...before,
      systems: before.systems.map((system, at) => (at === index ? { ...system, ...change } : system)),
    }));
  const nameOf = (system: SystemDraft) => system.label.trim() || OS[system.os];
  const systemId = (system: SystemDraft) => `system-${system.key}`;
  const open = (key: string) => setClosed((before) => before.filter((each) => each !== key));

  /** Adds, removes or reorders systems. Errors are numbered by position, so they go. */
  function setSystems(systems: SystemDraft[]) {
    discard.edited();
    flushSync(() => {
      setErrors({});
      set({ systems });
    });
  }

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
      // A field in a collapsed system must be on screen to be found.
      setClosed([]);
    });
    const invalid = form.current!.querySelector<HTMLElement>('[aria-invalid="true"]');
    if (invalid) {
      invalid.focus();
      // The words under it too: a field already at the lower edge would keep them out of sight.
      document.getElementById(invalid.getAttribute('aria-describedby')!)?.scrollIntoView({ block: 'nearest' });
    }
    // No field on screen for it, so it goes into the footer.
    else setRefusal(`${problems[0].field}: ${problems[0].message}`);
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (saving) return;
    const input = inputOf(draft);
    const problems = deviceProblems(input, device?.isHost, scripts ?? undefined);
    if (problems.length > 0) return show(problems);

    setSaving(true);
    setRefusal(undefined);
    // The form turns inert while the request runs, which takes the focus from its field.
    const focused = document.activeElement as HTMLElement | null;
    try {
      let id = device?.id;
      if (id) await send('PUT', `/api/devices/${id}`, input);
      else id = (await send<{ id: string }>('POST', '/api/devices', input)).id;
      closePage('#/devices', `[aria-controls="panel-${id}"]`);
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

  const tailscale = (index: number): Suggestion[] =>
    network?.tailscale?.map((machine) => ({
      value: machine.address,
      words: [machine.name, machine.ip],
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
    })) ?? [];

  const fillLan = (ip: string, mac: string) => () => {
    set({ lanIp: ip, mac });
    picked([FIELD.lanIp, FIELD.mac]);
  };
  const lan: Suggestion[] =
    network?.lan.map(({ ip, mac }) => ({ value: ip, hint: mac, words: [mac], onSelect: fillLan(ip, mac) })) ?? [];
  /** The same list from the MAC field, led by the address it fills. */
  const macs: Suggestion[] =
    network?.lan.map(({ ip, mac }) => ({ value: mac, hint: ip, words: [ip], onSelect: fillLan(ip, mac) })) ?? [];

  /** The props every field needs: its name, error, value and change. */
  const typed = (name: string, value: string, onValueChange: (value: string) => void) => ({
    name,
    error: errors[name],
    value,
    onValueChange,
  });
  /** The same for a native input, whose change is an event. */
  const field = (name: string, value: string, onChange: (value: string) => void) => {
    const { onValueChange: _taken, ...props } = typed(name, value, onChange);
    return { ...props, onChange: (event: { target: { value: string } }) => onChange(event.target.value) };
  };

  const system = (each: SystemDraft, index: number, handle: ReactNode) => {
    const at = (name: string) => systemField(name, index, count);
    const shown = !closed.includes(each.key);
    const name = nameOf(each);
    const body = `${formId}-${each.key}`;
    const toggle = () => (shown ? setClosed([...closed, each.key]) : open(each.key));
    return (
      <div id={systemId(each)} tabIndex={-1} className="min-w-0 rounded-card border border-border bg-surface">
        {/* The whole bar collapses the box, the name is its button for the keyboard. */}
        <div
          className={cx(
            'relative flex min-h-11 cursor-pointer items-center gap-x-2 bg-inset px-3 py-1',
            shown ? 'rounded-t-card border-b border-border' : 'rounded-card',
          )}
          onClick={(event) => event.target === event.currentTarget && toggle()}
        >
          {handle}
          <h3 className="min-w-0">
            <button
              type="button"
              aria-expanded={shown}
              aria-controls={body}
              onClick={toggle}
              className="flex min-h-control max-w-full items-center gap-2 rounded-control text-body font-heavy [&_svg]:shrink-0"
            >
              <CaretRightIcon aria-hidden className={cx('size-3.5 text-muted transition-transform', shown && 'rotate-90')} />
              {/* Room for the longest system word, so the chip after it stays put. */}
              <span className="flex max-w-64 min-w-24 items-center gap-2">
                <span aria-hidden className="contents [&_svg]:size-4.25">
                  {OS_ICONS[each.os]}
                </span>
                <span className="truncate" title={name}>
                  {name}
                </span>
              </span>
            </button>
          </h3>
          {/* The first system is the default: the order is its only source. */}
          {index === 0 && (
            <span className="flex shrink-0">
              <Chip>Default</Chip>
            </span>
          )}
          {count > 1 && (
            <Button
              variant="ghost"
              icon={<TrashIcon />}
              aria-label={`Remove system ${name}`}
              // A phone keeps the bar on one line with the word alone.
              className="ms-auto shrink-0 text-down-text max-sm:px-1.5 max-sm:[&_svg]:hidden"
              onClick={() => {
                setSystems(draft.systems.filter((other) => other !== each));
                form.current!.querySelector<HTMLElement>('[data-add-system]')!.focus();
              }}
            >
              Remove
            </Button>
          )}
        </div>
        <div id={body} hidden={!shown}>
          <div className={cx(fieldGrid, 'p-3.5')}>
            <TextField
              {...field(`label ${index}`, each.label, (value) => setSystem(index, { label: value }))}
              label="Name of this system"
              placeholder={OS[each.os]}
            />
            <Segmented
              label={FIELD.os}
              options={SYSTEM_OS.map((os) => ({ value: os, label: OS[os], icon: OS_ICONS[os] }))}
              value={each.os}
              onChange={(os) => setSystem(index, { os })}
              error={errors[at(FIELD.os)]}
            />
            <AutocompleteField
              {...exact}
              {...typed(at(FIELD.address), each.address, (address) => setSystem(index, { address }))}
              label={FIELD.address}
              required
              placeholder="tower or 192.0.2.10"
              className="col-span-full"
              listLabel={at(FIELD.address)}
              items={tailscale(index)}
            />
            {ssh && (
              <>
                <TextField
                  {...exact}
                  {...field(at(FIELD.sshUser), each.sshUser, (value) => setSystem(index, { sshUser: value }))}
                  label={FIELD.sshUser}
                  required={draft.off === 'ssh' && count === 1}
                  placeholder="me"
                />
                <TextField
                  {...field(at(FIELD.sshPort), each.sshPort, (value) => setSystem(index, { sshPort: value }))}
                  label={FIELD.sshPort}
                  inputMode="numeric"
                  placeholder="22"
                />
              </>
            )}
            {/* A second system is started through a boot entry, by a default Linux. */}
            {ssh && index > 0 && first.os === 'linux' && (
              <TextField
                {...exact}
                {...field(at(FIELD.bootEntry), each.bootEntry, (value) => setSystem(index, { bootEntry: value }))}
                label={FIELD.bootEntry}
                placeholder="osprober-efi-0000"
                hint="Its boot menu entry, to start it from the default system"
                className="col-span-full"
              />
            )}
          </div>
        </div>
      </div>
    );
  };

  const sections: PageSection[] = [
    { id: 'device', label: 'Device', icon: <DevicesIcon /> },
    { id: 'network', label: 'Network', icon: <ShareNetworkIcon /> },
    { id: 'power', label: 'Power', icon: <PowerIcon /> },
    { id: 'systems', label: 'Systems', icon: <TerminalWindowIcon /> },
    ...draft.systems.map((each) => ({
      id: systemId(each),
      label: nameOf(each),
      sub: true,
      reveal: () => open(each.key),
    })),
    { id: 'more', label: 'More', icon: <NotepadIcon /> },
  ];
  const summary =
    [...HARDWARE.map(([part]) => draft.hardware[part].trim()), draft.note.trim() && 'notes']
      .filter(Boolean)
      .join(' · ') || 'Nothing added';

  return (
    <form
      ref={form}
      id={formId}
      noValidate
      inert={saving}
      onSubmit={submit}
      // What is typed in any input. A pick from a list says so itself, through picked().
      onChange={(event) => {
        discard.edited();
        const { name } = event.target as Element as HTMLInputElement;
        setErrors(({ [name]: _fixed, ...others }) => others);
      }}
    >
      <FormPage
        eyebrow={device ? 'Edit device' : 'Add device'}
        title={draft.name.trim() || 'New device'}
        sections={sections}
        actions={
          device && [{ label: 'Remove device', icon: <TrashIcon />, danger: true, onSelect: () => setRemoving(true) }]
        }
        error={refusal}
        {...footerButtons({ formId, discard, saving })}
      >
        <Group id="device" title="Device">
          <div className={fieldGrid}>
            <TextField
              {...field(FIELD.name, draft.name, (name) => set({ name }))}
              label={FIELD.name}
              required
              placeholder="tower"
              data-autofocus={device ? undefined : true}
            />
            <SelectField
              {...typed(FIELD.kind, draft.kind, (kind) => {
                set({ kind });
                picked([FIELD.kind]);
              })}
              label={FIELD.kind}
              required
              placeholder="Choose a kind…"
              options={Object.entries(KINDS).map(([value, { label }]) => ({ value, label }))}
            />
          </div>
        </Group>

        <Group id="network" title="Network">
          <div className={fieldGrid}>
            <AutocompleteField
              {...exact}
              {...typed(FIELD.lanIp, draft.lanIp, (lanIp) => set({ lanIp }))}
              label={FIELD.lanIp}
              placeholder="192.0.2.20"
              hint="The list has devices this machine has seen recently."
              listLabel={FIELD.lanIp}
              items={lan}
            />
            <AutocompleteField
              {...exact}
              {...typed(FIELD.mac, draft.mac, (mac) => set({ mac }))}
              label={FIELD.mac}
              required={draft.on === 'wol' && !device?.isHost}
              placeholder="02:00:00:00:00:01"
              hint={device?.isHost ? undefined : 'Needed to turn it on with Wake-on-LAN'}
              listLabel={FIELD.mac}
              items={macs}
            />
          </div>
        </Group>

        <Group id="power" title="Power">
          <div className={fieldGrid}>
            <PowerFields
              host={!!device?.isHost}
              value={draft}
              scripts={scripts}
              errors={errors}
              onChange={(change) => {
                discard.edited();
                changePower(change);
              }}
            />
          </div>
          {/* The schedule saves itself: its changes are not the form's. */}
          <div className="mt-4 border-t border-border pt-3" onChange={(event) => event.stopPropagation()}>
            {device?.isHost ? (
              <p className="text-small text-muted">The host has no schedule.</p>
            ) : device ? (
              <PowerSchedule
                device={device}
                save={(schedule) => send('PUT', `/api/devices/${device.id}/schedule`, schedule)}
              />
            ) : (
              <p className="text-small text-muted">Its power schedule can be set once it is saved.</p>
            )}
          </div>
        </Group>

        <Group
          id="systems"
          title="Systems"
          help={
            <>
              The first system is the default. Drag to reorder.
              {count > 1 && draft.off === 'ssh' && (
                <span className="block">Turning it off over SSH needs an SSH user on one of them.</span>
              )}
            </>
          }
        >
          <div className="grid grid-cols-[minmax(0,1fr)] gap-3">
            <SortableList
              items={draft.systems}
              keyOf={(each) => each.key}
              labelOf={nameOf}
              // Not setSystems(): the library redraws the drop itself, in one go.
              onReorder={(systems) => {
                discard.edited();
                setErrors({});
                set({ systems });
              }}
            >
              {system}
            </SortableList>
            {/* In line with the boxes above it. */}
            <div className={sortableGutter}>
              <Button
                data-add-system
                variant="ghost"
                icon={<PlusIcon />}
                className="min-h-12 w-full border-dashed border-control-border!"
                onClick={() => {
                  const os = first.os === 'linux' ? 'windows' : 'linux';
                  setSystems([...draft.systems, blankSystem(`added-${++added.current}`, os)]);
                  // On to the new system's first field.
                  form.current!.querySelector<HTMLElement>(`[name="label ${count}"]`)?.focus();
                }}
              >
                Add another system
              </Button>
            </div>
          </div>
        </Group>

        <Group id="more" title="Hardware and notes" summary={summary}>
          <div className={fieldGrid}>
            {HARDWARE.map(([part, label, placeholder]) => (
              <TextField
                key={part}
                {...field(part, draft.hardware[part], (value) =>
                  set({ hardware: { ...draft.hardware, [part]: value } }),
                )}
                label={label}
                placeholder={placeholder}
              />
            ))}
            <TextAreaField
              name="note"
              value={draft.note}
              onChange={(event) => set({ note: event.target.value })}
              label="Notes"
              placeholder="Where it is, what it is for, anything useful"
              className="col-span-full"
            />
          </div>
        </Group>
      </FormPage>

      {removing && device && (
        <RemoveDevice
          name={device.name}
          remove={async () => {
            await send('DELETE', `/api/devices/${device.id}`);
            closePage('#/devices', '[data-primary]');
          }}
          onClose={() => setRemoving(false)}
        />
      )}
    </form>
  );
}
