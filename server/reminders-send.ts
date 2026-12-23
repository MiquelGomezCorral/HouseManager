// Sending a reminder's line, at most once per occurrence (P21), and removing it later (P22).
import { latestDue, localDate } from './calendar.ts';
import { env } from './env.ts';
import type { Job } from './jobs.ts';
import { appendLine, deleteBlock, NotionError } from './notion.ts';
import { explain, storedKey } from './reminders-connection.ts';
import type { Block, Reminder, ReminderRun } from './reminders-types.ts';
import { data, type Journal } from './store.ts';

const DAY_MS = 24 * 3600_000;
const KEEP_RUNS_MS = 40 * DAY_MS;
const KEEP_REMOVING_MS = 7 * DAY_MS;
const FIRST_RETRY_MS = 60_000;
const LAST_RETRY_MS = 3600_000;
const SEND_RETRY_MS = 5 * 60_000;

const MAYBE_SENT =
  'May have been sent: Notion did not confirm. Check the page. The app cannot remove this line if it is there.';

export const findReminder = (id: string): Reminder | undefined =>
  data.config.value.reminders.find((reminder) => reminder.id === id);

/** One send at a time per reminder, scheduled or manual. */
const inFlight = new Map<string, Promise<unknown>>();
export const isSending = (id: string): boolean => inFlight.has(id);
/** For shutdown: a send cut off would lose the id its line is removed by. */
export const sendsDone = () => Promise.allSettled(inFlight.values());
let stopping = false;
/** For shutdown, first thing: a line not yet being written is left for the next start. */
export const stopSends = () => {
  stopping = true;
};

/** The journal key of a reminder's latest scheduled run. */
export const latestKey = (runs: Record<string, ReminderRun>, id: string): string | undefined =>
  Object.keys(runs)
    .filter((key) => key.startsWith(`${id}|`))
    .sort()
    .at(-1);

const faultOf = (error: unknown) => (error instanceof NotionError ? error.fault : 'unconfirmed');

function logRemovalFailure(block: Block, error: unknown): void {
  console.warn(
    `reminder ${block.reminderId} ${localDate(new Date())}: removing a line failed (${faultOf(error)})`,
  );
}

const dropBlock = (blockId: string) =>
  data.journal.update((draft) => {
    draft.blocks = draft.blocks.filter((block) => block.blockId !== blockId);
  });

/** Changes one stored block, if the cleanup has not dropped it meanwhile. */
const changeBlock = (blockId: string, change: (block: Block) => void) =>
  data.journal.update((draft) => {
    const block = draft.blocks.find((item) => item.blockId === blockId);
    if (block) change(block);
  });

/** Removes the lines this reminder left before. A failure is left to the cleanup job. */
async function removeLines(key: string, id: string): Promise<void> {
  for (const block of data.journal.value.blocks.filter((item) => item.reminderId === id)) {
    try {
      await deleteBlock(key, block.blockId);
      await dropBlock(block.blockId);
    } catch (error) {
      logRemovalFailure(block, error);
      await changeBlock(block.blockId, (stored) => {
        const now = new Date().toISOString();
        if (stored.removeAfter > now) stored.removeAfter = now;
      });
    }
  }
}

/** `date` is the scheduled occurrence's, or null for "Send now". */
function putRun(journal: Journal, id: string, date: string | null, run: ReminderRun): void {
  if (date !== null) journal.reminderRuns[`${id}|${date}`] = run;
  // A reminder deleted meanwhile leaves no manual run behind.
  else if (findReminder(id)) journal.manualRuns[id] = run;
}

/**
 * Sends the line of one reminder. The caller checks that none is in flight (isSending) and
 * calls this without waiting in between. Null when nothing was sent because the reminder or
 * the connection changed meanwhile.
 */
export function send(id: string, date: string | null): Promise<ReminderRun | null> {
  const sending = deliver(id, date).finally(() => inFlight.delete(id));
  inFlight.set(id, sending);
  return sending;
}

async function deliver(id: string, date: string | null): Promise<ReminderRun | null> {
  const key = storedKey();
  if (!key) return null;
  const activeSince = findReminder(id)?.activeSince;
  await removeLines(key, id);

  const reminder = findReminder(id);
  const userId = data.config.value.notion.notifyUserId;
  if (stopping || !reminder || !userId || storedKey() !== key) return null;
  // Switched off or rescheduled meanwhile: this occurrence no longer counts (P21).
  if (date !== null && (!reminder.enabled || reminder.activeSince !== activeSince)) return null;

  // On disk before Notion is called: after a crash it counts as "may have been sent".
  await data.journal.update((draft) => {
    putRun(draft, id, date, { status: 'attempting', at: new Date().toISOString(), error: null });
  });

  let blockId: string | null = null;
  let failure: Pick<ReminderRun, 'status' | 'error' | 'code'> | null = null;
  try {
    blockId = await appendLine(key, reminder.pageId, userId, reminder.message);
  } catch (error) {
    const code = faultOf(error);
    failure =
      code === 'unconfirmed'
        ? { status: 'unknown', error: MAYBE_SENT, code }
        : { status: 'failed', error: explain(code), code };
  }

  const at = new Date();
  const run: ReminderRun = { status: 'sent', error: null, ...failure, at: at.toISOString() };
  // One write: a sent line is never on record without the means to remove it.
  await data.journal.update((draft) => {
    putRun(draft, id, date, run);
    if (blockId) {
      draft.blocks.push({
        blockId,
        pageId: reminder.pageId,
        reminderId: id,
        removeAfter: new Date(at.getTime() + env.lineTtlS * 1000).toISOString(),
        tries: 0,
      });
    }
  });
  console.log(
    `reminder ${id} ${date ?? `${localDate(at)} manual`}: ${run.status}${run.code ? ` (${run.code})` : ''}`,
  );
  return run;
}

