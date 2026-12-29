import assert from 'node:assert/strict';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { nextDue } from './calendar.ts';
import { data, openData } from './store.ts';

process.env.TZ = 'Europe/Madrid';

test('a monthly reminder saved with one "day" loads with "days" and is otherwise unchanged', async (t) => {
  const folder = await mkdtemp(path.join(tmpdir(), 'housemanager-'));
  t.after(() => rm(folder, { recursive: true }));
  const saved = {
    id: 'r_p1',
    name: 'Water the fern',
    pageId: '0123456789abcdef0123456789abcdef',
    pageTitle: 'Fern',
    pageUrl: 'https://www.notion.so/0123456789abcdef0123456789abcdef',
    message: 'Time to water the fern.',
    enabled: true,
    schedule: { kind: 'monthly', day: 1, time: '09:00' },
    activeSince: '2026-12-23T08:00:00.000Z',
  };
  const notion = { workspaceName: '', notifyUserId: '', notifyUserName: '' };
  await writeFile(
    path.join(folder, 'config.json'),
    JSON.stringify({ version: 1, devices: [], reminders: [saved], notion }),
  );

  await openData(folder);

  const { reminders } = data.config.value;
  assert.deepEqual(reminders, [{ ...saved, schedule: { kind: 'monthly', days: [1], time: '09:00' } }]);
  const next = nextDue(reminders[0]!.schedule, new Date('2026-12-29T12:00:00Z'));
  assert.equal(next?.at.toISOString(), '2027-01-01T08:00:00.000Z');
});
