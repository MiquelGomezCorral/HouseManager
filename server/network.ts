// What "Pick from the network" offers (P35): tailnet machines and recently seen LAN devices.
import { once } from 'node:events';
import { readFile } from 'node:fs/promises';
import { type IncomingMessage, request } from 'node:http';
import { json } from 'node:stream/consumers';
import type { NetworkView } from './devices-types.ts';
import { env } from './env.ts';
import { isHostName, isIpv4, isMac, isRecord, isString } from './validate.ts';

type Machine = NonNullable<NetworkView['tailscale']>[number];

/** One machine of Tailscale's status, when it has a name that can be used as an address. */
function machine(value: unknown): Machine[] {
  if (!isRecord(value)) return [];
  const hostName = isString(value.HostName) ? value.HostName : '';
  // The first label of the MagicDNS name is what resolves; the host name can differ from it.
  const address = (isString(value.DNSName) && value.DNSName.split('.')[0]) || hostName;
  if (!isHostName(address)) return [];
  const ips = Array.isArray(value.TailscaleIPs) ? value.TailscaleIPs : [];
  return [
    {
      name: hostName || address,
      address,
      ip: ips.find(isIpv4) ?? '',
      os: isString(value.OS) ? value.OS : '',
      online: value.Online === true,
    },
  ];
}

async function tailscaleMachines(): Promise<NetworkView['tailscale']> {
  try {
    const asked = request({
      socketPath: env.tailscaleSocket,
      path: '/localapi/v0/status',
      headers: { host: 'local-tailscaled.sock' },
      signal: AbortSignal.timeout(2000),
    }).end();
    const [response] = (await once(asked, 'response')) as [IncomingMessage];
    const status: unknown = await json(response);
    if (response.statusCode !== 200 || !isRecord(status) || !isRecord(status.Self)) return null;
    const peers = isRecord(status.Peer) ? Object.values(status.Peer) : [];
    return [status.Self, ...peers]
      .flatMap(machine)
      .sort((a, b) => Number(b.online) - Number(a.online) || a.address.localeCompare(b.address));
  } catch {
    // No Tailscale, no access to its socket, or an answer that is not what was asked for.
    return null;
  }
}

/** The complete entries of this machine's ARP table: what it has talked to lately. */
async function lanDevices(): Promise<NetworkView['lan']> {
  const table = await readFile('/proc/net/arp', 'utf8').catch(() => '');
  const found = table
    .split('\n')
    .slice(1)
    .flatMap((line) => {
      const [ip, , flags, mac, , port = ''] = line.trim().split(/\s+/);
      const complete = (Number(flags) & 2) !== 0 && mac !== '00:00:00:00:00:00';
      // Docker's own bridges list containers, not machines.
      const docker = /^(docker|br-|veth)/.test(port);
      return isIpv4(ip) && isMac(mac) && complete && !docker ? [{ ip, mac }] : [];
    })
    .sort((a, b) => a.ip.localeCompare(b.ip, 'en', { numeric: true }));
  // A machine on two of this one's interfaces is listed once.
  return found.filter((entry, at) => entry.ip !== found[at - 1]?.ip || entry.mac !== found[at - 1].mac);
}

export async function readNetwork(): Promise<NetworkView> {
  const [tailscale, lan] = await Promise.all([tailscaleMachines(), lanDevices()]);
  return { tailscale, lan };
}