/** A run still "attempting" with nothing in flight was cut off: it may have been sent. */
async function settleRuns(now: number): Promise<void> {
  const cutOff = (id: string, run: ReminderRun) => run.status === 'attempting' && !inFlight.has(id);
  const reminderOf = (key: string) => key.split('|')[0] ?? '';

  const { reminderRuns, manualRuns } = data.journal.value;
  // A reminder keeps its latest run however old, or an older failed "Send now" would come back
  // to the row over a later good send.
  const latest = new Set(data.config.value.reminders.map(({ id }) => latestKey(reminderRuns, id)));
  const isOld = (key: string, run: ReminderRun) =>
    now - Date.parse(run.at) > KEEP_RUNS_MS && !latest.has(key);
  const stale =
    Object.entries(reminderRuns).some(([key, run]) => isOld(key, run) || cutOff(reminderOf(key), run)) ||
    Object.entries(manualRuns).some(([id, run]) => cutOff(id, run));
  if (!stale) return;

  await data.journal.update((draft) => {
    const settle = (id: string, run: ReminderRun) => {
      if (!cutOff(id, run)) return;
      run.status = 'unknown';
      run.error = MAYBE_SENT;
      run.code = 'unconfirmed';
      console.log(`reminder ${id} ${localDate(new Date(run.at))}: unknown (cut off)`);
    };
    for (const [key, run] of Object.entries(draft.reminderRuns)) {
      if (isOld(key, run)) delete draft.reminderRuns[key];
      else settle(reminderOf(key), run);
    }
    for (const [id, run] of Object.entries(draft.manualRuns)) settle(id, run);
  });
}

/**
 * A scheduled date is done, and not sent again, once a run of it may have reached Notion or
 * "Send now" came after it.
 */
export function isDone(id: string, date: string): boolean {
  const { reminderRuns, manualRuns } = data.journal.value;
  const run = reminderRuns[`${id}|${date}`];
  if (!run) return false;
  const neverSent = run.status === 'failed' && (run.code === 'unreachable' || run.code === 'busy');
  return !neverSent || (manualRuns[id]?.at ?? '') > run.at;
}

/**
 * The occurrence the timer still has to send (P21): the latest one due in the last 24 hours,
 * without a run, or with one that certainly never reached Notion. That one is tried again from
 * `retryAt`. Null when there is nothing to send.
 */
export function pending(reminder: Reminder, now: Date): { date: string; retryAt?: number } | null {
  // Without these nothing is journaled, so the occurrence is still sent once connected.
  if (!storedKey() || !data.config.value.notion.notifyUserId) return null;
  if (!reminder.enabled) return null;
  const due = latestDue(reminder.schedule, now);
  if (!due || now.getTime() - due.at.getTime() >= DAY_MS) return null;
  if (due.at.getTime() < Date.parse(reminder.activeSince)) return null;
  const { resetAt, reminderRuns } = data.journal.value;
  // After a damaged journal, what was due before may have been sent (P8).
  if (resetAt && due.at.getTime() < Date.parse(resetAt)) return null;
  if (isDone(reminder.id, due.date)) return null;
  const run = reminderRuns[`${reminder.id}|${due.date}`];
  if (!run) return { date: due.date };
  const retryAt = Date.parse(run.at) + SEND_RETRY_MS;
  return retryAt < due.at.getTime() + DAY_MS ? { date: due.date, retryAt } : null;
}

/** Starts the send of every occurrence that is pending. */
export const dueJob: Job = {
  name: 'reminders',
  run: async () => {
    const now = new Date();
    await settleRuns(now.getTime());

    for (const reminder of data.config.value.reminders) {
      if (inFlight.has(reminder.id)) continue;
      const due = pending(reminder, now);
      if (!due || (due.retryAt ?? 0) > now.getTime()) continue;
      // Not awaited: a slow reminder must not hold up the others or the tick.
      void send(reminder.id, due.date).catch((error: unknown) => {
        console.error(`reminder ${reminder.id} ${due.date}: send failed`, error);
      });
    }
  },
};

/** When a failed removal is tried again. Lost on a restart, which only tries sooner. */
const retryAt = new Map<string, number>();

/** Removes lines past their time, also those of deleted reminders. */
export const cleanupJob: Job = {
  name: 'notion-lines',
  run: async () => {
    const key = storedKey();
    if (!key) return;
    for (const block of data.journal.value.blocks) {
      const now = Date.now();
      const removeAfter = Date.parse(block.removeAfter);
      if (removeAfter > now || (retryAt.get(block.blockId) ?? 0) > now) continue;
      try {
        await deleteBlock(key, block.blockId);
        await dropBlock(block.blockId);
      } catch (error) {
        logRemovalFailure(block, error);
        if (now - removeAfter >= KEEP_REMOVING_MS) {
          await dropBlock(block.blockId);
        } else {
          const wait = Math.min(FIRST_RETRY_MS * 2 ** block.tries, LAST_RETRY_MS);
          retryAt.set(block.blockId, now + wait);
          await changeBlock(block.blockId, (stored) => {
            stored.tries++;
          });
          continue;
        }
      }
      retryAt.delete(block.blockId);
    }
  },
};
