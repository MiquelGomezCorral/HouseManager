// The systems group of the device page: one box for each system, in the order they are used.
import { AppleLogoIcon } from '@phosphor-icons/react/AppleLogo';
import { CaretRightIcon } from '@phosphor-icons/react/CaretRight';
import { LinuxLogoIcon } from '@phosphor-icons/react/LinuxLogo';
import { PlusIcon } from '@phosphor-icons/react/Plus';
import { TrashIcon } from '@phosphor-icons/react/Trash';
import { WindowsLogoIcon } from '@phosphor-icons/react/WindowsLogo';
import { type ReactNode, type RefObject, useRef } from 'react';
import { FIELD, type NetworkView, OS, SYSTEM_OS, systemField } from '@/server/devices-types.ts';
import { AutocompleteField, type Suggestion } from '@/web/components/Autocomplete.tsx';
import { Button } from '@/web/components/Button.tsx';
import { Chip } from '@/web/components/Chip.tsx';
import { TextField } from '@/web/components/Field.tsx';
import { fieldGrid, Group } from '@/web/components/FormPage.tsx';
import { Segmented } from '@/web/components/Segmented.tsx';
import { SortableList, sortableGutter } from '@/web/components/SortableList.tsx';
import { StatusDot } from '@/web/components/Status.tsx';
import { cx } from '@/web/functions/cx.ts';
import { blankSystem, nameOf, type SystemDraft, systemId, usesSsh } from './draft.ts';
import { exact, fieldProps, type FormProps } from './fields.ts';

const OS_ICONS = { linux: <LinuxLogoIcon />, windows: <WindowsLogoIcon />, macos: <AppleLogoIcon /> };

export function SystemsGroup(
  props: FormProps & {
    picked: (fields: string[]) => void;
    /** undefined while it loads, null when it cannot be read. */
    network: NetworkView | null | undefined;
    /** The collapsed systems, by their keys. */
    closed: string[];
    setClosed: (closed: string[]) => void;
    open: (key: string) => void;
    setSystem: (index: number, change: Partial<SystemDraft>) => void;
    /** Adds or removes systems. */
    setSystems: (systems: SystemDraft[]) => void;
    onReorder: (systems: SystemDraft[]) => void;
    /** The page's form, to move the focus in it. */
    form: RefObject<HTMLFormElement | null>;
    formId: string;
  },
) {
  const { draft, errors, set, picked, network, closed, setClosed, open, form, formId } = props;
  const { setSystem, setSystems, onReorder } = props;
  const added = useRef(0);
  const count = draft.systems.length;
  const first = draft.systems[0];
  const ssh = usesSsh(draft);
  const { typed, field } = fieldProps(errors);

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
              <CaretRightIcon
                aria-hidden
                className={cx('size-3.5 text-muted transition-transform', shown && 'rotate-90')}
              />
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

  return (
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
        <SortableList items={draft.systems} keyOf={(each) => each.key} labelOf={nameOf} onReorder={onReorder}>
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
  );
}
