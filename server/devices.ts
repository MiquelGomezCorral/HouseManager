// The devices feature's seam: its routes, jobs and part of GET /api/state.
import type { DevicesState } from './devices-types.ts';
import type { Route } from './http.ts';
import type { Job } from './jobs.ts';

export const routes: Route[] = [];
export const jobs: Job[] = [];
export const state = (): DevicesState => ({ devices: [] });
