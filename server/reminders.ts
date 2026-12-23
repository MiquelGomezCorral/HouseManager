// The reminders feature's seam: its routes, jobs and part of GET /api/state.
import type { Route } from './http.ts';
import type { Job } from './jobs.ts';
import type { RemindersState } from './reminders-types.ts';

export const routes: Route[] = [];
export const jobs: Job[] = [];
export const state = (): RemindersState => ({
  reminders: [],
  notion: { connected: false, workspaceName: '', notifyUserName: '', people: [] },
});
