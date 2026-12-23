// The two-column "Form 2" dialog and a confirmation, built from kit parts.
import { PlusIcon } from '@phosphor-icons/react/Plus';
import { type FormEvent, useEffect, useState } from 'react';
import { Button } from '../../ui/Button.tsx';
import { ConfirmDialog } from '../../ui/ConfirmDialog.tsx';
import { Dialog } from '../../ui/Dialog.tsx';
import { SelectField, TextAreaField, TextField } from '../../ui/Field.tsx';
import { FormGroup } from '../../ui/FormGroup.tsx';
import { Segmented } from '../../ui/Segmented.tsx';
import { useDiscard } from '../../ui/useDiscard.ts';
import { Demo, Line } from './Demo.tsx';

const KINDS = [
  { value: 'pc', label: 'PC' },
  { value: 'server', label: 'Server' },
  { value: 'nas', label: 'NAS' },
  { value: 'laptop', label: 'Laptop' },
  { value: 'pi', label: 'Raspberry Pi' },
  { value: 'other', label: 'Other' },
];
const ON = [
  { value: 'none', label: 'Nothing' },
  { value: 'wol', label: 'Wake-on-LAN packet' },
  { value: 'script', label: 'Script…' },
];
const OFF = [
  { value: 'none', label: 'Nothing' },
  { value: 'ssh', label: 'Shutdown over SSH' },
  { value: 'script', label: 'Script…' },
];
const SCRIPTS = [{ value: 'example', label: 'example-wake-on-lan.mjs' }];

type Errors = { name?: string; address?: string; mac?: string };

/** Mounted while open, so each opening starts clean. */
function DeviceForm({ refusal, onClose }: { refusal?: string; onClose: () => void }) {
  const [on, setOn] = useState('wol');
  const [off, setOff] = useState('ssh');
  const [os, setOs] = useState<'linux' | 'windows'>('linux');
  const [errors, setErrors] = useState<Errors>({});
  const [saving, setSaving] = useState(false);
  const discard = useDiscard(onClose);

  // Stands in for the request of a real form, to show the busy state.
  useEffect(() => {
    if (!saving) return;
    const timer = window.setTimeout(onClose, 1500);
    return () => window.clearTimeout(timer);
  }, [saving, onClose]);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (discard.asking) discard.edited();
    const form = event.currentTarget;
    const data = new FormData(form);
    const next: Errors = {
      name: data.get('name') ? undefined : 'Enter a name.',
      address: data.get('address') ? undefined : 'Enter a Tailscale name or an IP address.',
      mac: on !== 'wol' || data.get('mac') ? undefined : 'Enter a MAC address.',
    };
    setErrors(next);
    const invalid = (['name', 'address', 'mac'] as const).find((field) => next[field]);
    if (invalid) (form.elements.namedItem(invalid) as HTMLInputElement).focus();
    else setSaving(true);
  }

  return (
    <Dialog
      onClose={discard.leave}
      title="Add device"
      wide
      // An old refusal goes while the next try runs.
      error={saving ? undefined : refusal}
      note={discard.asking ? 'Unsaved changes. Press Discard to lose them.' : undefined}
      footer={
        <>
          <Button variant="quiet" size="lg" onClick={discard.leave}>
            {discard.asking ? 'Discard' : 'Cancel'}
          </Button>
          <Button variant="primary" size="lg" type="submit" form="kit-device" busy={saving}>
            {saving ? 'Adding…' : 'Add device'}
          </Button>
        </>
      }
    >
      <form
        id="kit-device"
        noValidate
        onSubmit={submit}
        // onChange, not onInput: a redraw on "input" would put a select back before it changes.
        onChange={(event) => {
          discard.edited();
          const { name } = event.target as Element as HTMLInputElement;
          setErrors((before) => ({ ...before, [name]: undefined }));
        }}
      >
        <FormGroup legend="Device">
          <TextField name="name" label="Name" tag="required" placeholder="tower" error={errors.name} data-autofocus />
          <SelectField label="Kind" placeholder="Choose a kind…" options={KINDS} />
        </FormGroup>
        <FormGroup legend="Network">
          <SelectField
            label="Pick from the network"
            placeholder="Choose a device…"
            options={[{ value: 'tower', label: 'tower · 192.0.2.10' }]}
            className="col-span-full"
          />
          <TextField
            name="address"
            label="Tailscale name or IP"
            tag="required"
            placeholder="tower or 192.0.2.10"
            error={errors.address}
            className="col-span-full"
          />
          <TextField label="LAN IP" tag="optional" placeholder="192.0.2.20" />
          <TextField
            name="mac"
            label="MAC address"
            tag={on === 'wol' ? 'required' : 'optional'}
            placeholder="02:00:00:00:00:01"
            hint="Needed for Wake-on-LAN"
            error={errors.mac}
          />
        </FormGroup>
        <FormGroup legend="Power">
          <div className="grid gap-2.5">
            <SelectField
              label="Turn on with"
              placeholder="Choose…"
              options={ON}
              value={on}
              onChange={(e) => {
                setOn(e.target.value);
                setErrors((before) => ({ ...before, mac: undefined }));
              }}
            />
            {on === 'script' && (
              <SelectField
                label="Turn-on script"
                tag="required"
                placeholder="Choose a script…"
                options={SCRIPTS}
                hint="Scripts live in the power-scripts folder"
              />
            )}
          </div>
          <div className="grid gap-2.5">
            <SelectField label="Turn off with" placeholder="Choose…" options={OFF} value={off} onChange={(e) => setOff(e.target.value)} />
            {off === 'script' && (
              <SelectField
                label="Turn-off script"
                tag="required"
                placeholder="Choose a script…"
                options={SCRIPTS}
                hint="Scripts live in the power-scripts folder"
              />
            )}
            {off === 'ssh' && (
              <>
                <Segmented
                  label="System"
                  options={[
                    { value: 'linux', label: 'Linux' },
                    { value: 'windows', label: 'Windows' },
                  ]}
                  value={os}
                  onChange={setOs}
                />
                <div className="grid grid-cols-[minmax(0,1fr)_6rem] gap-2">
                  <TextField label="SSH user" tag="required" placeholder="me" />
                  <TextField label="SSH port" inputMode="numeric" placeholder="22" />
                </div>
              </>
            )}
          </div>
          {off === 'ssh' && (
            <div className="col-span-full">
              <Button variant="ghost" icon={<PlusIcon />}>
                Add another system (dual boot)
              </Button>
            </div>
          )}
        </FormGroup>
        <FormGroup legend="Notes">
          <TextAreaField label="Notes" tag="optional" placeholder="Hardware, where it is, anything useful" className="col-span-full" />
        </FormGroup>
      </form>
    </Dialog>
  );
}

