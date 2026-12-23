// The API: the shared state route plus each feature's routes.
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
} & DevicesState &
  RemindersState;

export const routes: Route[] = [
  {
    method: 'GET',
    path: '/api/state',
    handle: (): AppState => ({
      now: new Date().toISOString(),
      dryRun: env.powerDryRun,
      banners: data.banners,
      ...devices.state(),
      ...reminders.state(),
    }),
  },
  ...devices.routes,
  ...reminders.routes,
];
