import http from 'node:http'; import net from 'node:net'; import dgram from 'node:dgram';
const port = Number(process.env.SSH_PORT ?? 22);
http.createServer((q, s) => s.end('ok')).listen(18080);
for (const host of process.env.SSH_HOSTS.split(',')) {
  const c = net.connect({ host, port, timeout: 2000 }, () => { console.log(`tcp ${port} ${host}: open`); c.destroy(); });
  c.on('error', (e) => console.log(`tcp ${port} ${host}: ${e.code}`));
  c.on('timeout', () => { console.log(`tcp ${port} ${host}: timeout`); c.destroy(); });
}
const u = dgram.createSocket('udp4');
u.bind(() => { u.setBroadcast(true); console.log('udp broadcast socket ok, no packet sent'); u.close(); });
setTimeout(() => { const m = process.memoryUsage(); console.log('idle rss MB', (m.rss / 1048576).toFixed(1), 'heap MB', (m.heapUsed / 1048576).toFixed(1)); process.exit(0); }, 6000);