function TurnOffConfirm({ onClose }: { onClose: () => void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();

  // Stands in for a request that fails, to show the busy and the error state.
  useEffect(() => {
    if (!busy) return;
    const timer = window.setTimeout(() => {
      setBusy(false);
      setError('tower did not turn off: SSH refused the key.');
    }, 1500);
    return () => window.clearTimeout(timer);
  }, [busy]);

  return (
    <ConfirmDialog
      title="Turn off tower?"
      verb="Turn off"
      busy={busy}
      error={error}
      onConfirm={() => {
        setError(undefined);
        setBusy(true);
      }}
      onClose={onClose}
    >
      <p>It will shut down now. Unsaved work on it is lost.</p>
    </ConfirmDialog>
  );
}

export function ExampleDialogs() {
  const [dialog, setDialog] = useState<'form' | 'refused' | 'confirm' | null>(null);
  const close = () => setDialog(null);
  return (
    <Demo title="Dialogs">
      <Line>
        <Button variant="primary" icon={<PlusIcon />} onClick={() => setDialog('form')}>
          Open the device form
        </Button>
        <Button onClick={() => setDialog('refused')}>Open a form the server refused</Button>
        <Button onClick={() => setDialog('confirm')}>Open a confirmation</Button>
      </Line>
      {dialog === 'form' && <DeviceForm onClose={close} />}
      {dialog === 'refused' && (
        <DeviceForm refusal="The server could not save: the data folder is read-only." onClose={close} />
      )}
      {dialog === 'confirm' && <TurnOffConfirm onClose={close} />}
    </Demo>
  );
}
