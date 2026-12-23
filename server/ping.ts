// One echo request (P11), at most eight of them running at once.
import { spawn } from 'node:child_process';
import { isHostName } from './validate.ts';

const AT_ONCE = 8;
let running = 0;
const waiting: (() => void)[] = [];

function echo(address: string): Promise<boolean> {
  return new Promise((resolve) => {
    // An argument list, never a shell. The timeout ends a name lookup that hangs.
    const child = spawn('ping', ['-c1', '-W2', address], { stdio: 'ignore', timeout: 5000 });
    child.on('error', (error) => {
      console.error(`ping cannot run: ${error.message}`);
      resolve(false);
    });
    child.on('close', (code) => resolve(code === 0));
  });
}

/** Whether the address answered. Never rejects. `wanted` is asked before the process starts. */
export async function ping(address: string, wanted: () => boolean): Promise<boolean> {
  // Checked again before use (P15): the settings file can be edited by hand.
  if (!isHostName(address)) return false;
  while (running >= AT_ONCE) await new Promise<void>((resolve) => waiting.push(resolve));
  if (!wanted()) {
    // The slot this one was woken for goes to the next in line.
    waiting.shift()?.();
    return false;
  }
  running++;
  try {
    return await echo(address);
  } finally {
    running--;
    waiting.shift()?.();
  }
}
