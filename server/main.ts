// Starts the one process: data files, API and interface, jobs.
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { env } from './env.ts';
import { createApp } from './http.ts';
import { jobs } from './jobs.ts';
import { sendsDone, stopSends } from './reminders-send.ts';
import { routes } from './routes.ts';
import { startScheduler } from './scheduler.ts';
import { data, openData } from './store.ts';

try {
  await openData(env.dataDir);
} catch (error) {
  console.error(`HouseManager cannot start: ${(error as Error).message}`);
  process.exit(1);
}

const server = createApp({
  routes,
  webRoot: fileURLToPath(new URL('../web-dist', import.meta.url)),
  allowedHosts: env.allowedHosts,
});
// Jobs start with the port: a second copy that cannot listen must never run one.
let stopScheduler = () => {};

server.on('error', (error) => {
  console.error(`HouseManager cannot listen on port ${env.port}: ${error.message}`);
  process.exit(1);
});
server.listen(env.port, () => {
  console.log(
    `HouseManager: port ${env.port}, data ${path.resolve(env.dataDir)}, ` +
      `power dry run ${env.powerDryRun ? 'on' : 'off'}, watch round ${env.watchRoundS} s, ` +
      `retry ${env.watchRetryS} s, down ${env.watchDownS} s, ` +
      `start window ${env.startWindowS} s, line ttl ${env.lineTtlS} s`,
  );
  stopScheduler = startScheduler(jobs);
});

let stopping = false;
async function stop(signal: NodeJS.Signals) {
  if (stopping) return;
  stopping = true;
  console.log(`${signal}: stopping`);
  // Docker kills after 10 s.
  setTimeout(() => process.exit(1), 8000).unref();
  stopScheduler();
  stopSends();
  const closed = new Promise((resolve) => server.close(resolve));
  // Idle keep-alive connections close at once; one in mid-request gets 2 s.
  setTimeout(() => server.closeAllConnections(), 2000).unref();
  await closed;
  try {
    await data.history.flush();
  } catch (error) {
    console.error('History was not saved:', error);
    process.exit(1);
  }
  await sendsDone();
  await Promise.all([data.config.idle(), data.journal.idle(), data.secrets.idle()]);
  process.exit(0);
}
process.on('SIGTERM', stop);
process.on('SIGINT', stop);
