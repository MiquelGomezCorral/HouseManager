import assert from 'node:assert/strict';
import { type TestContext, test } from 'node:test';
import { createWatch } from './watch.ts';

const MINUTE = 60_000;
const START = Date.UTC(2026, 0, 1);

/** One device with one address, on a mocked clock that ticks like the scheduler. */
function setup(t: TestContext) {
  t.mock.timers.enable({ apis: ['setTimeout', 'Date'], now: START });
  const network = { answers: false };
  /** Seconds after the start at which each ping went out. */
  const pings: number[] = [];
  /** The mark of each minute after the start. */
  const marks = new Map<number, boolean>();
  const watch = createWatch({
    ping: async () => {
      pings.push((Date.now() - START) / 1000);
      return network.answers;
    },
    record: (_id, _key, _address, minute, answered) =>
      marks.set(minute - START / MINUTE, answered),
    roundMs: MINUTE,
    retryMs: 5000,
    downMs: 30 * MINUTE,
    startMs: 5 * MINUTE,
  });
  const targets = [{ id: 'd', routes: [{ key: 'lan', address: '192.0.2.1' }] }];
  const settle = () => new Promise((resolve) => setImmediate(resolve));
  /** Runs ticks up to, not including, this many seconds after the start. */
  const runTo = async (seconds: number, tickMs = 5000) => {
    while (Date.now() < START + seconds * 1000) {
      watch.tick(targets);
      await settle();
      t.mock.timers.tick(tickMs);
      await settle();
    }
  };
  const state = () => watch.status('d')!.state;
  return { watch, network, pings, marks, runTo, settle, state };
}

test('an address that does not answer is tried three times, 5 s apart', async (t) => {
  const { watch, pings, runTo, state } = setup(t);
  await runTo(5);
  assert.equal(watch.status('d')!.routes.get('lan')!.status, 'retrying');
  await runTo(55);
  assert.deepEqual(pings, [0, 5, 10]);
  assert.equal(watch.status('d')!.routes.get('lan')!.status, 'failed');
  assert.equal(state(), 'checking');
});

test('down after three rounds, then checked every 30 minutes, then back on one answer', async (t) => {
  const { network, pings, marks, runTo, state } = setup(t);
  await runTo(2 * 60);
  assert.equal(state(), 'checking');
  await runTo(3 * 60);
  assert.equal(state(), 'down');

  await runTo(32 * 60);
  assert.equal(pings.length, 9);
  // Every minute without a round counts as failed.
  assert.deepEqual([...marks.keys()], [...Array(32).keys()]);
  assert.ok([...marks.values()].every((answered) => !answered));

  network.answers = true;
  await runTo(32 * 60 + 5);
  assert.equal(state(), 'up');
  await runTo(35 * 60);
  assert.deepEqual(pings.slice(9), [32 * 60, 33 * 60, 34 * 60]);
});

test('a woken device is starting, checked every 10 s, until it answers or 5 minutes pass', async (t) => {
  const { watch, network, pings, runTo, state } = setup(t);
  await runTo(15);
  watch.expectStart('d');
  await runTo(60);
  assert.equal(state(), 'starting');
  assert.deepEqual(
    pings.filter((at) => at >= 15 && at < 60),
    [15, 25, 35, 45, 55],
  );
  await runTo(15 + 5 * 60);
  // The window is over: the rounds that failed inside it do not count towards down.
  assert.equal(state(), 'checking');

  watch.expectStart('d');
  network.answers = true;
  await runTo(6 * 60);
  assert.equal(state(), 'up');
});

test('ticks that come late leave no minute without a round', async (t) => {
  const { network, marks, runTo } = setup(t);
  network.answers = true;
  // Long enough for a due time counted from each start to slip past a whole minute.
  await runTo(8 * 60 * 60, 5013);
  assert.deepEqual([...marks.keys()], [...Array(8 * 60).keys()]);
});

test('a clock set back does not stop the checks', async (t) => {
  const { network, pings, runTo } = setup(t);
  network.answers = true;
  await runTo(5);
  t.mock.timers.setTime(START - 60 * MINUTE);
  await runTo(-60 * 60 + 65);
  assert.deepEqual(pings, [0, -60 * 60, -59 * 60]);
});

test('a result that arrives after the address changed is dropped', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout', 'Date'], now: START });
  const pending = new Map<string, (answered: boolean) => void>();
  const marked: string[] = [];
  const watch = createWatch({
    ping: (address) => new Promise((resolve) => pending.set(address, resolve)),
    record: (_id, _key, address) => marked.push(address),
    roundMs: MINUTE,
    retryMs: 5000,
    downMs: 30 * MINUTE,
    startMs: 5 * MINUTE,
  });
  const at = (address: string) => [{ id: 'd', routes: [{ key: 'lan', address }] }];
  watch.tick(at('192.0.2.1'));
  watch.tick(at('192.0.2.2'));
  pending.get('192.0.2.1')!(true);
  await new Promise((resolve) => setImmediate(resolve));
  assert.deepEqual(marked, []);
  assert.equal(watch.status('d')!.state, 'checking');
});
