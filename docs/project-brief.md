# HouseManager: project brief

Read this before planning or building anything. It holds the original request, what is
already decided and why, what was rejected and why, and what is still open. Do not
re-open a decided point unless the owner asks. Edit this file when a decision changes.

Device names, IP and MAC addresses, the Notion key and SSH keys never go in this
repository: it is public. Real values live in git-ignored local files.

## Status (2026-12-23)

- The build has started. Step 1 (shell and shared components) is done; the Devices and
  Reminders tabs are being built side by side; see "Build order". Finished steps are
  committed on `main`.
- Done before it: questions to the owner, an inventory of the Raspberry Pi, container
  probes on the Pi (`probes/pi-container/`), research on Notion notifications and on power
  control, an independent design proposal, three style mockups, a second version of the
  chosen one and a page of row options (`mockups/`).
- The owner picked the Soft style, then by letter on the row-options page: size XS,
  device rows A, reminder rows A without the opening panel, form 2 (see "Look and feel").
- The Notion notification test is done (see D3).
- The build plan was reviewed by two independent critics and amended with the owner's
  picks; the owner approved it in advance.

## Original request

The owner's first message, word for word (Spanish). The link to a shared Claude chat is
left out because this repository is public; agents could not read that chat anyway
(Cloudflare blocks it), so the owner still has to paste its relevant part.

