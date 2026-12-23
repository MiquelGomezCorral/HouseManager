// The page that adds and edits a device (P32), with what the network offers (P35).
import { DevicesIcon } from '@phosphor-icons/react/Devices';
import { NotepadIcon } from '@phosphor-icons/react/Notepad';
import { PowerIcon } from '@phosphor-icons/react/Power';
import { ShareNetworkIcon } from '@phosphor-icons/react/ShareNetwork';
import { TerminalWindowIcon } from '@phosphor-icons/react/TerminalWindow';
import { TrashIcon } from '@phosphor-icons/react/Trash';
import { type FormEvent, useId, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { deviceProblems, type DeviceView, type NetworkView } from '@/server/devices-types.ts';
import { footerButtons, FormPage, type PageSection } from '@/web/components/FormPage.tsx';
import { read, send } from '@/web/functions/api.ts';
import { useDiscard } from '@/web/functions/useDiscard.ts';
import { useRead } from '@/web/functions/useRead.ts';
import { closePage } from '@/web/functions/useRoute.ts';
import { DeviceGroup } from '@/web/tabs/devices/page/DeviceGroup.tsx';
import {
  type Draft,
  draftOf,
  inputOf,
  mendedSystems,
  nameOf,
  type SystemDraft,
  systemId,
  usesSsh,
} from '@/web/tabs/devices/page/draft.ts';
import { MoreGroup } from '@/web/tabs/devices/page/MoreGroup.tsx';
import { NetworkGroup } from '@/web/tabs/devices/page/NetworkGroup.tsx';
import { PowerGroup } from '@/web/tabs/devices/page/PowerGroup.tsx';
import { SystemsGroup } from '@/web/tabs/devices/page/SystemsGroup.tsx';
import type { Power } from './PowerFields.tsx';
import { RemoveDevice } from './RemoveDevice.tsx';

const loadNetwork = () => read<NetworkView>('/api/network');
const loadScripts = async () => (await read<{ scripts: string[] }>('/api/power-scripts')).scripts;

export function DevicePage({
  device,
}: {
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

  const set = (change: Partial<Draft>) => {
    setDraft((before) => ({ ...before, ...change }));
  };
  const setSystem = (index: number, change: Partial<SystemDraft>) => {
    setDraft((before) => ({
      ...before,
      systems: before.systems.map((system, at) => (at === index ? { ...system, ...change } : system)),
    }));
  };
  const open = (key: string) => {
    setClosed((before) => before.filter((each) => each !== key));
  };

  /** Adds, removes or reorders systems. Errors are numbered by position, so they go. */
  function setSystems(systems: SystemDraft[]) {
    discard.edited();
    flushSync(() => {
      setErrors({});
      set({ systems });
    });
  }

  // Not setSystems(): the library redraws the drop itself, in one go.
  function reorderSystems(systems: SystemDraft[]) {
    discard.edited();
    setErrors({});
    set({ systems });
  }

  /**
   * Leaving SSH hides its fields: a value there that fails its rule would block the save unseen.
   * It goes back to the stored one, or to blank when there is none or that one fails too.
   */
  function changePower(change: Partial<Power>) {
    const next = { ...draft, ...change };
    setErrors({});
    if (usesSsh(next)) return set(change);
    set({ ...change, systems: mendedSystems(draft, next, device) });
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
    } else {
      // No field on screen for it, so it goes into the footer.
      setRefusal(`${problems[0].field}: ${problems[0].message}`);
    }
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
          device && [
            { label: 'Remove device', icon: <TrashIcon />, danger: true, onSelect: () => setRemoving(true) },
          ]
        }
        error={refusal}
        {...footerButtons({ formId, discard, saving })}
      >
        <DeviceGroup device={device} draft={draft} errors={errors} set={set} picked={picked} />
        <NetworkGroup device={device} draft={draft} errors={errors} set={set} picked={picked} network={network} />
        <PowerGroup
          device={device}
          draft={draft}
          errors={errors}
          scripts={scripts}
          onChange={(change) => {
            discard.edited();
            changePower(change);
          }}
        />
        <SystemsGroup
          draft={draft}
          errors={errors}
          set={set}
          picked={picked}
          network={network}
          closed={closed}
          setClosed={setClosed}
          open={open}
          setSystem={setSystem}
          setSystems={setSystems}
          onReorder={reorderSystems}
          form={form}
          formId={formId}
        />
        <MoreGroup draft={draft} errors={errors} set={set} />
      </FormPage>

      {removing && device && (
        <RemoveDevice
          name={device.name}
          remove={async () => {
            await send('DELETE', `/api/devices/${device.id}`);
            closePage('#/devices', '[data-primary]');
          }}
          onClose={() => {
            setRemoving(false);
          }}
        />
      )}
    </form>
  );
}
