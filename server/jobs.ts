// Everything that runs on a timer (P26).
import * as devices from './devices.ts';
import * as reminders from './reminders.ts';
import { data } from './store.ts';

/** run() is called on every tick (5 s): each job checks whether it is due. */
export type Job = { name: string; run: () => void | Promise<void> };

/** History is written every five minutes (P7), and once more on shutdown. */
function historyFlush(): Job {
  let last = Date.now();
  return {
    name: 'history-flush',
    run: async () => {
      if (Date.now() - last < 5 * 60_000) return;
      last = Date.now();
      await data.history.flush();
    },
  };
}

export const jobs: Job[] = [historyFlush(), ...devices.jobs, ...reminders.jobs];
