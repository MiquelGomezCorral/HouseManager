// The page of a new reminder and of a saved one.
import { BellIcon } from '@phosphor-icons/react/Bell';
import { CalendarBlankIcon } from '@phosphor-icons/react/CalendarBlank';
import { PaperPlaneTiltIcon } from '@phosphor-icons/react/PaperPlaneTilt';
import { TrashIcon } from '@phosphor-icons/react/Trash';
import { type FormEvent, useEffect, useId, useRef, useState } from 'react';
import type { NotionView, ReminderSchedule, ReminderView } from '@/server/reminders-types.ts';
import { type RequestError, send, useBackOnline } from '@/web/functions/api.ts';
import { closePage } from '@/web/functions/useRoute.ts';
import { AutocompleteField } from '@/web/components/Autocomplete.tsx';
import { ConfirmDialog } from '@/web/components/ConfirmDialog.tsx';
import { cx } from '@/web/functions/cx.ts';
import { TextAreaField, TextField, TimeField } from '@/web/components/Field.tsx';
import { fieldGrid, FormPage, Group, type PageSection } from '@/web/components/FormPage.tsx';
import { Segmented } from '@/web/components/Segmented.tsx';
import { useDiscard } from '@/web/functions/useDiscard.ts';
import { WeekdayPicker } from '@/web/components/WeekdayPicker.tsx';
import { LastResult, useSendNow } from './LastResult.tsx';
import { PageField } from './PageField.tsx';
import { dayOf, whenWords } from './words.ts';

const KINDS = [
  { value: 'weekdays', label: 'Weekdays' },
  { value: 'everyNDays', label: 'N days' },
  { value: 'monthly', label: 'Monthly' },
] as const;

/** The usual counts of "every N days"; any other whole number can be typed. */
const DAY_COUNTS = ['2', '3', '5', '7', '10', '14', '15', '20', '30'];

// The server's refusals that belong to a field, by their code.
const FIELDS = ['name', 'message', 'days', 'n', 'startDate', 'day', 'time'];
const PAGE_FAULTS = ['page', 'not_shared', 'archived', 'refused'];

type Draft = {
  name: string;
  page: string;
  message: string;
  kind: ReminderSchedule['kind'];
  days: number[];
  n: string;
  startDate: string;
  day: string;
  time: string;
};

function draftOf(reminder: ReminderView | undefined, today: string): Draft {
  const schedule = reminder?.schedule;
  return {
    name: reminder?.name ?? '',
    page: reminder?.pageUrl ?? '',
    message: reminder?.message ?? '',
    kind: schedule?.kind ?? 'weekdays',
    days: schedule?.kind === 'weekdays' ? schedule.days : [],
    n: schedule?.kind === 'everyNDays' ? String(schedule.n) : '',
    startDate: schedule?.kind === 'everyNDays' ? schedule.startDate : today,
    day: schedule?.kind === 'monthly' ? String(schedule.day) : '',
    time: schedule?.time ?? '09:00',
  };
}

function scheduleOf({ kind, days, n, startDate, day, time }: Draft): ReminderSchedule {
  if (kind === 'weekdays') return { kind, days, time };
  if (kind === 'everyNDays') return { kind, n: Number(n), startDate, time };
  return { kind, day: Number(day), time };
}

