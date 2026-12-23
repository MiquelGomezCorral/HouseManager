// The last group of the device page: hardware and notes, closed at first.
import { TextAreaField, TextField } from '@/web/components/Field.tsx';
import { fieldGrid, Group } from '@/web/components/FormPage.tsx';
import { fieldProps, type FormProps } from './fields.ts';

const HARDWARE = [
  ['cpu', 'CPU', '8 cores'],
  ['ram', 'RAM', '32 GB'],
  ['gpu', 'GPU', 'Built in'],
  ['disks', 'Disks', '1 TB SSD'],
] as const;

export function MoreGroup({ draft, errors, set }: FormProps) {
  const { field } = fieldProps(errors);
  const summary =
    [...HARDWARE.map(([part]) => draft.hardware[part].trim()), draft.note.trim() && 'notes']
      .filter(Boolean)
      .join(' · ') || 'Nothing added';

  return (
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
  );
}