> [link to a shared Claude chat]
>
> Quiero hacer una pequeña aplicación web que va a correr en la Raspberry. La idea es hacerla en React o algo ligerito, casi sin muchas dependencias, pero que pueda usar componentes. Digo sin muchas dependencias porque quiero que se quede sencilla y ligera.
>
> Si por ejemplo hay que añadir alguna gráfica o algún componente chulo que ya esté optimizado y no haga falta que lo hagamos nosotros a mano, bien. Pero si es de una librería, que esa librería tampoco traiga muchas cosas.
>
> Hay que encontrar ese punto óptimo entre no tener que rehacer todo, usando componentes que ya existen y mirando las librerías que tienes en la `skill` para importar componentes existentes, pero quizás aislarlos, mantenerlos simples y así no depender de librerías grandes.
>
> Quiero que sea una página web que viva dentro de la Raspberry y haga lo siguiente:
>
> La aplicación debe gestionar mis dispositivos y mostrar un panel con los dispositivos que yo quiera dentro de mi Tailscale. Debe monitorear si están encendidos o apagados y tener un botón de encender o apagar.
>
> En el caso de mi servidor principal, que tiene Windows y Ubuntu (con Ubuntu como principal), la aplicación tendrá un botón desplegable para elegir cuándo encenderlo. Por defecto, se selecciona Ubuntu, y tiene un pequeño desplegable al lado con opciones de despliegue.
>
> Cada uno de estos dispositivos tendrá una fila dentro de este dashboard donde se mostrarán las opciones de encender/apagar y el estado. Cada minuto, se le hará un ping. Si el ping falla, se esperará unos segundos y se repetirá, para saber el estado de la máquina sin necesidad de avisos, solo para saber qué está pasando al entrar al dashboard. El ping se realizará por Ethernet, red local y Tailscale, ya que son las dos formas en las que tengo mis cosas conectadas en casa.
>
> Quiero poder añadir fácilmente nuevos dispositivos desde la interfaz. Para ello, debe haber una opción para poner la IP dentro del Tailscale o el nombre que le da Tailscale, y luego la IP dentro de la red. Si no se pone la IP de la red, no pasa nada, por defecto se escanea solo el Tailscale, ya que va a ser donde voy a utilizar la mayoría de dispositivos. Pero en el caso de querer añadir la IP dentro de la red, también se debería escanear.
>
> Estas filas se deben poder desplegar para dar más detalles sobre esa máquina, ya que me gustaría que pueda añadir información sobre el nombre, el hardware y cosas del hardware. Sobre todo, una minigrafía de cómo ha ido respondiendo en las últimas 24 horas a los pings para saber si ha tenido algún fallo. En caso de que el ping falla varias veces y se dé la máquina por muerta, en vez de hacerse cada minuto, se debería hacer cada 30 minutos o algo así.
>
> ---
>
> Necesito que la aplicación tenga varias pestañas y paneles a lo largo del tiempo. Por lo tanto, los paneles deben estar bien separados, mantener una estructura similar, reutilizar componentes y compartir el mismo overlay. Para navegar entre ellos, bastará con un menú o unas pestañas en la parte superior. Dado que en el futuro habrá más pestañas, el diseño debe ser escalable y asequible.
>
> En esta segunda tab lo que hay que añadir es una tab de recordatorios.
>
> Fíjate que te he adjuntado un chat de Claude en el cual también hay una tabla de Notion. La cosa sería eliminar un par de celdas de esa tabla que no hacen falta y hacer en esta parte de la aplicación de forma genérica, es decir, que no sea solo para la página de Notion que te he mencionado ahí, sino para más, un sistema de recordatorios en el cual cada equis tiempo o según unas reglas que yo pueda elegir se haga un edit en el Notion o como se explique en el chat de Claude, que el chat de Claude se explica cosas, de algo para que yo reciba una notificación a través de Notion. Si no me equivoco, explicaba que se podía hacer ciertos días de la semana un comentario falso dentro de una entrada de una página para que dicha celda me mande un recordatorio, como por ejemplo lo de las plantas, entonces cada ciertos días de la semana yo recibo un recordatorio.
>
> Lo más seguro es que te haga falta una clave de Notion, entonces vamos a hacer dos cosas. Yo te la daré, pero después en la aplicación debe de poder cambiarse sin ningún problema para que cualquier otro usuario añada su clave de Notion. Te la daré yo para que hagas pruebas y mires si todo funciona. Esto lo haremos como una segunda parte, es decir, vas a hacer tú primero los mockups y tal y la primera parte de la aplicación como la estructura. En la segunda parte harás la primera tab y luego aquí en la segunda harás todo esto. Lo del Notion es porque me gustaría mantener toda la información, como lo de las plantas, centralizado en Notion y simplemente venir aquí, especificar de alguna forma, quizás con el ID de la página que se genera en cada una de las filas de una tabla, qué es lo que quiero y que se vaya repitiendo de forma cíclica sin yo tener que hacer nada.
>
> ---
>
> Quiero que utilices tus skills de UI para primero hacer un par de mockups de cómo sería esto, diferentes estilos, formas, colores. Me gustaría modo oscuro y modo claro desde el principio. Utiliza TypeScript y Tailwind para hacer la aplicación. Puedes ver la aplicación del Honeyhold. Para el stack, no creo que haga falta una base de datos. Se puede estar escribiendo todo en un archivo en local, quizás en un JSON sin ningún problema de lectura y escritura, en el cual se vaya escribiendo todo. De hecho, me gustaría que todo esto se hiciese también en Git, entonces el versionado de la aplicación bastará ahí y este archivo JSON que hace de base de datos también puede estar en el GitHub. No sé, pregúntame alguna cosa más si quieres sobre cómo hacer la aplicación.
>
> Si se puede hacer de forma muy ligera, me gustaría dockerizar la aplicación para que sea independiente del sistema en el que está corriendo. Ahora mismo en la Raspberry está corriendo un Nginx, por lo que no tiene sentido mantener los dos, pero es para que veas lo ligero que quiero que sea todo, ya que en la Raspberry debe estar paradito hasta que se le pida uso.
>
> La cosa es eso, que la aplicación quizás tenga otras cosas y lo de hacer simples, ya sea scripts corriendo cada X tiempo o alguna tab más, alguna pestaña más, por lo que debe de ser fácilmente escalable y adaptable para generar crons o lo que sea. Lo principal sí que es poder controlar los diferentes dispositivos que tenga en la red, así que eso.
>
> Tienes todos los patrones y las formas en las que debes de construir ya listadas dentro de tu skill, dentro de tu workflow, por lo que usa adecuadamente sus agentes y todo lo que te haga falta. Obviamente, primero tienes que hacer un plan. Revisaré yo todo al final. Solo revisaré ahora los mockups que me des antes de darte el visto bueno. Cuando se pongan a construir los agentes pequeñitos y la UI, deben de mantener y de usar adecuadamente todas las skills de diseño para evitar que se rompa nada y que todo sea consistente, esté bien dibujado, esté todo bien bonito, etcétera, etcétera.
>
> also Icons and all you can check the https://phosphoricons.com/ and ifnot whatever I have on the artifacts skill

