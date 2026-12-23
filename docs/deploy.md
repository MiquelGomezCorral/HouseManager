# Deploy to the Pi

## Deploy

```sh
scripts/deploy.sh <pi-user>@<pi-host>
```

It builds the interface on your machine, copies the app to `~/housemanager/` on the Pi and runs
`docker compose up -d --build` there. It needs SSH key access, `rsync` on both ends and Docker
Compose on the Pi.

Before the first deploy, write `~/housemanager/.env` on the Pi with the names you open the app by
(IP addresses need no entry):

```sh
HM_ALLOWED_HOSTS=<pi-name>,<pi-name>.<tailnet>.ts.net
```

The app is at `http://<pi-host>:8080`. It has no login: never put it behind `tailscale serve` or
Funnel.

## Data

All in `~/housemanager/data/` on the Pi: `config.json` (devices, reminders), `secrets.json`
(Notion key), `journal.json` and `history.json`. A deploy never touches `data/` or `.env`.
Run `docker compose down` before editing `config.json` by hand, or the app may overwrite it.

## Dry run

Power actions send nothing unless `HM_POWER_DRY_RUN` is exactly `0`. To switch them on, add
`HM_POWER_DRY_RUN=0` to `.env` and run `docker compose up -d` in `~/housemanager/`.

## Memory limit

If Compose prints `Limitation discarded`, the Pi's kernel has memory limits off, so the 256 MB
limit does nothing. Adding `cgroup_enable=memory` to the single line in
`/boot/firmware/cmdline.txt` and rebooting should turn them on (not tried yet).

## Bring n8n back

n8n's container was removed. Its folder, data volume and image are still on the Pi.

```sh
cd ~/n8n
sudo docker compose up -d                # sudo: it mounts ~/.ssh, and that was root's
sudo tailscale funnel --bg <n8n-port>    # only to make it public again
```

The backup is in `~/n8n-backup-<date>/`, needed only if the folder or the volume is lost:

```sh
tar -xzf ~/n8n-backup-<date>/n8n-folder.tar.gz -C ~      # the folder
cd ~/n8n && sudo docker compose create                   # an empty volume, if it is gone
sudo tar -xzf ~/n8n-backup-<date>/n8n-data-volume.tar.gz \
  -C "$(sudo docker volume inspect n8n_n8n_data -f '{{.Mountpoint}}')"
sudo docker compose up -d
```

`workflows.json` and `credentials.json` are n8n's own exports. The credentials in them are
encrypted with a key that is in the volume archive.
