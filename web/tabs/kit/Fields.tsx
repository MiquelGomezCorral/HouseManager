// Inputs, switches, segmented controls and weekday pickers in their states.
import { useState } from 'react';
import { SelectField, TextAreaField, TextField, TimeField } from '../../ui/Field.tsx';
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
  { value: 'linux', label: 'Linux' },
  { value: 'windows', label: 'Windows' },
] as const;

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

export function Fields() {
  const [system, setSystem] = useState<'linux' | 'windows'>('linux');
  const [days, setDays] = useState([1, 2, 3, 4, 5]);
  const [none, setNone] = useState<number[]>([]);

  return (
    <>
      <Demo title="Text fields">
        <div className={grid}>
          <TextField label="Default" placeholder="tower…" />
          <TextField label="With a hint" tag="optional" placeholder="02:00:00:00:00:01…" hint="Needed for Wake-on-LAN" />
          <TextField label="With an error" tag="required" placeholder="tower…" error="Enter a name." />
          <TextField label="Disabled" placeholder="tower…" disabled />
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