## Requirements, as understood

| ID | Requirement | Source |
| --- | --- | --- |
| R1 | A small web app that lives on the Raspberry Pi in Docker, in TypeScript with Tailwind and reusable components, few dependencies, quiet until someone opens it. | Request |
| R2 | One shared shell with tabs at the top that scales to more tabs, light and dark themes from day one, Phosphor icons, English only. | Request; owner's answer |
| R3 | One row per device with its status, an on/off button, and an expandable panel with name, hardware notes and a chart of the last 24 hours of pings. | Request |
| R4 | Ping every device each minute over Tailscale and, when a LAN IP is set, over the LAN too. On a failure wait a few seconds and retry. After several failures treat the device as down and check it every 30 minutes. No alerts. | Request |
| R5 | Add, edit and remove devices from the interface: Tailscale name or IP required, LAN IP optional. | Request |
| R6 | Turn devices on and off the way the Pi's existing scripts do: Wake-on-LAN from the Pi to turn on, a command over SSH to turn off. | Owner's answer |
| R7 | The dual-boot server gets a split button: "Turn on" boots Ubuntu by default, a small dropdown picks Windows. | Request |
| R8 | A Reminders tab with generic rules: on a chosen schedule, make Notion notify the owner about a Notion page, such as one plant in the plants table. The information itself stays in Notion. | Request |
| R9 | Anyone using the app can enter and change the Notion key in the interface. The key never goes to Git. | Request |
| R10 | Everything is stored in JSON files, no database. Git holds only an example data file; real names, IPs and rules stay in a local git-ignored file. | Owner's answer |
| R11 | Open to anyone on the home network or tailnet, no login. | Owner's answer |
| R12 | A new tab or a new scheduled job is cheap to add later. | Request |
| R13 | Deployed to the Pi over SSH at the end, replacing n8n there: export its workflows as a backup, then stop it. | Owner's answers |
| R15 | Each device can have a power schedule: a time to turn on and a time to turn off, set from the page. Not for the Raspberry Pi, which cannot turn itself back on. | Owner's answer, 2026-12-23 |
| R16 | The Raspberry Pi is a device too, with a turn-off button only. Turning it off stops the app; it comes back by unplugging and plugging it. Its row shows a small "This host" flag, and it has no power schedule. | Owner's answer, 2026-12-23 |
| R14 | Never really power the dual-boot server off or on during agent work. Power buttons are tested up to the exact command; the owner presses the real ones. | Owner's answer |

## Decided: what and why

Settled with the owner:

- **Real data stays local.** The repository is public. It ships an example data file; the
  file in use is git-ignored. The owner first chose to commit the real file and then
  corrected that.
- **No login.** The app is reachable only from the home network and the tailnet, and the
  owner prefers the simplest setup.
- **English-only interface.** One language keeps the app small and every screen is
  checked once.
- **Power works the way the Pi's scripts already do.** They are tested and in use: a
  Wake-on-LAN packet turns the server on; to boot Windows the server is woken, then told
  over SSH to boot Windows once (`grub-reboot`) and restart; turning off is `poweroff` or
  `shutdown` over SSH on whichever system answers.
- **The app replaces n8n on the Pi.** n8n takes about half of the Pi's memory and is used
  only to trigger those scripts. Its workflows are exported as a backup before it is
  stopped, at deploy time.
