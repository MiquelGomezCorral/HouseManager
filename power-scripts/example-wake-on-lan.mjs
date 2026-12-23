// An example turn-on script: three Wake-on-LAN packets to the device's MAC address.
import { createSocket } from 'node:dgram';

const { HM_ACTION, HM_MAC = '' } = process.env;
if (HM_ACTION !== 'on') throw new Error('This script only turns a device on.');
if (!/^([0-9a-f]{2}:){5}[0-9a-f]{2}$/i.test(HM_MAC)) throw new Error('This device has no MAC address.');

// A magic packet is six 0xff bytes and then the address sixteen times.
const address = Buffer.from(HM_MAC.replaceAll(':', ''), 'hex');
const packet = Buffer.concat([Buffer.alloc(6, 0xff), ...Array(16).fill(address)]);

const socket = createSocket('udp4');
socket.bind(() => {
  socket.setBroadcast(true);
  let left = 3;
  for (let i = 0; i < 3; i++) {
    socket.send(packet, 9, '255.255.255.255', (error) => {
      if (error) throw error;
      if (--left === 0) socket.close();
    });
  }
});
