// The API: the shared state route plus each feature's routes.
import { readFileSync } from 'node:fs';
import { hostname } from 'node:os';
import type { DevicesState } from './devices-types.ts';
import * as devices from './devices.ts';
import { env } from './env.ts';
import type { Route } from './http.ts';
import type { RemindersState } from './reminders-types.ts';
import * as reminders from './reminders.ts';
import { data } from './store.ts';

export type AppState = {
  now: string;
  dryRun: boolean;
  banners: string[];
  about: { version: string; host: string };
} & DevicesState &
  RemindersState;

/** What the About box shows: the running version and the machine it runs on. */
const about = {
  version: (JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')) as { version: string })
    .version,
  host: hostname(),
};

export const routes: Route[] = [
  {
    method: 'GET',
    path: '/api/state',
    handle: (): AppState => ({
      now: new Date().toISOString(),
      dryRun: env.powerDryRun,
      banners: data.banners,
      about,
      ...devices.state(),
      ...reminders.state(),
    }),
  },
  ...devices.routes,
  ...reminders.routes,
];
