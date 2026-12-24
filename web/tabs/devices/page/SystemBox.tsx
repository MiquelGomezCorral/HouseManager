// One system of the device page: a bar that names and collapses it, and its fields under it.
import { AndroidLogoIcon } from '@phosphor-icons/react/AndroidLogo';
import { AppleLogoIcon } from '@phosphor-icons/react/AppleLogo';
import { CaretRightIcon } from '@phosphor-icons/react/CaretRight';
import { DesktopIcon } from '@phosphor-icons/react/Desktop';
import { DeviceMobileIcon } from '@phosphor-icons/react/DeviceMobile';
import { LinuxLogoIcon } from '@phosphor-icons/react/LinuxLogo';
import { TrashIcon } from '@phosphor-icons/react/Trash';
import { WindowsLogoIcon } from '@phosphor-icons/react/WindowsLogo';
import type { ReactNode } from 'react';
import { FIELD, isPhoneOs, type NetworkView, OS, SYSTEM_OS, systemField } from '@/server/devices-types.ts';
import { AutocompleteField, type Suggestion } from '@/web/components/Autocomplete.tsx';
import { Button } from '@/web/components/Button.tsx';
import { Chip } from '@/web/components/Chip.tsx';
import { TextField } from '@/web/components/Field.tsx';
import { fieldGrid } from '@/web/components/FormPage.tsx';
import { SelectField } from '@/web/components/Select.tsx';
import { StatusDot } from '@/web/components/Status.tsx';
import { cx } from '@/web/functions/cx.ts';
import { boxId, nameOf, type SystemDraft, usesSsh } from './draft.ts';
import { exact, fieldProps, type FormProps } from './fields.ts';

const OS_LOGOS = {
  linux: <LinuxLogoIcon />,
  windows: <WindowsLogoIcon />,
  macos: <AppleLogoIcon />,
  ios: <AppleLogoIcon />,
  android: <AndroidLogoIcon />,
};

export function SystemBox(
  props: FormProps & {
    system: SystemDraft;
    /** Its place in the list, from 0: the first one is the default. */
    index: number;
    /** What drags it to another place. */
    handle: ReactNode;
    /** Not collapsed. */
    shown: boolean;
    onToggle: () => void;
    onRemove: () => void;
    setSystem: (index: number, change: Partial<SystemDraft>) => void;
    picked: (fields: string[]) => void;
    /** undefined while it loads, null when it cannot be read. */
    network: NetworkView | null | undefined;
    formId: string;
  },
) {
  const { draft, errors, set, system, index, handle, shown, setSystem, picked, network } = props;
  const count = draft.systems.length;
  const first = draft.systems[0];
  const ssh = usesSsh(draft) && !isPhoneOs(system.os);
  const { typed, field } = fieldProps(errors);
  const at = (name: string) => systemField(name, index, count);
  const name = nameOf(system);
  const body = `${props.formId}-${system.key}`;

  const tailscale: Suggestion[] =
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
        setSystem(index, { address: machine.address });
        set({ name: draft.name.trim() ? draft.name : machine.address });
        picked([systemField(FIELD.address, index, count), FIELD.name]);
      },
    })) ?? [];

  return (
    <div id={boxId(system)} tabIndex={-1} className="min-w-0 rounded-card border border-border bg-surface">
      {/* The whole bar collapses the box, the name is its button for the keyboard. */}
      <div
        className={cx(
          'relative flex min-h-11 cursor-pointer items-center gap-x-2 bg-inset px-3 py-1',
          shown ? 'rounded-t-card border-b border-border' : 'rounded-card',
        )}
        onClick={(event) => event.target === event.currentTarget && props.onToggle()}
      >
        {handle}
        <h3 className="min-w-0">
          <button
            type="button"
            aria-expanded={shown}
            aria-controls={body}
            onClick={props.onToggle}
            className="flex min-h-control max-w-full items-center gap-2 rounded-control text-body font-heavy [&_svg]:shrink-0"
          >
            <CaretRightIcon
              aria-hidden
              className={cx('size-3.5 text-muted transition-transform', shown && 'rotate-90')}
            />
            {/* Room for the longest system word, so the chip after it stays put. */}
            <span className="flex max-w-64 min-w-24 items-center gap-2">
              <span aria-hidden className="contents [&_svg]:size-4.25">
                {OS_LOGOS[system.os]}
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
            onClick={props.onRemove}
          >
            Remove
          </Button>
        )}
      </div>
      <div id={body} hidden={!shown}>
        <div className={cx(fieldGrid, 'p-3.5')}>
          <TextField
            {...field(`label ${index}`, system.label, (value) => setSystem(index, { label: value }))}
            label="Name of this system"
            placeholder={OS[system.os]}
          />
          <SelectField
            {...typed(at(FIELD.os), system.os, (os) => {
              setSystem(index, { os: os as SystemDraft['os'] });
              picked([at(FIELD.os)]);
            })}
            label={FIELD.os}
            placeholder="Choose a system…"
            // The kind of machine, not the brand.
            options={SYSTEM_OS.map((os) => ({
              value: os,
              label: OS[os],
              icon: isPhoneOs(os) ? <DeviceMobileIcon /> : <DesktopIcon />,
            }))}
          />
          <AutocompleteField
            {...exact}
            {...typed(at(FIELD.address), system.address, (address) => setSystem(index, { address }))}
            label={FIELD.address}
            required
            placeholder="tower or 192.0.2.10"
            className="col-span-full"
            listLabel={at(FIELD.address)}
            items={tailscale}
          />
          {ssh && (
            <>
              <TextField
                {...exact}
                {...field(at(FIELD.sshUser), system.sshUser, (value) => setSystem(index, { sshUser: value }))}
                label={FIELD.sshUser}
                required={draft.off === 'ssh' && count === 1}
                placeholder="me"
              />
              <TextField
                {...field(at(FIELD.sshPort), system.sshPort, (value) => setSystem(index, { sshPort: value }))}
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
              {...field(at(FIELD.bootEntry), system.bootEntry, (value) => setSystem(index, { bootEntry: value }))}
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
}
