// Inputs, switches, segmented controls, weekday pickers and form page groups in their states.
import { CaretDownIcon } from '@phosphor-icons/react/CaretDown';
import { LinuxLogoIcon } from '@phosphor-icons/react/LinuxLogo';
import { WindowsLogoIcon } from '@phosphor-icons/react/WindowsLogo';
import { useRef, useState } from 'react';
import { SelectField, TextAreaField, TextField, TimeField } from '../../ui/Field.tsx';
import { fieldGrid, Group } from '../../ui/FormPage.tsx';
import { MenuButton } from '../../ui/MenuButton.tsx';
import { Segmented } from '../../ui/Segmented.tsx';
import { Switch } from '../../ui/Switch.tsx';
import { WeekdayPicker } from '../../ui/WeekdayPicker.tsx';
import { Demo, Line } from './Demo.tsx';

const KINDS = [
  { value: 'pc', label: 'PC' },
  { value: 'server', label: 'Server' },
  { value: 'nas', label: 'NAS' },
];
const SYSTEMS = [
  { value: 'linux', label: 'Linux', icon: <LinuxLogoIcon /> },
  { value: 'windows', label: 'Windows', icon: <WindowsLogoIcon /> },
] as const;
const MACHINES = Array.from({ length: 40 }, (_, index) => ({
  label: `machine-${index + 1}`,
  hint: `192.0.2.${index + 1}`,
  onSelect: () => {},
}));

const grid = 'grid grid-cols-2 items-start gap-x-3.5 gap-y-2.5 max-sm:grid-cols-1';

function SwitchExample(props: { text: string; initial?: boolean; disabled?: boolean; busy?: boolean }) {
  const [on, setOn] = useState(props.initial ?? false);
  return (
    <span className="me-3 flex items-center gap-2 text-small">
      <Switch
        label={props.text}
        checked={on}
        disabled={props.disabled}
        busy={props.busy}
        onChange={(event) => setOn(event.target.checked)}
      />
      {props.text}
    </span>
  );
}

function FieldWithList() {
  const box = useRef<HTMLSpanElement>(null);
  return (
    <TextField
      label="With a list to pick from"
      placeholder="tower…"
      boxRef={box}
      after={
        <MenuButton
          variant="plain"
          aria-label="Pick a machine"
          icon={<CaretDownIcon />}
          className="absolute! inset-y-0 end-0"
          menuLabel="Machines"
          anchor={box}
          fit
          items={MACHINES}
        />
      }
    />
  );
}

export function Fields() {
  const [system, setSystem] = useState<'linux' | 'windows'>('linux');
  const [days, setDays] = useState([1, 2, 3, 4, 5]);
  const [none, setNone] = useState<number[]>([]);

  return (
    <>
      <Demo title="Text fields">
        <div className={grid}>
          <TextField label="Default" placeholder="tower…" />
          <TextField label="With a hint" placeholder="02:00:00:00:00:01…" hint="Needed for Wake-on-LAN" />
          <TextField label="Required, with an error" required placeholder="tower…" error="Enter a name." />
          <TextField label="Disabled" placeholder="tower…" disabled />
          <FieldWithList />
          <TextField
            label="Long value"
            placeholder="tower…"
            defaultValue="a-very-long-host-name-that-does-not-fit-in-the-field.example.invalid"
          />
        </div>
      </Demo>

      <Demo title="Selects and text areas">
        <div className={grid}>
          <SelectField label="Nothing chosen" placeholder="Choose a kind…" options={KINDS} />
          <SelectField label="Chosen" placeholder="Choose a kind…" options={KINDS} defaultValue="nas" />
          <SelectField label="With an error" placeholder="Choose a kind…" options={KINDS} error="Choose a kind." />
          <SelectField label="Disabled" placeholder="Choose a kind…" options={KINDS} disabled />
          <SelectField label="With a hint" placeholder="Choose a kind…" options={KINDS} hint="Sets the icon in the list." />
          <TextAreaField label="With a hint" placeholder="Hardware, where it is…" hint="Shown when the row is open." />
          <TextAreaField label="Default" placeholder="Hardware, where it is…" />
          <TextAreaField label="With an error" placeholder="Hardware, where it is…" error="Too long." />
          <TextAreaField label="Disabled" placeholder="Hardware, where it is…" disabled />
          <TextAreaField
            label="Long text"
            placeholder="Hardware, where it is…"
            defaultValue={'A long note.\n'.repeat(5)}
          />
        </div>
      </Demo>

      <Demo title="Time inputs">
        <div className={grid}>
          <TimeField label="Default" defaultValue="08:00" />
          <TimeField label="Empty" />
          <TimeField label="With an error" error="Enter a time." />
          <TimeField label="Disabled" defaultValue="23:30" disabled />
        </div>
      </Demo>

      <Demo title="Switches">
        <Line>
          <SwitchExample text="Off" />
          <SwitchExample text="On" initial />
          <SwitchExample text="Disabled off" disabled />
          <SwitchExample text="Disabled on" initial disabled />
          <SwitchExample text="Busy on" initial busy />
          <SwitchExample text="Busy off" busy />
        </Line>
      </Demo>

      <Demo title="Segmented controls">
        <div className={grid}>
          <Segmented label="Default" options={SYSTEMS} value={system} onChange={setSystem} />
          <Segmented label="Disabled" options={SYSTEMS} value="linux" onChange={setSystem} disabled />
          <Segmented label="With an error" options={SYSTEMS} value={system} onChange={setSystem} error="Choose a system." />
          <Segmented
            label="Long labels"
            options={[
              { value: 'a', label: 'Ubuntu 26.04 with a long label' },
              { value: 'b', label: 'Windows' },
            ]}
            value="a"
            onChange={() => {}}
          />
        </div>
      </Demo>

      {/* The whole page, with its index and footer, is at #/devices/new. */}
      <Demo title="Form page groups">
        <Group id="kit-group" title="Group" help="A line that says what the group needs.">
          <div className={fieldGrid}>
            <TextField label="Name" required placeholder="tower…" />
            <TextField label="LAN IP" placeholder="192.0.2.20…" />
          </div>
        </Group>
        <Group id="kit-closed" title="Closed group" summary="8 cores · 32 GB · notes">
          <p className="text-small">Body of the group.</p>
        </Group>
      </Demo>

      <Demo title="Weekday pickers">
        <div className={grid}>
          <WeekdayPicker label="Days" value={days} onChange={setDays} />
          <WeekdayPicker label="Every day" value={[1, 2, 3, 4, 5, 6, 7]} onChange={() => {}} />
          <WeekdayPicker label="None chosen" value={none} onChange={setNone} error={none.length ? undefined : 'Choose at least one day.'} />
          <WeekdayPicker label="Disabled" value={[6, 7]} onChange={() => {}} disabled />
        </div>
      </Demo>
    </>
  );
}
