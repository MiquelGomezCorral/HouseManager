// Shapes of everything the reminders feature stores and reports.
import {
  isArrayOf,
  isId,
  isMonthDays,
  isNullableString,
  isRecord,
  isRecordOf,
  isString,
  isTime,
  isWeekdays,
} from './validate.ts';

// Shared with the form. Notion takes 2,000 characters in one piece of text.
export const NAME_MAX = 100;
export const MESSAGE_MAX = 1000;
export const DAYS_MAX = 999;

export type ReminderSchedule =
  | { kind: 'weekdays'; days: number[]; time: string }
  | { kind: 'everyNDays'; n: number; startDate: string; time: string }
  | { kind: 'monthly'; days: number[]; time: string };

export type Reminder = {
  id: string;
  name: string;
  pageId: string;
  pageTitle: string;
  pageUrl: string;
  message: string;
  enabled: boolean;
  schedule: ReminderSchedule;
  activeSince: string;
};

export type ReminderRun = {
  /** "attempting", "sent", "failed" or "unknown" (it may have been sent). */
  status: string;
  at: string;
  error: string | null;
  /** What went wrong, as Notion's side of it, so the interface can offer the fix. */
  code?: string;
};

export type Block = {
  blockId: string;
  pageId: string;
  reminderId: string;
  removeAfter: string;
  tries: number;
};

export type ReminderView = Reminder & {
  next: string | null;
  last: ReminderRun | null;
  /** The last send never reached Notion, and the timer will try it again. */
  willRetry: boolean;
};

export type NotionView = {
  connected: boolean;
  workspaceName: string;
  notifyUserId: string;
  notifyUserName: string;
  people: { id: string; name: string }[];
};

export type RemindersState = { reminders: ReminderView[]; notion: NotionView };

export type ReminderConfig = {
  reminders: Reminder[];
  notion: { workspaceName: string; notifyUserId: string; notifyUserName: string };
};

export type ReminderJournal = {
  reminderRuns: Record<string, ReminderRun>;
  manualRuns: Record<string, ReminderRun>;
  blocks: Block[];
};

export type ReminderSecrets = { notionKey: string | null };

export const emptyReminderConfig = (): ReminderConfig => ({
  reminders: [],
  notion: { workspaceName: '', notifyUserId: '', notifyUserName: '' },
});
export const emptyReminderJournal = (): ReminderJournal => ({
  reminderRuns: {},
  manualRuns: {},
  blocks: [],
});
export const emptyReminderSecrets = (): ReminderSecrets => ({ notionKey: null });

const isSchedule = (value: unknown): value is ReminderSchedule => {
  if (!isRecord(value) || !isTime(value.time)) return false;
  if (value.kind === 'weekdays') return isWeekdays(value.days);
  if (value.kind === 'everyNDays') return Number.isInteger(value.n) && isString(value.startDate);
  return value.kind === 'monthly' && isMonthDays(value.days);
};

/** Up to version 1.0.7 a monthly schedule held one "day": it becomes "days", in place. */
export function upgradeReminders(config: unknown): void {
  if (!isRecord(config) || !isArrayOf(config.reminders, isRecord)) return;
  for (const reminder of config.reminders) {
    const { schedule } = reminder;
    if (!isRecord(schedule) || schedule.kind !== 'monthly' || schedule.day === undefined) continue;
    reminder.schedule = { kind: schedule.kind, days: [schedule.day], time: schedule.time };
  }
}

const isReminder = (value: unknown): value is Reminder =>
  isRecord(value) &&
  isId(value.id, 'r') &&
  isString(value.name) &&
  isString(value.pageId) &&
  isString(value.pageTitle) &&
  isString(value.pageUrl) &&
  isString(value.message) &&
  typeof value.enabled === 'boolean' &&
  isSchedule(value.schedule) &&
  isString(value.activeSince);

const isRun = (value: unknown): value is ReminderRun =>
  isRecord(value) && isString(value.status) && isString(value.at) && isNullableString(value.error);

const isBlock = (value: unknown): value is Block =>
  isRecord(value) &&
  isString(value.blockId) &&
  isString(value.pageId) &&
  isString(value.reminderId) &&
  isString(value.removeAfter) &&
  Number.isInteger(value.tries);

export const isReminderConfig = (value: Record<string, unknown>): boolean => {
  const { notion } = value;
  return (
    isArrayOf(value.reminders, isReminder) &&
    isRecord(notion) &&
    ['workspaceName', 'notifyUserId', 'notifyUserName'].every((key) => isString(notion[key]))
  );
};

export const isReminderJournal = (value: Record<string, unknown>): boolean =>
  isRecordOf(value.reminderRuns, isRun) && isRecordOf(value.manualRuns, isRun) && isArrayOf(value.blocks, isBlock);

export const isReminderSecrets = (value: Record<string, unknown>): boolean => isNullableString(value.notionKey);
