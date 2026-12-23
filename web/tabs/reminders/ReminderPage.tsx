// The page of a new reminder and of a saved one.
import { BellIcon } from '@phosphor-icons/react/Bell';
import { CalendarBlankIcon } from '@phosphor-icons/react/CalendarBlank';
import { PaperPlaneTiltIcon } from '@phosphor-icons/react/PaperPlaneTilt';
import { TrashIcon } from '@phosphor-icons/react/Trash';
import { type FormEvent, useEffect, useId, useRef, useState } from 'react';
import type { NotionView, ReminderSchedule, ReminderView } from '../../../server/reminders-types.ts';
import { type RequestError, send, useBackOnline } from '../../api.ts';
import { closePage } from '../../app/useRoute.ts';
import { ConfirmDialog } from '../../ui/ConfirmDialog.tsx';
import { cx } from '../../ui/cx.ts';
import { TextAreaField, TextField, TimeField } from '../../ui/Field.tsx';
import { fieldGrid, footerButtons, FormPage, Group, type PageSection } from '../../ui/FormPage.tsx';
import { Segmented } from '../../ui/Segmented.tsx';
import { useDiscard } from '../../ui/useDiscard.ts';
import { WeekdayPicker } from '../../ui/WeekdayPicker.tsx';
import { LastResult, useSendNow } from './LastResult.tsx';
import { PageField } from './PageField.tsx';
import { dayOf, whenWords } from './words.ts';

const KINDS = [
  { value: 'weekdays', label: 'Weekdays' },
  { value: 'everyNDays', label: 'N days' },
  { value: 'monthly', label: 'Monthly' },
] as const;

// The server's refusals that belong to a field, by their code.
const FIELDS = ['name', 'message', 'days', 'n', 'startDate', 'day', 'time'];
const PAGE_FAULTS = ['page', 'not_shared', 'archived', 'refused'];

type Form = {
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

function formOf(reminder: ReminderView | undefined, today: string): Form {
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

function scheduleOf({ kind, days, n, startDate, day, time }: Form): ReminderSchedule {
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
  const [initial] = useState(() => formOf(saved, dayOf(props.now)));
  const [form, setForm] = useState(initial);
  const [busy, setBusy] = useState<'save' | 'delete'>();
  const [failure, setFailure] = useState<RequestError>();
  const [confirming, setConfirming] = useState(false);
  // Where the list puts the focus: this reminder's "Manage", else "New reminder".
  const back = saved ? `a[href="#/reminders/${saved.id}"]` : '[data-primary]';
  const discard = useDiscard(() => closePage('#/reminders', back));
  const formRef = useRef<HTMLFormElement>(null);
  const formId = useId();
  const sendNow = useSendNow(saved, props.unreachable);
  useBackOnline(props.unreachable, setFailure);

  const set = (change: Partial<Form>) => setForm((before) => ({ ...before, ...change }));
  const canSend = props.notion.connected && props.notion.notifyUserId !== '';
  const dirty = JSON.stringify(form) !== JSON.stringify(initial);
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
    const input = formRef.current?.querySelector<HTMLElement>(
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
    if (discard.asking) discard.edited();
    const { name, message } = form;
    // An untouched page is not sent, so the rest saves while Notion cannot be reached.
    const page = saved && form.page === initial.page ? undefined : form.page;
    const body = { name, message, page, schedule: scheduleOf(form) };
    void request(
      'save',
      () => (saved ? send('PUT', `/api/reminders/${saved.id}`, body) : send('POST', '/api/reminders', body)),
      back,
    );
  }

  /** The server says when; a changed schedule gets its date once it is saved. */
  function nextWords(reminder: ReminderView): string {
    if (!reminder.enabled) return 'Switched off: nothing is sent.';
    if (JSON.stringify(scheduleOf(form)) !== JSON.stringify(scheduleOf(initial))) {
      return 'Next send: shown after saving.';
    }
    if (!reminder.next) return 'Next send: none.';
    return `Next send: ${whenWords(reminder.next, props.now)}${canSend ? '' : ', once set up'}.`;
  }

  const code = failure?.code ?? '';
  const fieldError = (field: string) => (code === field ? failure?.message : undefined);
  const pageError = PAGE_FAULTS.includes(code) ? failure?.message : undefined;
  const dialogError =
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
    { id: 'reminder', label: 'Reminder', icon: <BellIcon /> },
    { id: 'schedule', label: 'Schedule', icon: <CalendarBlankIcon /> },
    ...(saved ? [{ id: 'last', label: 'Last result', icon: <PaperPlaneTiltIcon /> }] : []),
  ];

  return (
    <form
      id={formId}
      ref={formRef}
      noValidate
      onSubmit={submit}
      onChange={() => {
        discard.edited();
        setFailure(undefined);
      }}
    >
      <FormPage
        eyebrow={saved ? 'Edit reminder' : 'Add reminder'}
        title={saved?.name ?? 'New reminder'}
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
        error={dialogError}
        {...footerButtons({ formId, discard, saving: busy === 'save', busy: Boolean(busy) })}
      >
        <Group id="reminder" title="Reminder">
          <div className={fieldGrid}>
            <TextField
              label="Name"
              required
              placeholder="Water the fern…"
              autoComplete="off"
              value={form.name}
              onChange={(event) => set({ name: event.target.value })}
              error={fieldError('name')}
              data-autofocus={saved ? undefined : true}
            />
            <PageField
              value={form.page}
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
              value={form.message}
              onChange={(event) => set({ message: event.target.value })}
              error={fieldError('message')}
              className="col-span-full"
            />
          </div>
        </Group>

        <Group id="schedule" title="Schedule">
          <div className={fieldGrid}>
            <div className="col-span-full">
              <Segmented label="Repeats" options={KINDS} value={form.kind} onChange={(kind) => set({ kind })} />
            </div>
            {/* The three kinds share one cell, as tall as the tallest, so that choosing another
                moves nothing. */}
            <div className="col-span-full grid *:col-start-1 *:row-start-1 *:min-w-0">
              <div className={cx(form.kind !== 'weekdays' && 'invisible')}>
                <WeekdayPicker
                  label="Days"
                  required
                  value={form.days}
                  onChange={(days) => set({ days })}
                  error={fieldError('days')}
                />
              </div>
              {/* Side by side on a phone too: stacked, they would make the cell twice as tall. */}
              <div className={cx('grid grid-cols-2 items-start gap-x-4', form.kind !== 'everyNDays' && 'invisible')}>
                <TextField
                  label="Every (days)"
                  required
                  placeholder="e.g. 3"
                  inputMode="numeric"
                  value={form.n}
                  onChange={(event) => set({ n: event.target.value })}
                  error={fieldError('n')}
                />
                <TextField
                  label="Start date"
                  required
                  type="date"
                  placeholder="YYYY-MM-DD"
                  value={form.startDate}
                  onChange={(event) => set({ startDate: event.target.value })}
                  error={fieldError('startDate')}
                />
              </div>
              <div className={cx(form.kind !== 'monthly' && 'invisible')}>
                {/* The hint stands beside the input: under it, this kind alone would be taller and
                    the others would keep an empty line. */}
                <TextField
                  className="grid grid-cols-2 items-center gap-x-4 [&>label]:col-span-full"
                  noteClassName="mt-0!"
                  label="Day of the month"
                  required
                  hint="The last day in shorter months."
                  placeholder="For example 1"
                  inputMode="numeric"
                  value={form.day}
                  onChange={(event) => set({ day: event.target.value })}
                  error={fieldError('day')}
                />
              </div>
            </div>
            <TimeField
              label="Time"
              required
              value={form.time}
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
