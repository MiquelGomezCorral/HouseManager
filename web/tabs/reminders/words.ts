// How a schedule and a moment are written: English, a 24-hour clock, and the house's time zone
// whatever the browser's is.
import type { ReminderSchedule } from '@/server/reminders-types.ts';

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const timeZone = 'Europe/Madrid';

export function weekdayWords(days: number[]): string {
  const sorted = days.toSorted((a, b) => a - b);
  if (sorted.length === 7) return 'Every day';
  const names = sorted.map((day) => DAYS[day - 1]);
  const inARow = sorted.every((day, index) => day === (sorted[0] ?? 0) + index);
  if (sorted.length >= 3 && inARow) return `${names[0]} to ${names.at(-1)}`;
  return names.join(names.length === 2 ? ' and ' : ', ');
}

export function scheduleWords(schedule: ReminderSchedule): string {
  const days =
    schedule.kind === 'weekdays'
      ? weekdayWords(schedule.days)
      : schedule.kind === 'monthly'
        ? `Monthly, day ${schedule.day}`
        : schedule.n === 1
          ? 'Every day'
          : `Every ${schedule.n} days`;
  return `${days} at ${schedule.time}`;
}

/** The date "YYYY-MM-DD" of a moment. */
export const dayOf = (at: Date) => at.toLocaleDateString('en-CA', { timeZone });

const clock = (at: Date) =>
  at.toLocaleTimeString('en-GB', { timeZone, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });

/** For a folded row: the time of a moment of today, otherwise its date, such as "22 Dec". */
export function shortWhen(iso: string, now: Date): string {
  const at = new Date(iso);
  const date = dayOf(at);
  const today = dayOf(now);
  if (date === today) return clock(at);
  const year = date.slice(0, 4) === today.slice(0, 4) ? undefined : 'numeric';
  return at.toLocaleDateString('en-GB', { timeZone, day: 'numeric', month: 'short', year });
}

/** "Today at 09:00", or "Thu 24 Dec at 09:00" further away. */
export function whenWords(iso: string, now: Date): string {
  const at = new Date(iso);
  const date = dayOf(at);
  const today = dayOf(now);
  // Both dates read as midnight UTC, so they differ by whole days.
  const days = (Date.parse(date) - Date.parse(today)) / 86_400_000;
  const day =
    days === 0
      ? 'Today'
      : days === 1
        ? 'Tomorrow'
        : days === -1
          ? 'Yesterday'
          : at.toLocaleDateString('en-GB', {
              timeZone,
              weekday: 'short',
              day: 'numeric',
              month: 'short',
              year: date.slice(0, 4) === today.slice(0, 4) ? undefined : 'numeric',
            });
  return `${day} at ${clock(at)}`;
}
