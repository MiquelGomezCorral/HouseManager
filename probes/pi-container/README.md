# Pi container probe

Planning probe (2026-12-22). Proves that a Node container with host networking on the Pi
can do what the app needs, without sending any power command.

Put your own addresses in a `probe.env` file (not committed): `TAILNET_IP`, `LAN_IP`,
`TAILNET_NAME`, `DEAD_IP`, `SSH_HOSTS` (comma-separated) and optionally `SSH_PORT`.
Then run from a machine with SSH access to the Pi:

```sh
ssh <user>@<pi> 'mkdir -p /tmp/hm-probe'
scp probe.mjs probe.sh probe.env <user>@<pi>:/tmp/hm-probe/
ssh <user>@<pi> 'docker run --rm --network host --env-file /tmp/hm-probe/probe.env -v /tmp/hm-probe:/probe:ro node:24-bookworm-slim sh /probe/probe.sh'
```

Result on the Pi 3B+ (Debian 13, aarch64): Node v24.24.0 runs; ping works for a Tailscale
IP, a LAN IP and a Tailscale name; a dead host reports 100% loss; the SSH port answers on
the running system of the dual-boot PC and times out on the other; a UDP broadcast socket
opens; idle memory of a bare HTTP server is about 56 MB RSS.
