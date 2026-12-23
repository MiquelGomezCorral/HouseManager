import type { Job } from './jobs.ts';

/** One tick calls every job. A job that is still running is not started again (P26). */
export function startScheduler(jobs: Job[], everyMs = 5_000): () => void {
  const running = new Set<Job>();
  const tick = () => {
    for (const job of jobs) {
      if (running.has(job)) continue;
      running.add(job);
      Promise.resolve()
        .then(job.run)
        .catch((error: unknown) => console.error(`Job ${job.name} failed:`, error))
        .finally(() => running.delete(job));
    }
  };
  tick();
  const timer = setInterval(tick, everyMs);
  return () => clearInterval(timer);
}
