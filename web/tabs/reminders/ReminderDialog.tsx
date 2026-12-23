// The one dialog for a new reminder and for managing a saved one.
import { TrashIcon } from '@phosphor-icons/react/Trash';
import { type FormEvent, useEffect, useId, useRef, useState } from 'react';
import {
  MESSAGE_MAX,
  NAME_MAX,
  type NotionView,
  type ReminderSchedule,
  type ReminderView,
} from '../../../server/reminders-types.ts';
import { type RequestError, send } from '../../api.ts';
import { Button } from '../../ui/Button.tsx';
import { cx } from '../../ui/cx.ts';
import { Dialog } from '../../ui/Dialog.tsx';
import { TextAreaField, TextField, TimeField } from '../../ui/Field.tsx';
import { formGrid } from '../../ui/FormGroup.tsx';
import { Segmented } from '../../ui/Segmented.tsx';
import { useDiscard } from '../../ui/useDiscard.ts';
import { WeekdayPicker } from '../../ui/WeekdayPicker.tsx';
import { LastResult } from './LastResult.tsx';
import { PageField } from './PageField.tsx';
import { dayOf, whenWords } from './words.ts';

const KINDS = [
  { value: 'weekdays', label: 'Weekdays' },
  { value: 'everyNDays', label: 'Every N days' },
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
export function ReminderDialog(props: {
  reminder?: ReminderView;
  notion: NotionView;
  now: Date;
  onClose: () => void;
}) {
  const saved = props.reminder;
  const [initial] = useState(() => formOf(saved, dayOf(props.now)));
  const [form, setForm] = useState(initial);
  const [busy, setBusy] = useState<'save' | 'delete'>();
  const [failure, setFailure] = useState<RequestError>();
  const [confirming, setConfirming] = useState(false);
  const discard = useDiscard(props.onClose);
  const formRef = useRef<HTMLFormElement>(null);
  const keepRef = useRef<HTMLButtonElement>(null);
  const deleteRef = useRef<HTMLButtonElement>(null);
  const asked = useRef(false);
  const questionId = useId();

  const set = (change: Partial<Form>) => setForm((before) => ({ ...before, ...change }));
  const canSend = props.notion.connected && props.notion.notifyUserId !== '';
  const dirty = JSON.stringify(form) !== JSON.stringify(initial);
  // A form typed back to what is saved has nothing to lose.
  const leave = () => (dirty ? discard.leave() : props.onClose());
  // The question and the form each show only their own refusal.
  const ask = (on: boolean) => {
    setFailure(undefined);
    setConfirming(on);
  };

  useEffect(() => {
    if (!failure) return;
    formRef.current
      ?.querySelector<HTMLElement>('[aria-invalid="true"], fieldset[aria-describedby] input')
      ?.focus();
  }, [failure]);

  // The focus follows the question inside the dialog: onto the safe choice, then back.
  useEffect(() => {
    if (confirming) {
      asked.current = true;
      keepRef.current?.focus();
    } else if (asked.current) {
      deleteRef.current?.focus();
    }
  }, [confirming]);

  async function request(kind: 'save' | 'delete', action: () => Promise<unknown>) {
    if (busy) return;
    setBusy(kind);
    setFailure(undefined);
    try {
      await action();
      props.onClose();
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
    void request('save', () =>
      saved ? send('PUT', `/api/reminders/${saved.id}`, body) : send('POST', '/api/reminders', body),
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
    FIELDS.includes(code) || PAGE_FAULTS.includes(code) ? undefined : failure?.message;

  // What saving cannot unblock comes first.
  const blocked = !props.notion.connected
    ? 'Connect to Notion to send.'
    : !canSend
      ? 'Choose who to notify first.'
      : dirty
        ? 'Save your changes first.'
        : undefined;

  return (
    <Dialog
      onClose={() => {
        if (busy) return;
        if (confirming) ask(false);
        else leave();
      }}
      title={confirming ? `Delete ${saved?.name}?` : saved ? 'Manage reminder' : 'New reminder'}
      wide={!confirming}
      error={dialogError}
      note={discard.asking && !confirming ? 'Unsaved changes. Press Discard to lose them.' : undefined}
      footer={
        confirming ? (
          <>
            {/* Its own button, so that the focus on it reads the question out. */}
            <Button
              key="keep"
              ref={keepRef}
              aria-describedby={questionId}
              variant="quiet"
              size="lg"
              disabled={busy === 'delete'}
              onClick={() => ask(false)}
            >
              Cancel
            </Button>
            <Button
              variant="danger"
              size="lg"
              // The spinner takes its place, so the button keeps its width.
              icon={<TrashIcon />}
              busy={busy === 'delete'}
              onClick={() => void request('delete', () => send('DELETE', `/api/reminders/${saved!.id}`))}
            >
              Delete reminder
            </Button>
          </>
        ) : (
          <>
            {saved && (
              <Button
                ref={deleteRef}
                variant="remove"
                size="lg"
                icon={<TrashIcon />}
                disabled={busy === 'save'}
                onClick={() => ask(true)}
                className="me-auto max-sm:min-w-0"
              >
                Delete
              </Button>
            )}
            <Button
              variant="quiet"
              size="lg"
              disabled={busy === 'save'}
              onClick={leave}
              className="max-sm:min-w-0"
            >
              {discard.asking ? 'Discard' : 'Cancel'}
            </Button>
            <Button
              variant="primary"
              size="lg"
              type="submit"
              form="reminder-form"
              busy={busy === 'save'}
              className="max-sm:min-w-0"
            >
              {busy === 'save' ? 'Saving…' : saved ? 'Save' : 'Add reminder'}
            </Button>
          </>
        )
      }
    >
      {confirming && (
        <p id={questionId}>
          It stops being sent. A line it already added to the page is still removed later.
        </p>
      )}
      {/* Hidden, not unmounted, so the typed values and the looked-up page stay. */}
      <div hidden={confirming}>
        <form
          id="reminder-form"
          ref={formRef}
          noValidate
          onSubmit={submit}
          onChange={() => {
            discard.edited();
            setFailure(undefined);
          }}
          className="@container"
        >
          <div className={formGrid}>
            <TextField
              label="Name"
              placeholder="Water the fern…"
              maxLength={NAME_MAX}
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
            />
            <TextAreaField
              label="Message Notion will show"
              placeholder="The fern needs water…"
              rows={2}
              maxLength={MESSAGE_MAX}
              value={form.message}
              onChange={(event) => set({ message: event.target.value })}
              error={fieldError('message')}
              className="col-span-full"
            />
            {/* A full row: in half of one, "Every N days" is cut off. */}
            <div className="col-span-full">
              <Segmented
                label="Schedule"
                options={KINDS}
                value={form.kind}
                onChange={(kind) => set({ kind })}
              />
            </div>
            {/* The three kinds share one cell, as tall as the tallest, so that choosing another
                moves nothing. */}
            <div className="col-span-full grid *:col-start-1 *:row-start-1 *:min-w-0">
              <div className={cx(form.kind !== 'weekdays' && 'invisible')}>
                <WeekdayPicker
                  label="Days"
                  value={form.days}
                  onChange={(days) => set({ days })}
                  error={fieldError('days')}
                />
              </div>
              <div
                className={cx(
                  'grid grid-cols-2 items-start gap-x-3.5 gap-y-2.5 @max-[16rem]:grid-cols-1',
                  form.kind !== 'everyNDays' && 'invisible',
                )}
              >
                <TextField
                  label="Repeat every (days)"
                  placeholder="For example 3"
                  inputMode="numeric"
                  value={form.n}
                  onChange={(event) => set({ n: event.target.value })}
                  error={fieldError('n')}
                />
                <TextField
                  label="Start date"
                  type="date"
                  placeholder="YYYY-MM-DD"
                  value={form.startDate}
                  onChange={(event) => set({ startDate: event.target.value })}
                  error={fieldError('startDate')}
                />
              </div>
              <div className={cx(form.kind !== 'monthly' && 'invisible')}>
                <TextField
                  label="Day of the month"
                  placeholder="For example 1"
                  inputMode="numeric"
                  hint="In a shorter month, its last day."
                  value={form.day}
                  onChange={(event) => set({ day: event.target.value })}
                  error={fieldError('day')}
                />
              </div>
            </div>
            <TimeField
              label="Time"
              value={form.time}
              onChange={(event) => set({ time: event.target.value })}
              error={fieldError('time')}
            />
          </div>
          {saved && <p className="mt-2.5 text-small text-muted tabular-nums">{nextWords(saved)}</p>}
        </form>
        {saved && <LastResult reminder={saved} now={props.now} blocked={blocked} />}
      </div>
    </Dialog>
  );
}
