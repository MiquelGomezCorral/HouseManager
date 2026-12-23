// The one owner of environment values and their defaults.

function text(name: string, fallback: string): string {
  return process.env[name] || fallback;
}

function positive(name: string, fallback: number): number {
  const raw = process.env[name];
  if (!raw) return fallback;
  const value = Number(raw);
  if (!Number.isInteger(value) || value <= 0) {
    throw new Error(`${name} must be a positive whole number, got "${raw}"`);
  }
  return value;
}

export const env = {
  port: positive('HM_PORT', 8080),
  dataDir: text('HM_DATA_DIR', './data'),
  // Dry run unless exactly "0" (P17), so a typo never sends a real power command.
  powerDryRun: process.env.HM_POWER_DRY_RUN !== '0',
  allowedHosts: text('HM_ALLOWED_HOSTS', '')
    .split(',')
    .map((name) => name.trim().toLowerCase())
    .filter(Boolean),
  sshKey: text('HM_SSH_KEY', '/home/node/.ssh/id_rsa'),
  tailscaleSocket: text('HM_TAILSCALE_SOCKET', '/var/run/tailscale/tailscaled.sock'),
  scriptsDir: text('HM_SCRIPTS_DIR', './power-scripts'),
  // Timing values exist for tests only.
  watchRoundS: positive('HM_WATCH_ROUND_S', 60),
  watchRetryS: positive('HM_WATCH_RETRY_S', 5),
  watchDownS: positive('HM_WATCH_DOWN_S', 1800),
  startWindowS: positive('HM_START_WINDOW_S', 300),
  lineTtlS: positive('HM_LINE_TTL_S', 86400),
};
