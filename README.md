# house-manager

A small web app to manage the devices of a house: see which computers and servers are up,
turn them on and off, and send reminders through Notion.

Reminders work, and the Devices tab checks which devices are up and turns them on and off, by
hand or on a schedule. Power starts in dry run: nothing is sent until you switch that off.

**There is no login.** Run it only on a home network or a tailnet, and never expose it to
the internet (no port forwarding, no public proxy, no Tailscale Funnel).

## First run

The app starts empty: no devices, no reminders and no Notion key.

1. Open `http://<host>:8080`.
2. On **Devices**, press **Add device**. Give it a name and a kind, pick its Tailscale name or
   its LAN address from the lists, and choose how it is turned on and off ([Power](#power)).
3. On **Reminders**, press **Connect** and paste the Notion secret ([Connect Notion](#connect-notion)),
   then press **New reminder**.
4. Power is in dry run until `HM_POWER_DRY_RUN=0` is set ([Settings](#settings)): the buttons
   answer, but nothing is sent, and a line at the top says so.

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

`npm run check` runs the type check, the server tests and the format check.

## Folder map

- `server/`: the program that runs on the host. It answers the browser, watches and switches the
  devices and sends the reminders; its tests sit beside the code.
- `web/`: the interface you see in the browser.
- `data/`: where the app keeps its files while it runs; only the example is in Git.
- `power-scripts/`: your own scripts to turn a device on or off.
- `scripts/`: helper scripts. `deploy.sh` copies the app to the Raspberry Pi and restarts it.
- `docs/`: the project brief and the deploy guide.
- `web-dist/`: the built interface, written by `npm run build`; not in Git.

Inside `web/`, `main.tsx` starts the app and `App.tsx` is the frame around every tab. A **tab** is
one of the sections in the top bar (Devices, Reminders): a folder in `web/tabs/` and one entry in
`web/constants/tabs.ts`.

- `web/components/`: the pieces every tab can use, such as buttons, dialogs, lists and the header.
- `web/constants/`: fixed values: the list of tabs and the look of the lists.
- `web/functions/`: code that draws nothing, such as talking to the server, the address bar and
  shared hooks.
- `web/styles/`: the global styles: colors, sizes and both themes.
- `web/tabs/devices/`: the Devices tab: the list, a row, what an opened row shows and its dialogs.
- `web/tabs/devices/page/`: the add and edit device page, one file for each group of fields.
- `web/tabs/reminders/`: the Reminders tab.
- `web/tabs/reminders/page/`: the draft of the add and edit reminder page, and its "When to send" group.

In imports, `@/` is the top folder of the repository.

Code style: `npm run format` formats everything (Prettier), and `npm run check` refuses unformatted
code.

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

It also mounts `/var/run/tailscale` read-only, so that "Pick from the network" can list the
machines of the tailnet. Without Tailscale that list is unavailable and names are typed.
After Tailscale restarts, restart the app (`docker compose restart`), or the list stays unavailable.

To turn devices off over SSH, set `HM_SSH_KEY` in `.env` to a private key on the host that user
1000 can read and that has no passphrase, for example `HM_SSH_KEY=/home/me/.ssh/id_rsa`.

## Power

Each device has its own way to be turned on and off, chosen on its page:

- **Wake-on-LAN packet:** needs the MAC address, and Wake-on-LAN enabled on the device.
- **Shutdown over SSH:** the app's public key on the device, and `sudo` without a password
  for `poweroff` on Linux or `shutdown` on macOS. Booting into a second system, from a default
  Linux system, also needs it for `grub-reboot` and `reboot`.
- **Script:** a file from [`power-scripts/`](power-scripts/README.md), which says how to add one.

A device has one or more operating systems (Linux, Windows, macOS, iOS or Android), and one of
them is the default. macOS is untested on a real machine.

A phone (iOS or Android) can only be watched or driven by a script: it cannot be turned off over SSH.

The host, the machine the app runs on, can only be turned off.

## Settings

| Variable | Default | What it does |
| --- | --- | --- |
| `HM_PORT` | `8080` | Port the app listens on. |
| `HM_DATA_DIR` | `./data` | Folder for the data files. With Docker, the folder on the host that is mounted into the container; write it as a path (`./scratch`, not `scratch`). |
| `HM_ALLOWED_HOSTS` | empty | Other host names the app answers to, separated by commas. IP addresses, `localhost` and the machine's host name always work. |
| `HM_POWER_DRY_RUN` | on | Power actions send nothing unless this is exactly `0`. |
| `HM_SSH_KEY` | `/home/node/.ssh/id_rsa` | Private key for SSH. With Docker, the file on the host that is mounted there; unset, an empty one. |
| `HM_SCRIPTS_DIR` | `./power-scripts` | Folder of the power scripts. The Docker image carries its own copy. |
| `HM_TAILSCALE_SOCKET` | `/var/run/tailscale/tailscaled.sock` | Tailscale's socket, read for "Pick from the network". |
| `HM_WATCH_ROUND_S` | `60` | Seconds between two checks of a device. |
| `HM_WATCH_RETRY_S` | `5` | Seconds between the three tries of a check. |
| `HM_WATCH_DOWN_S` | `1800` | Seconds between two checks of a device that is down. |
| `HM_START_WINDOW_S` | `300` | Seconds a woken device shows as starting, and a boot into another system waits for it. |
| `TZ` | the machine's | Time zone of every schedule. Docker always uses `Europe/Madrid`, set in the `Dockerfile`. |
| `HM_LINE_TTL_S` | `86400` | Seconds a reminder's line stays on the Notion page before the app removes it. |

The three `HM_WATCH_` values and `HM_START_WINDOW_S` are there to speed up tests.

[`data/config.example.json`](data/config.example.json) shows the shape of `config.json`.

## Connect Notion

A reminder is a line the app adds to a Notion page. The line mentions one person, so Notion
notifies them.

1. Open Notion's [developer portal](https://app.notion.com/developers/connections) and press
   **New connection**. You must be an owner of the workspace.
2. Name it, choose **API token** as the authentication method and create it.
3. On its **Configuration** tab, allow it to read, update and insert content, and to read
   user information.
4. Copy the **API token** from that tab and paste it on the Reminders tab. The app keeps it
   in `secrets.json` in the data folder and never shows it again.
5. Share every page you want reminders on: open the page, click `•••` at the top right,
   choose **Connections** (it may be under **More**), then **Add connection**, and pick yours.
   Pages inside a shared page are shared too.

The Reminders tab shows these steps too: on the first screen, and later behind the `?` next
to its title.

If the workspace has several people, the tab asks who to notify.

A scheduled reminder that certainly did not reach Notion (no connection, or too many requests) is
tried again every 5 minutes, for up to 24 hours. One that may have arrived is never sent again.
Pressing Send now ends these retries, also when it fails.