- **Deploy over SSH at the end.** Wake-on-LAN only works when sent from inside the home
  network, so the final live test must run on the Pi.
- **Agents never send a real power command to the dual-boot server.** Agents run on that
  machine, so a shutdown kills their session. The owner does the real clicks.
- **Three mockup styles first, then the build.** The owner reviews the mockups now and
  everything else once at the end, so there is no stop after each build step.
- **Build order:** shell and structure, then the Devices tab, then the Reminders tab.

Design positions agreed between the planner and an independent proposal written without
seeing the planner's draft. The owner has not signed them off yet; they go into the plan:

- **One Node 24 process in one container** serves the page, the JSON API and the
  scheduled jobs. One thing to run and watch on a Pi with under 1 GB of memory. A bare
  HTTP server in that container idles at about 56 MB (measured on the Pi).
- **Host networking for the container.** Wake-on-LAN is a broadcast on the home network
  and pings must go out through the Pi's own Tailscale and LAN interfaces.
- **Vite, TypeScript and Tailwind v4 for the interface**, built once; the Pi only hands
  out static files.
- **The 24-hour chart is one hand-drawn SVG strip, no chart library.** It is a row of
  coloured bars; a chart library would be the biggest dependency in the app.
- **Phosphor icons imported one by one**, so only the icons in use are shipped.
- **Ping history is a fixed ring of 1,440 minute slots per route**, in its own file,
  saved every few minutes. Size never grows and it is never committed.
- **Three kinds of file:** device and reminder settings, ping history and run state,
  and secrets (the Notion key). Writes are atomic (write a temp file, then rename).
- **Power actions are structured** (wake, shut down, boot a system). The interface never
  takes a free shell command, because the app has no login.
- **Reminders never fire twice after a restart**, and send at most the latest missed one.
- **A new tab is one folder and one line in a tab list; a new scheduled job is one entry
  in the scheduler.** That is what "scalable" means here, nothing more.

Decided in the build plan (reviewed by two critics, then amended with the owner's picks):

- **The server is TypeScript that Node 24 runs directly**, with `node:http` and no server
  dependency. No server build step, nothing to update but Node.
- **The interface is React 19 with Vite, Tailwind v4 and Phosphor icons**, and nothing
  else: no router (two hash routes), no state or data-fetching library. The page asks the
  server for the state every 10 seconds while it is visible.
- **Four data files:** settings (devices, schedules, reminders), ping history, a journal
  (what was sent or run) and secrets. The journal is written before the action it
  records, so nothing is sent twice after a crash. A file that cannot be read is put
  aside under a new name and reported in a banner, never overwritten.
- **Power is in "dry run" unless a setting says otherwise** (`HM_POWER_DRY_RUN=0`). In dry
  run a button records the exact command it would send and sends nothing. The check sits
  in the three functions that really send (Wake-on-LAN, SSH, script), nowhere else.
- **How a device is turned on and off is chosen per device** in two dropdowns: "Turn on
  with" (nothing, a Wake-on-LAN packet, a script) and "Turn off with" (nothing, a command
  over SSH, a script). With "nothing" in both, the row says "Watch only".
- **Scripts live in `power-scripts/`** in the repository and are picked from a list of the
  files there. A script name is never typed into the page: the app has no login, so
  nothing typed in the page may become a command. The folder ships an example that sends
  a Wake-on-LAN packet.
- **"Pick from the network" reads what the machine already knows:** the tailnet's devices
  from the local Tailscale service and the home-network addresses and MACs the machine
  has seen. The app never scans the network.
- **The machine the app runs on is flagged "This host"** and can only be turned off, never
  on, and has no power schedule. The server enforces it, not only the page.
- **Each device can have a power schedule** (a turn-on time and a turn-off time with
  weekdays). A missed time is skipped, never replayed later.
- **A reminder is one line added to the Notion page that mentions the key's owner.** The
  app removes its line when it sends the next one for that reminder, or after 24 hours.
  A reminder missed by less than 24 hours is sent late once; older ones are skipped; one
  whose outcome is unknown is never sent again by itself.
