// Whether a device is the machine this server runs on (P18).
import { lookup } from 'node:dns/promises';
import { isIPv4 } from 'node:net';
import { hostname, networkInterfaces } from 'node:os';

/**
 * True when one of the addresses is this machine: its own name, an address of one of its
 * interfaces, or a name that resolves to one. A failed lookup says nothing.
 */
export async function isThisHost(addresses: string[]): Promise<boolean> {
  const own = new Set(
    Object.values(networkInterfaces()).flatMap((list) => (list ?? []).map((each) => each.address)),
  );
  const isOwn = (ip: string) =>
    (isIPv4(ip) && ip.startsWith('127.')) || ip === '::1' || own.has(ip);
  const name = hostname().split('.')[0].toLowerCase();

  for (const address of addresses) {
    if (address.toLowerCase() === name || isOwn(address)) return true;
    const found = await lookup(address, { all: true }).catch(() => []);
    if (found.some((entry) => isOwn(entry.address))) return true;
  }
  return false;
}
