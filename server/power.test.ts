import assert from 'node:assert/strict';
import { test } from 'node:test';
import { env } from './env.ts';
import { bootCommand, commandLine, offCommand, sshArgs } from './power.ts';

// Only the builders are used here: nothing is started or sent.
const system = { address: 'lab-linux.invalid', sshUser: 'labuser', sshPort: 2222 };
const line = (args: string[]) => commandLine(['ssh', ...args]);

test('the turn-off command of Linux, Windows and macOS, with every ssh option', () => {
  const start =
    'ssh -o BatchMode=yes -o ConnectTimeout=5 -o ServerAliveInterval=2 -o ServerAliveCountMax=2 ' +
    '-o StrictHostKeyChecking=accept-new -o UserKnownHostsFile=';
  const linux = line(sshArgs(system, offCommand('linux')));
  assert.ok(linux.startsWith(start), linux);
  assert.ok(
    linux.endsWith(`known_hosts -i ${env.sshKey} -p 2222 labuser@lab-linux.invalid "sudo poweroff"`),
    linux,
  );
  const windows = line(sshArgs({ ...system, sshPort: null }, offCommand('windows')));
  assert.ok(windows.endsWith('-p 22 labuser@lab-linux.invalid "shutdown /s /t 0"'), windows);
  const mac = line(sshArgs(system, offCommand('macos')));
  assert.ok(mac.endsWith('labuser@lab-linux.invalid "sudo shutdown -h now"'), mac);
  for (const os of ['ios', 'android'] as const) {
    assert.throws(() => offCommand(os), /A phone cannot be turned off over SSH/, os);
  }
});

test('the boot command reboots into the entry only on a machine that just started', () => {
  assert.equal(
    sshArgs(system, bootCommand('osprober-efi-TEST-0001')).at(-1),
    `[ "$(cut -d. -f1 /proc/uptime)" -lt 600 ] && sudo grub-reboot 'osprober-efi-TEST-0001' && sudo reboot`,
  );
});

test('a value outside its pattern is refused before any command is built', () => {
  const bad = [
    { address: 'tower;reboot' },
    { address: '-oProxyCommand=x' },
    { address: 'a b' },
    { sshUser: null },
    { sshUser: 'me you' },
    { sshUser: 'me;x' },
    { sshUser: '-l' },
    { sshPort: 0 },
    { sshPort: 70000 },
    { sshPort: 2.5 },
  ];
  for (const part of bad) {
    assert.throws(() => sshArgs({ ...system, ...part }, 'true'), /is not valid/, JSON.stringify(part));
  }
  for (const entry of [null, '', "x' && reboot '", 'two words', 'a;b', 'x'.repeat(81)]) {
    assert.throws(() => bootCommand(entry), /The boot entry is not valid/, String(entry));
  }
});