- **Requests are checked because there is no login:** the `Host` must be an address or a
  known name, changes must be JSON from the app's own page, and only the built interface
  is served as files.
- **Port 8080, plain HTTP inside the home network and the tailnet.** Never behind
  `tailscale serve` or Funnel.
- **Shared components are built once, in step 1,** with a page `#/kit` that shows each in
  every state. Both tabs only assemble them, and UI checks inspect them there.

## Rejected: what and why

- **A database.** The owner asked for JSON files, and the data is a handful of devices
  and rules.
- **A chart library (Recharts and similar).** Too heavy for one strip of bars.
- **A component library.** The app needs about ten small components; own ones keep the
  dependencies near zero. HoneyHold does the same.
- **Committing the real data file.** Public repository.
- **A login screen or password.** The owner chose none.
- **A language switch.** English only.
- **Running n8n next to the app.** Memory on the Pi, and two things able to press the
  same power buttons.
- **A second process or container for the scheduler, or system cron.** One process is
  enough and keeps the app independent of the host.
- **Free shell commands typed in the interface.** Anyone on the network could run
  anything on the Pi.
- **HTTPS, origin checks and anti-forgery tokens** (from the independent proposal): only
  partly taken. The plan keeps the cheap checks and leaves HTTPS out, since access is
  limited to the home network and the tailnet. Not signed off by the owner yet.
- **Notion automations and date reminders as the trigger.** Automations need a paid
  plan, and date reminders cannot be set through the API.
- **The older network-boot (TFTP `grub.cfg`) way of choosing the system.** The scripts in
  use on the Pi use `grub-reboot`; they are the truth.

## Found, so nobody has to look again

- **The Pi:** Raspberry Pi 3B+, Debian 13 (64-bit ARM), about 900 MB of memory with
  roughly 430 MB free while n8n runs, Docker and Compose installed, no Node on the host.
  nginx is installed but not running; what runs is n8n in Docker.
- **The probe passed** on the Pi inside a `node:24-bookworm-slim` container with host
  networking: ping works without extra privileges for a Tailscale IP, a LAN IP and a
  Tailscale name; a dead address reports a clean failure; the SSH port can be checked;
  a UDP broadcast socket opens. See `probes/pi-container/`.
- **Power:** Wake-on-LAN can be sent from Node itself (`dgram`), no extra tool. Windows
  "Fast Startup" can block Wake-on-LAN after a full shutdown.
- **Notion, from documentation only, not yet tried live:** no document proves that a
  comment written by an integration notifies anyone. The best documented triggers are a
  mention of the person in a line added to the page, or setting a Person property. A
  comment that mentions the person is unproven. The page must be shared with the
  integration. Only the owner can see whether a notification arrived, so this needs a
  live test with the owner's key before the Reminders tab is designed.
- **HoneyHold, the reference app:** React, Vite, TypeScript, Tailwind with colour tokens
  as CSS variables, a `dark` class on the page set before first paint, own small
  components and an own icon wrapper.

## Answered questions (2026-12-23)

| ID | Question | Owner's answer |
| --- | --- | --- |
| D1 | Mockup style | **Soft**, with changes listed under "Look and feel" below |
| D2 | When to give the Notion key | Now, before the plan is final |
| D3 | Which Notion action | Settled by a live test with the owner (2026-12-23): the app adds one line to the page that mentions him, followed by the message. Only that reached his Notion inbox and his phone; comments, with or without a mention, did not notify. The app removes its line when it sends the next reminder for that page or after 24 hours, whichever comes first; removing the line does not cancel the notification. |
| D4 | Who is notified | The person who gave the Notion key, for every reminder. No dropdown per reminder. |
| D5 | Columns of the plants table | The owner removes the unneeded columns himself. Agents do not change the table's columns. |
| D6 | Schedule types | Weekdays, every N days, and a day of the month, each with a time |
| D7 | Missed reminders | Send the latest missed one if under 24 hours late, skip older ones |
| D8 | React 19 or Preact | React 19 |
| D9 | Devices with power buttons | Only the dual-boot server for now, since no other device is there to test. The Pi gets a turn-off button (R16). New: power schedules (R15). |
| D10 | Git | Personal repository: no extra branches, no pull requests, everything on `main` |

