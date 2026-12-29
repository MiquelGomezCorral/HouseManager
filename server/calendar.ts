// Due dates of the three schedule kinds (P20). Dates are counted as calendar days, so a clock
// change never shifts them; only the last step turns a day and "HH:MM" into an instant in the
// local time zone.
import type { ReminderSchedule } from './reminders-types.ts';

/** One occurrence per local date: the date keys the journal, `at` is the moment it is due. */
export type Occurrence = { date: string; at: Date };

const DAY_MS = 86_400_000;

// A "day" is a count of calendar days since 1970, computed in UTC where every day is 24 hours.
const dayOf = (year: number, month: number, day: number) => Date.UTC(year, month - 1, day) / DAY_MS;
const localDay = (at: Date) => dayOf(at.getFullYear(), at.getMonth() + 1, at.getDate());
const dateOf = (day: number) => new Date(day * DAY_MS).toISOString().slice(0, 10);
const parseDay = (date: string) => {
  const [year = 0, month = 0, day = 0] = date.split('-').map(Number);
  return dayOf(year, month, day);
};

export const localDate = (at: Date): string => dateOf(localDay(at));

function isDueOn(schedule: ReminderSchedule, day: number): boolean {
  const date = new Date(day * DAY_MS);
  if (schedule.kind === 'weekdays') return schedule.days.includes(date.getUTCDay() || 7);
  if (schedule.kind === 'everyNDays') {
    const since = day - parseDay(schedule.startDate);
    return since >= 0 && since % schedule.n === 0;
  }
  // In a month shorter than a chosen day, its last day.
  const last = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 0)).getUTCDate();
  return schedule.days.some((chosen) => date.getUTCDate() === Math.min(chosen, last));
}

function occurrence(schedule: ReminderSchedule, day: number): Occurrence {
  const date = dateOf(day);
  // A date and time without a zone is read as local time. One that the clock skips in spring
  // moves forward by the same hour; one that happens twice in autumn is the first of the two.
  return { date, at: new Date(`${date}T${schedule.time}:00`) };
}

/** The latest occurrence already due, among today's and yesterday's. */
export function latestDue(schedule: ReminderSchedule, now: Date): Occurrence | null {
  const today = localDay(now);
  for (const day of [today, today - 1]) {
    if (!isDueOn(schedule, day)) continue;
    const found = occurrence(schedule, day);
    if (found.at <= now) return found;
  }
  return null;
}

/** The first occurrence after `now` on a date later than `doneDate`, the last one already run. */
export function nextDue(schedule: ReminderSchedule, now: Date, doneDate = ''): Occurrence | null {
  let day = localDay(now);
  if (schedule.kind === 'everyNDays') day = Math.max(day, parseDay(schedule.startDate));
  // Two months cover every gap between weekdays or months; N days can be longer than that.
  const end = day + Math.max(62, schedule.kind === 'everyNDays' ? schedule.n + 1 : 0);
  for (; day <= end; day++) {
    if (!isDueOn(schedule, day)) continue;
    const found = occurrence(schedule, day);
    if (found.at > now && found.date > doneDate) return found;
  }
  return null;
}
