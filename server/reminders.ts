// The reminders feature's seam: its routes, jobs and part of GET /api/state.
import { nextDue } from './calendar.ts';
import { HttpError, type Route } from './http.ts';
import type { Job } from './jobs.ts';
import { readPage } from './notion.ts';
import * as connection from './reminders-connection.ts';
import { reminderInput } from './reminders-input.ts';
import {
  cleanupJob,
  dueJob,
  findReminder,
  isDone,
  isSending,
  latestKey,
  pending,
  send,
} from './reminders-send.ts';
import type {
  Reminder,
  ReminderSchedule,
  ReminderView,
  RemindersState,
} from './reminders-types.ts';
import { data } from './store.ts';
import { newId } from './validate.ts';

const gone = () => new HttpError(404, 'not_found', 'This reminder no longer exists.');

function view(reminder: Reminder, now: Date): ReminderView {
  const { reminderRuns, manualRuns } = data.journal.value;
  const latest = latestKey(reminderRuns, reminder.id);
  const runs = [latest ? reminderRuns[latest] : undefined, manualRuns[reminder.id]];
  const last = runs.filter((run) => run !== undefined).sort((a, b) => a.at.localeCompare(b.at)).at(-1);
  // A date that is done is not sent a second time.
  const date = latest?.slice(reminder.id.length + 1);
  const ranOn = date && isDone(reminder.id, date) ? date : undefined;
  const next = reminder.enabled ? nextDue(reminder.schedule, now, ranOn) : null;
  // Only while something can send it.
  const willRetry =
    Boolean(connection.storedKey() && data.config.value.notion.notifyUserId) &&
    pending(reminder, now)?.retryAt !== undefined;
  return { ...reminder, next: next?.at.toISOString() ?? null, last: last ?? null, willRetry };
}

export function state(): RemindersState {
  const now = new Date();
  return {
    reminders: data.config.value.reminders.map((reminder) => view(reminder, now)),
    notion: connection.notionView(),
  };
}

/** What is stored about a page. It comes from Notion, never from the request. */
async function lookUp(pageId: string) {
  const page = await connection.fromNotion(readPage(connection.requireKey(), pageId));
  return { pageId, pageTitle: page.title, pageUrl: page.url };
}

/** Equal for two schedules that fire at the same moments. */
const timing = (schedule: ReminderSchedule): string =>
  JSON.stringify(
    schedule.kind === 'weekdays'
      ? [schedule.kind, schedule.days.toSorted(), schedule.time]
      : schedule.kind === 'everyNDays'
        ? [schedule.kind, schedule.n, schedule.startDate, schedule.time]
        : [schedule.kind, schedule.day, schedule.time],
  );

async function create(body: unknown): Promise<ReminderView> {
  const { name, page, message, schedule, enabled } = reminderInput(body, true);
  const reminder: Reminder = {
    id: newId('r'),
    name: name!,
    ...(await lookUp(connection.pageIdOf(page!))),
    message: message!,
    enabled: enabled ?? true,
    schedule: schedule!,
    activeSince: new Date().toISOString(),
  };
  await data.config.update((draft) => {
    draft.reminders.push(reminder);
  });
  return view(reminder, new Date());
}

async function change(id: string, body: unknown) {
  const current = findReminder(id);
  if (!current) throw gone();
  const { page, ...fields } = reminderInput(body, false);
  // Notion is asked only for another page, so other edits work without it.
  const pageId = page === undefined ? current.pageId : connection.pageIdOf(page);
  const pageFields = pageId === current.pageId ? {} : await lookUp(pageId);

  let saved: Reminder | undefined;
  await data.config.update((draft) => {
    const index = draft.reminders.findIndex((reminder) => reminder.id === id);
    const old = draft.reminders[index];
    if (!old) return;
    saved = { ...old, ...fields, ...pageFields };
    // Only these start the count anew, so a rename neither skips nor repeats a send (P21).
    if ((saved.enabled && !old.enabled) || timing(saved.schedule) !== timing(old.schedule)) {
      saved.activeSince = new Date().toISOString();
    }
    draft.reminders[index] = saved;
  });
  if (!saved) throw gone();
  // With "savedAt" the interface knows which state already holds this change.
  return { ...view(saved, new Date()), savedAt: new Date().toISOString() };
}

async function remove(id: string) {
  if (!findReminder(id)) throw gone();
  await data.config.update((draft) => {
    draft.reminders = draft.reminders.filter((reminder) => reminder.id !== id);
  });
  // Its blocks stay until the cleanup has removed the lines.
  await data.journal.update((draft) => {
    delete draft.manualRuns[id];
  });
  return { id };
}

async function sendNow(id: string) {
  if (!findReminder(id)) throw gone();
  connection.requireKey();
  if (!data.config.value.notion.notifyUserId) {
    throw new HttpError(409, 'no_person', 'Choose who to notify first.');
  }
  if (isSending(id)) throw new HttpError(409, 'sending', 'This reminder is being sent already.');
  const run = await send(id, null);
  if (!run) {
    throw new HttpError(409, 'not_sent', 'Not sent. Try again in a moment.');
  }
  if (run.status !== 'sent') throw new HttpError(502, run.code ?? 'not_sent', run.error ?? 'Not sent.');
  return run;
}

export const routes: Route[] = [
  ...connection.routes,
  { method: 'POST', path: '/api/reminders', handle: ({ body }) => create(body) },
  {
    method: 'PUT',
    path: '/api/reminders/:id',
    handle: ({ params, body }) => change(params.id ?? '', body),
  },
  { method: 'DELETE', path: '/api/reminders/:id', handle: ({ params }) => remove(params.id ?? '') },
  {
    method: 'POST',
    path: '/api/reminders/:id/send',
    handle: ({ params }) => sendNow(params.id ?? ''),
  },
];

export const jobs: Job[] = [connection.peopleJob, dueJob, cleanupJob];