## Look and feel (owner's feedback on the Soft mockup)

- **State and power action follow the owner's page hub, and only in this:** each row has
  one fixed-width button that carries the action and its progress ("Turn off", "Turn on",
  "Starting…", "Watch only"), and an icon tile for the device with a small state badge
  on its corner. No status pill with a word.
- **No pill or round controls.** Every button, tab, segmented control, switch and input is
  a rectangle with rounded corners, one radius for all.
- **Lists are one container:** rounded at the top of the first row and the bottom of the
  last, straight lines between rows.
- **Tabs sit in the top bar**, between the app name and the theme switch. No second row.
- **Turning off asks first**, in a dialog in the middle of the page.
- **Colours:** the olive green and brick red of the light theme are replaced; the dark
  theme's green must read as green. The rest of the palette stays.
- **Reminders tab:** same structure, one shared schedule selector, tidier layout and buttons.

Second round, on version 2 and the row-options page (`mockups/row-options/`):

- **Size XS:** about 14% smaller than version 2.
- **Device row (option A):** a chevron at the far left opens the whole row; icon tile with
  state badge; the name with the "This host" chip; one description line; the routes with
  how long ago each answered ("12 s ago"), no milliseconds; the power button at the right
  with a soft fill.
- **Open device row:** the 24-hour chart, then "Power schedule", "Hardware" and "Notes",
  each a section that folds on its own.
- **Chart:** continuous bars, a faint line every hour and a stronger one at each time label.
- **Reminder row (option A, no opening panel):** switch, name, one description line, the
  last result, and one "Manage" button at the right that opens the reminder's dialog.
- **Device form (form 2):** one wide two-column dialog with placeholders and the two power
  dropdowns. It has to feel like a serious tool.
- **Dialogs** sit in the centre over a plain dark backdrop. **Warnings** are one compact
  line across the full width.

## Build order

1. **Shell.** The empty app in the chosen style: top bar, tabs, themes, every shared
   component with its `#/kit` page, the small server, the JSON files, Docker. Test: it runs in its container
   and both tabs open in light and dark at phone and desktop widths.
2. **Devices: watch.** Add, edit and remove devices; the minute ping with retry and the
   30-minute slow mode; the 24-hour chart. Test: real devices plus one dead address,
   through retry, down and recovery, and across a restart.
3. **Devices: power.** Turn on, turn off and the system picker. Test: every button up to
   the exact command it would send, compared with the Pi's scripts. Real clicks wait for
   the owner.
4. **Reminders.** Notion key screen, reminder rules, the scheduler, "Send now". Test: a
   real reminder on a test page and on one plant, with the Notion action the live test
   proved.
5. **On the Pi.** Deploy over SSH, back up n8n's workflows and stop n8n, run every test
   again there. Then the owner's final review, including the real power clicks.

Agents test the real app on the build machine and on the Pi, against real devices and
real Notion. Two things only the owner can do: say whether a Notion notification
arrived, and press the real power buttons.

## Rules for agents working here

- Follow the mockup the owner picks; build every screen from shared components (one
  device row, one status mark, one power button, one tab bar) and fix the shared one
  instead of copying it.
- Draw the flow of each screen first (forward and back paths) and walk every arrow in
  the running app before reporting it done.
- Check light and dark, phone and desktop widths, Back and Esc, small hit areas, labels
  that do not fit, and layout that moves when a state changes.
- Never put a real device name, address, key or the Notion key in a commit.

## What is not in this repository

Private working notes, the full independent proposal, the mockup brief and the
screenshots stay on the build machine in the repository's private agent-memory folder,
because they hold real names and addresses.
