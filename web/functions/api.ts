import { type Dispatch, type SetStateAction, useEffect, useState } from 'react';
import type { AppState } from '@/server/routes.ts';

const EVERY_MS = 10_000;

/**
 * The last state received stays while the server cannot be reached. `now` is the server's time
 * at that answer, run on since, so that ages keep growing; 0 before the first one.
 */
export type Poll = { state: AppState | null; unreachable: boolean; now: number };

/** Set by the running poll, so that a change shows without waiting for the next round. */
let refresh = () => {};

/** "code" names the refused field or the fault. */
export type RequestError = Error & { code?: string };

/** Forgets "The server cannot be reached." once the server answers again. */
export function useBackOnline(
  unreachable: boolean,
  setFailure: Dispatch<SetStateAction<RequestError | undefined>>,
) {
  useEffect(() => {
    if (!unreachable) setFailure((failure) => (failure?.code === 'offline' ? undefined : failure));
  }, [unreachable, setFailure]);
}

/** A plain read of the API, for what the polled state does not carry. */
export async function read<T>(path: string): Promise<T> {
  const response = await fetch(path, { signal: AbortSignal.timeout(8000) });
  if (!response.ok) throw new Error(`The server answered ${response.status}.`);
  return (await response.json()) as T;
}

/**
 * A request that changes something. Resolves with the server's answer; otherwise throws an
 * Error whose message can be shown. The state is fetched again either way.
 */
export async function send<T = unknown>(
  method: 'POST' | 'PUT' | 'DELETE',
  path: string,
  body?: unknown,
): Promise<T> {
  try {
    const response = await fetch(path, {
      method,
      // The server refuses a change without it, body or not.
      headers: { 'content-type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    }).catch(() => {
      throw Object.assign(new Error('The server cannot be reached.'), { code: 'offline' });
    });
    const answer = await response.json().catch(() => null);
    if (!response.ok) {
      const message = answer?.error?.message ?? `The server answered ${response.status}.`;
      throw Object.assign(new Error(message), { code: answer?.error?.code });
    }
    return answer as T;
  } finally {
    refresh();
  }
}

/**
 * GET /api/state every 10 s while the page is visible, at once when it becomes visible,
 * not at all while it is hidden, never two requests at a time. After send() it runs again,
 * once more if a request is already in flight, as that one may hold the old state.
 */
export function useAppState(): Poll {
  const [poll, setPoll] = useState<Poll>({ state: null, unreachable: false, now: 0 });

  useEffect(() => {
    let timer: number | undefined;
    let running = false;
    let again = false;
    let stopped = false;
    /** When the last answer came, by this machine's clock. */
    let answeredAt = 0;

    async function load() {
      window.clearTimeout(timer);
      if (running || stopped || document.visibilityState !== 'visible') return;
      running = true;
      again = false;
      try {
        const state = await read<AppState>('/api/state');
        answeredAt = Date.now();
        if (!stopped) setPoll({ state, unreachable: false, now: Date.parse(state.now) });
      } catch {
        const since = Date.now() - answeredAt;
        if (!stopped) {
          setPoll(({ state }) => ({ state, unreachable: true, now: state ? Date.parse(state.now) + since : 0 }));
        }
      }
      running = false;
      if (again) {
        return load();
      }
      if (!stopped && document.visibilityState === 'visible') {
        timer = window.setTimeout(load, EVERY_MS);
      }
    }

    document.addEventListener('visibilitychange', load);
    refresh = () => {
      again = true;
      void load();
    };
    void load();
    return () => {
      stopped = true;
      refresh = () => {};
      window.clearTimeout(timer);
      document.removeEventListener('visibilitychange', load);
    };
  }, []);

  return poll;
}
