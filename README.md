# house-manager

A small web app to manage the devices of a house: see which computers and servers are up,
turn them on and off, and send reminders through Notion.

Reminders work. The Devices tab is still empty: nothing is checked or switched yet.

**There is no login.** Run it only on a home network or a tailnet, and never expose it to
the internet (no port forwarding, no public proxy, no Tailscale Funnel).

## Run locally

Needs Node 22.18 or newer, because the server runs TypeScript directly. The Docker image
uses Node 24.

```sh
npm install
npm run dev       # open http://localhost:5173, which reloads as you edit
```

To run it the way it runs in the container:

```sh
npm run build     # writes web-dist/
npm start         # open http://localhost:8080
```

`npm run check` runs the type check and the server tests.

## Run in Docker

The image does not build the interface, so build it on this machine first:

```sh
npm ci
npm run build
docker compose up -d --build
```

The container uses the host's network and runs as user 1000. It keeps its data in `./data`,
or in the folder named by `HM_DATA_DIR`. Create that folder before the first start:
otherwise Docker creates it as root and the app cannot write to it.

## Settings

| Variable | Default | What it does |
| --- | --- | --- |
| `HM_PORT` | `8080` | Port the app listens on. |
| `HM_DATA_DIR` | `./data` | Folder for the data files. With Docker, the folder on the host that is mounted into the container; write it as a path (`./scratch`, not `scratch`). |
| `HM_ALLOWED_HOSTS` | empty | Other host names the app answers to, separated by commas. IP addresses, `localhost` and the machine's host name always work. |
| `HM_POWER_DRY_RUN` | on | Power actions send nothing unless this is exactly `0`. No power action exists yet. |
| `TZ` | the machine's | Time zone of every schedule. Docker always uses `Europe/Madrid`, set in the `Dockerfile`. |
| `HM_LINE_TTL_S` | `86400` | Seconds a reminder's line stays on the Notion page before the app removes it. |

`HM_WATCH_ROUND_S`, `HM_WATCH_RETRY_S`, `HM_WATCH_DOWN_S` and `HM_START_WINDOW_S` are
timing values for tests. The app prints them at start and does not use them yet.

[`data/config.example.json`](data/config.example.json) shows the shape of `config.json`.

## Connect Notion

A reminder is a line the app adds to a Notion page. The line mentions one person, so Notion
notifies them.

1. In Notion's integration settings, create an internal integration. Allow it to read,
   insert and update content, and to read user information.
2. Copy its secret and paste it on the Reminders tab. The app keeps it in `secrets.json` in
   the data folder and never shows it again.
3. Share every page you want reminders on: open the page, click `•••` at the top right,
   choose **Connections** and add the integration.

If the workspace has several people, the tab asks who to notify.

A scheduled reminder that certainly did not reach Notion (no connection, or too many requests) is
tried again every 5 minutes, for up to 24 hours. One that may have arrived is never sent again.
Pressing Send now ends these retries, also when it fails.

## Component page

`#/kit` (for example `http://localhost:8080/#/kit`) shows every shared component in its
states, with made-up data. It is not in the tab bar.
