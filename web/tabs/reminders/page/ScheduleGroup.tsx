// The "When to send" group of the reminder page: the three ways to repeat, and the time.
import { AutocompleteField } from '@/web/components/Autocomplete.tsx';
import { TextField, TimeField } from '@/web/components/Field.tsx';
import { fieldGrid, Group } from '@/web/components/FormPage.tsx';
import { Segmented } from '@/web/components/Segmented.tsx';
import { WeekdayPicker } from '@/web/components/WeekdayPicker.tsx';
import { cx } from '@/web/functions/cx.ts';
import type { Draft } from './draft.ts';
import { MonthDayPicker } from './MonthDayPicker.tsx';

const KINDS = [
  { value: 'weekdays', label: 'Weekdays' },
  { value: 'everyNDays', label: 'N days' },
  { value: 'monthly', label: 'Monthly' },
] as const;

/** The usual counts of "every N days"; any other whole number can be typed. */
const DAY_COUNTS = ['2', '3', '5', '7', '10', '14', '15', '20', '30'];

export function ScheduleGroup(props: {
  draft: Draft;
  set: (change: Partial<Draft>) => void;
  /** Why saving refused a field, by the field's name. */
  fieldError: (field: string) => string | undefined;
  /** A pick from the number list or of a day of the month tells the form nothing by itself. */
  picked: () => void;
  /** When a saved reminder is sent next, under its fields. */
  next?: string;
}) {
  const { draft, set, fieldError, picked } = props;
  // Weekdays and days of the month are both refused as "days".
  const monthError = draft.kind === 'monthly' ? fieldError('days') : undefined;

  return (
    <Group id="schedule" title="When to send" help="How often it repeats and at what time.">
      <div className={fieldGrid}>
        <div className="col-span-full">
          <Segmented label="Repeats" options={KINDS} value={draft.kind} onChange={(kind) => set({ kind })} />
        </div>
        {/* The three kinds share one cell, as tall as the tallest, so that choosing another
            moves nothing. */}
        <div className="col-span-full grid *:col-start-1 *:row-start-1 *:min-w-0">
          <div className={cx(draft.kind !== 'weekdays' && 'invisible')}>
            <WeekdayPicker
              label="Days"
              required
              value={draft.days}
              onChange={(days) => set({ days })}
              error={draft.kind === 'weekdays' ? fieldError('days') : undefined}
            />
          </div>
          {/* Side by side on a phone too: stacked, they would make the cell twice as tall. */}
          <div className={cx('grid grid-cols-2 items-start gap-x-4', draft.kind !== 'everyNDays' && 'invisible')}>
            <AutocompleteField
              label="Every (days)"
              required
              placeholder="For example 3"
              inputMode="numeric"
              listLabel="Number of days"
              pickLabel="Pick a number of days"
              columns={3}
              items={DAY_COUNTS.map((n) => ({
                value: n,
                words: [],
                onSelect: () => {
                  picked();
                  set({ n });
                },
              }))}
              value={draft.n}
              onValueChange={(n) => set({ n })}
              error={fieldError('n')}
            />
            <TextField
              label="Start date"
              required
              type="date"
              placeholder="YYYY-MM-DD"
              value={draft.startDate}
              onChange={(event) => set({ startDate: event.target.value })}
              error={fieldError('startDate')}
            />
          </div>
          <div className={cx(draft.kind !== 'monthly' && 'invisible')}>
            {/* The explanation stands beside the label and the input, no taller than both, so
                the three kinds stay one height. In a narrow group it goes under the input and
                takes no room while another kind is chosen. */}
            <MonthDayPicker
              className="@min-[28rem]:grid @min-[28rem]:grid-cols-[11rem_minmax(0,1fr)] @min-[28rem]:grid-rows-[auto_1fr] @min-[28rem]:gap-x-4 @min-[48rem]:grid-cols-2 @min-[28rem]:[&>button]:col-start-1 @min-[28rem]:[&>label]:col-start-1"
              noteClassName={cx(
                'max-w-[58ch] leading-4.5 @min-[28rem]:col-start-2 @min-[28rem]:mt-0! @min-[28rem]:self-center',
                // A refusal is one line, level with the input.
                monthError ? '@min-[28rem]:row-start-2' : '@min-[28rem]:row-span-2 @min-[28rem]:row-start-1',
                draft.kind !== 'monthly' && 'hidden',
              )}
              label="Days of the month"
              required
              hint="Days 29, 30 and 31 do not exist in every month. In a shorter month the reminder goes out on that month's last day: day 31 is sent on 30 April and on 28 February (29 in a leap year)."
              placeholder="For example 1, 15"
              value={draft.monthDays}
              onChange={(monthDays) => {
                picked();
                set({ monthDays });
              }}
              error={monthError}
            />
          </div>
        </div>
        <TimeField
          label="Time"
          required
          value={draft.time}
          onChange={(event) => set({ time: event.target.value })}
          error={fieldError('time')}
        />
      </div>
      {props.next && <p className="mt-2.5 text-small text-muted tabular-nums">{props.next}</p>}
    </Group>
  );
}
