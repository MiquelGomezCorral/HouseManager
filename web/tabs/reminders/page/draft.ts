// What the reminder page holds while it is edited, and the schedule it makes of that.
import type { ReminderSchedule, ReminderView } from '@/server/reminders-types.ts';

export type Draft = {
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

export function draftOf(reminder: ReminderView | undefined, today: string): Draft {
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

export function scheduleOf({ kind, days, n, startDate, day, time }: Draft): ReminderSchedule {
  if (kind === 'weekdays') return { kind, days, time };
  if (kind === 'everyNDays') return { kind, n: Number(n), startDate, time };
  return { kind, day: Number(day), time };
}
