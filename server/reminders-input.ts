// Checks what the browser sends for a reminder. Every refusal names its field.
import { HttpError } from './http.ts';
import { DAYS_MAX, MESSAGE_MAX, NAME_MAX, type ReminderSchedule } from './reminders-types.ts';
import { isDate, isMonthDays, isRecord, isString, isTime, isWeekdays } from './validate.ts';

export const NOT_A_PAGE = 'Notion page: paste the link or the ID of a page.';

/** The fields a request carries. A missing one keeps its value. */
export type ReminderInput = {
  name?: string;
  page?: string;
  message?: string;
  enabled?: boolean;
  schedule?: ReminderSchedule;
};

const refuse = (field: string, message: string) => new HttpError(400, field, message);

function text(value: unknown, field: string, label: string, max: number): string {
  const trimmed = isString(value) ? value.trim() : '';
  if (!trimmed) throw refuse(field, `${label}: write something.`);
  if (trimmed.length > max) throw refuse(field, `${label}: use ${max} characters at most.`);
  return trimmed;
}

const isBetween = (value: unknown, min: number, max: number): value is number =>
  typeof value === 'number' && Number.isInteger(value) && value >= min && value <= max;

function schedule(value: unknown): ReminderSchedule {
  const given = isRecord(value) ? value : {};
  const { kind, time } = given;
  if (kind !== 'weekdays' && kind !== 'everyNDays' && kind !== 'monthly') {
    throw refuse('schedule', 'Schedule: choose weekdays, every N days or monthly.');
  }
  if (!isTime(time)) throw refuse('time', 'Time: enter a 24-hour time, such as 09:00.');
  if (kind === 'weekdays') {
    if (!isWeekdays(given.days) || given.days.length === 0) {
      throw refuse('days', 'Days: choose at least one.');
    }
    return { kind, days: given.days.toSorted((a, b) => a - b), time };
  }
  if (kind === 'everyNDays') {
    const { n, startDate } = given;
    if (!isBetween(n, 1, DAYS_MAX)) {
      throw refuse('n', `Every (days): enter a number from 1 to ${DAYS_MAX}.`);
    }
    if (!isDate(startDate)) throw refuse('startDate', 'Start date: enter a real date.');
    return { kind, n, startDate, time };
  }
  if (!isMonthDays(given.days)) throw refuse('days', 'Days of the month: choose at least one.');
  return { kind, days: given.days.toSorted((a, b) => a - b), time };
}

/** With `complete`, every field a new reminder needs must be there. */
export function reminderInput(body: unknown, complete: boolean): ReminderInput {
  const given = isRecord(body) ? body : {};
  const input: ReminderInput = {};
  if (complete || given.name !== undefined) input.name = text(given.name, 'name', 'Name', NAME_MAX);
  if (complete || given.page !== undefined) {
    if (!isString(given.page) || !given.page.trim()) throw refuse('page', NOT_A_PAGE);
    input.page = given.page;
  }
  if (complete || given.message !== undefined) {
    input.message = text(given.message, 'message', 'Message', MESSAGE_MAX);
  }
  if (complete || given.schedule !== undefined) input.schedule = schedule(given.schedule);
  if (given.enabled !== undefined) {
    if (typeof given.enabled !== 'boolean') throw refuse('enabled', 'Enabled: send true or false.');
    input.enabled = given.enabled;
  }
  return input;
}