/** Mounted while open, so each opening starts clean. Without a reminder it makes a new one. */
export function ReminderPage(props: {
  reminder?: ReminderView;
  notion: NotionView;
  now: Date;
  unreachable: boolean;
}) {
  const saved = props.reminder;
  const [initial] = useState(() => draftOf(saved, dayOf(props.now)));
  const [draft, setDraft] = useState(initial);
  const [busy, setBusy] = useState<'save' | 'delete'>();
  const [failure, setFailure] = useState<RequestError>();
  const [confirming, setConfirming] = useState(false);
  // Where the list puts the focus: this reminder's "Manage", else "New reminder".
  const back = saved ? `a[href="#/reminders/${saved.id}"]` : '[data-primary]';
  const discard = useDiscard(() => closePage('#/reminders', back));
  const form = useRef<HTMLFormElement>(null);
  const formId = useId();
  const sendNow = useSendNow(saved, props.unreachable);
  useBackOnline(props.unreachable, setFailure);

  const set = (change: Partial<Draft>) => {
    setDraft((before) => ({ ...before, ...change }));
  };
  const canSend = props.notion.connected && props.notion.notifyUserId !== '';
  const dirty = JSON.stringify(draft) !== JSON.stringify(initial);
  // A form typed back to what is saved has nothing to lose.
  useEffect(() => {
    if (!dirty) discard.clean();
  });
  // The question and the form each show only their own refusal.
  const ask = (on: boolean) => {
    setFailure(undefined);
    setConfirming(on);
  };

  // A refused field gets the focus, and its words come into view with it.
  useEffect(() => {
    if (!failure || ![...FIELDS, ...PAGE_FAULTS].includes(failure.code ?? '')) return;
    const input = form.current?.querySelector<HTMLElement>(
      '[aria-invalid="true"], fieldset[aria-describedby] input',
    );
    input?.focus();
    (input?.closest('fieldset') ?? input?.parentElement)?.scrollIntoView({ block: 'nearest' });
  }, [failure]);

  async function request(kind: 'save' | 'delete', action: () => Promise<unknown>, focus: string) {
    if (busy) return;
    setBusy(kind);
    setFailure(undefined);
    try {
      await action();
      closePage('#/reminders', focus);
    } catch (error) {
      setFailure(error as RequestError);
      setBusy(undefined);
    }
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    const { name, message } = draft;
    // An untouched page is not sent, so the rest saves while Notion cannot be reached.
    const page = saved && draft.page === initial.page ? undefined : draft.page;
    const body = { name, message, page, schedule: scheduleOf(draft) };
    void request(
      'save',
      () => (saved ? send('PUT', `/api/reminders/${saved.id}`, body) : send('POST', '/api/reminders', body)),
      back,
    );
  }

  /** The server says when; a changed schedule gets its date once it is saved. */
  function nextWords(reminder: ReminderView): string {
    if (!reminder.enabled) {
      return 'Switched off: nothing is sent.';
    }
    if (JSON.stringify(scheduleOf(draft)) !== JSON.stringify(scheduleOf(initial))) {
      return 'Next send: shown after saving.';
    }
    if (!reminder.next) {
      return 'Next send: none.';
    }
    return `Next send: ${whenWords(reminder.next, props.now)}${canSend ? '' : ', once set up'}.`;
  }

  const code = failure?.code ?? '';
  const fieldError = (field: string) => (code === field ? failure?.message : undefined);
  const pageError = PAGE_FAULTS.includes(code) ? failure?.message : undefined;
  const footerError =
    confirming || FIELDS.includes(code) || PAGE_FAULTS.includes(code) ? undefined : failure?.message;

  // What saving cannot unblock comes first.
  const blocked = !props.notion.connected
    ? 'Connect to Notion to send.'
    : !canSend
      ? 'Choose who to notify first.'
      : dirty
        ? 'Save your changes first.'
        : undefined;

  const sections: PageSection[] = [
    { id: 'reminder', label: 'What to send', icon: <BellIcon /> },
    { id: 'schedule', label: 'When to send', icon: <CalendarBlankIcon /> },
    ...(saved ? [{ id: 'last', label: 'Last result', icon: <PaperPlaneTiltIcon /> }] : []),
  ];

  return (
    <form
      id={formId}
      ref={form}
      noValidate
      onSubmit={submit}
      onChange={() => {
        discard.edited();
        setFailure(undefined);
      }}
    >
      <FormPage
        eyebrow={saved ? 'Edit reminder' : 'Add reminder'}
        title={draft.name.trim() || 'New reminder'}
        sections={sections}
        actions={
          saved && [
            {
              label: 'Send now',
              icon: <PaperPlaneTiltIcon />,
              disabled: Boolean(blocked) || sendNow.running,
              note: blocked,
              onSelect: () => {
                document.getElementById('last')!.scrollIntoView({ block: 'nearest' });
                void sendNow.send();
              },
            },
            {
              label: 'Delete',
              icon: <TrashIcon />,
              danger: true,
              disabled: busy === 'save',
              onSelect: () => ask(true),
            },
          ]
        }
        error={footerError}
        formId={formId}
        discard={discard}
        saving={busy === 'save'}
        busy={Boolean(busy)}
      >
        <Group id="reminder" title="What to send" help="The Notion page and the message you get there.">
          <div className={fieldGrid}>
            <TextField
              label="Name"
              required
              placeholder="Water the fern…"
              autoComplete="off"
              value={draft.name}
              onChange={(event) => set({ name: event.target.value })}
              error={fieldError('name')}
              data-autofocus={saved ? undefined : true}
            />
            <PageField
              value={draft.page}
              onChange={(page) => set({ page })}
              connected={props.notion.connected}
              saved={saved && { pageId: saved.pageId, title: saved.pageTitle }}
              error={pageError}
              unreachable={props.unreachable}
            />
            <TextAreaField
              label="Message Notion will show"
              required
              placeholder="The fern needs water…"
              rows={3}
              value={draft.message}
              onChange={(event) => set({ message: event.target.value })}
              error={fieldError('message')}
              className="col-span-full"
            />
          </div>
        </Group>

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
                  error={fieldError('days')}
                />
              </div>
              {/* Side by side on a phone too: stacked, they would make the cell twice as tall. */}
              <div
                className={cx('grid grid-cols-2 items-start gap-x-4', draft.kind !== 'everyNDays' && 'invisible')}
              >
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
                    // A pick is typing, too, and tells the form nothing by itself.
                    onSelect: () => {
                      discard.edited();
                      setFailure(undefined);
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
                <TextField
                  className="@min-[28rem]:grid @min-[28rem]:grid-cols-[8rem_minmax(0,1fr)] @min-[28rem]:grid-rows-[auto_1fr] @min-[28rem]:gap-x-4 @min-[48rem]:grid-cols-2 @min-[28rem]:[&>input]:col-start-1 @min-[28rem]:[&>label]:col-start-1"
                  noteClassName={cx(
                    'max-w-[58ch] leading-4.5 @min-[28rem]:col-start-2 @min-[28rem]:mt-0! @min-[28rem]:self-center',
                    // A refusal is one line, level with the input.
                    fieldError('day')
                      ? '@min-[28rem]:row-start-2'
                      : '@min-[28rem]:row-span-2 @min-[28rem]:row-start-1',
                    draft.kind !== 'monthly' && 'hidden',
                  )}
                  label="Day of the month"
                  required
                  hint="Days 29, 30 and 31 do not exist in every month. In a shorter month the reminder goes out on that month's last day: day 31 is sent on 30 April and on 28 February (29 in a leap year)."
                  placeholder="For example 15"
                  inputMode="numeric"
                  value={draft.day}
                  onChange={(event) => set({ day: event.target.value })}
                  error={fieldError('day')}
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
          {saved && <p className="mt-2.5 text-small text-muted tabular-nums">{nextWords(saved)}</p>}
        </Group>

        {saved && (
          <Group id="last" title="Last result">
            <LastResult
              reminder={saved}
              now={props.now}
              running={sendNow.running}
              refusal={sendNow.refusal}
              blocked={blocked}
            />
          </Group>
        )}
      </FormPage>

      {confirming && (
        <ConfirmDialog
          title={`Delete ${saved!.name}?`}
          verb="Delete reminder"
          icon={<TrashIcon />}
          busy={busy === 'delete'}
          error={failure?.message}
          onConfirm={() =>
            void request('delete', () => send('DELETE', `/api/reminders/${saved!.id}`), '[data-primary]')
          }
          onClose={() => {
            if (!busy) ask(false);
          }}
        >
          <p>It stops being sent. A line it already added to the page is still removed later.</p>
        </ConfirmDialog>
      )}
    </form>
  );
}
