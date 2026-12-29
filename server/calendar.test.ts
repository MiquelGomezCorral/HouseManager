import assert from 'node:assert/strict';
import { test } from 'node:test';
import { latestDue, nextDue } from './calendar.ts';
import type { ReminderSchedule } from './reminders-types.ts';

// Set before the first Date is read, so the result does not depend on the machine.
process.env.TZ = 'Europe/Madrid';

/** The next `count` due dates after a moment, as "YYYY-MM-DD HH:MM UTC". */
function upcoming(schedule: ReminderSchedule, after: string, count: number): string[] {
  const found: string[] = [];
  let now = new Date(after);
  while (found.length < count) {
    const next = nextDue(schedule, now);
    assert.ok(next);
    found.push(next.at.toISOString().slice(0, 16).replace('T', ' '));
    now = next.at;
  }
  return found;
}

const dates = (values: string[]) => values.map((value) => value.slice(0, 10));

test('day 31 falls on the last day of a shorter month, over a year end', () => {
  const monthly: ReminderSchedule = { kind: 'monthly', days: [31], time: '10:00' };
  assert.deepEqual(dates(upcoming(monthly, '2026-11-01T00:00:00', 6)), [
    '2026-11-30',
    '2026-12-31',
    '2027-01-31',
    '2027-02-28',
    '2027-03-31',
    '2027-04-30',
  ]);
  assert.deepEqual(dates(upcoming(monthly, '2028-02-01T00:00:00', 1)), ['2028-02-29']);
});

test('several days of a month each send, and two that land on one date send once', () => {
  const monthly: ReminderSchedule = { kind: 'monthly', days: [1, 30, 31], time: '10:00' };
  assert.deepEqual(dates(upcoming(monthly, '2027-03-15T00:00:00', 6)), [
    '2027-03-30',
    '2027-03-31',
    '2027-04-01',
    '2027-04-30',
    '2027-05-01',
    '2027-05-30',
  ]);
});

test('weekdays cross a year end', () => {
  const thursdays: ReminderSchedule = { kind: 'weekdays', days: [4, 5], time: '09:00' };
  // Thursday 2026-12-31 09:00 has just passed.
  assert.deepEqual(dates(upcoming(thursdays, '2026-12-31T09:00:00', 2)), ['2027-01-01', '2027-01-07']);
});

test('the local time stays the same over both Madrid clock changes', () => {
  const daily: ReminderSchedule = { kind: 'weekdays', days: [1, 2, 3, 4, 5, 6, 7], time: '09:00' };
  // 2027-03-28: +01:00 becomes +02:00. 2027-10-31: back again.
  assert.deepEqual(upcoming(daily, '2027-03-27T00:00:00', 2), ['2027-03-27 08:00', '2027-03-28 07:00']);
  assert.deepEqual(upcoming(daily, '2027-10-30T00:00:00', 2), ['2027-10-30 07:00', '2027-10-31 08:00']);

  // 02:30 does not exist in spring (it runs at 03:30) and exists twice in autumn (it runs once).
  const night: ReminderSchedule = { ...daily, time: '02:30' };
  assert.deepEqual(upcoming(night, '2027-03-27T12:00:00', 2), ['2027-03-28 01:30', '2027-03-29 00:30']);
  assert.deepEqual(upcoming(night, '2027-10-30T12:00:00', 2), ['2027-10-31 00:30', '2027-11-01 01:30']);
});

test('every N days counts calendar days from the start date, across a clock change', () => {
  const third: ReminderSchedule = { kind: 'everyNDays', n: 3, startDate: '2027-03-26', time: '09:00' };
  assert.deepEqual(dates(upcoming(third, '2027-03-01T00:00:00', 3)), ['2027-03-26', '2027-03-29', '2027-04-01']);
  assert.equal(latestDue(third, new Date('2027-03-23T12:00:00')), null, 'nothing before the start');
  assert.equal(latestDue(third, new Date('2027-03-26T08:59:00')), null);
  assert.equal(latestDue(third, new Date('2027-03-26T09:00:00'))?.date, '2027-03-26');
  // Yesterday's, while today is not a due date.
  assert.equal(latestDue(third, new Date('2027-03-30T08:00:00'))?.date, '2027-03-29');
  assert.equal(latestDue(third, new Date('2027-03-31T08:00:00')), null);
});

test('the latest due date is today, else yesterday, and a date already run is skipped', () => {
  const daily: ReminderSchedule = { kind: 'weekdays', days: [1, 2, 3, 4, 5, 6, 7], time: '23:30' };
  assert.equal(latestDue(daily, new Date('2027-01-01T00:10:00'))?.date, '2026-12-31');
  assert.equal(latestDue(daily, new Date('2027-01-01T23:30:00'))?.date, '2027-01-01');
  assert.equal(nextDue(daily, new Date('2027-01-01T12:00:00'), '2027-01-01')?.date, '2027-01-02');
});
