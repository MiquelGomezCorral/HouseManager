# HouseManager: project brief

Read this before planning or building anything. It holds the original request, what is
already decided and why, what was rejected and why, and what is still open. Do not
re-open a decided point unless the owner asks. Edit this file when a decision changes.

Device names, IP and MAC addresses, the Notion key and SSH keys never go in this
repository: it is public. Real values live in git-ignored local files.

## Status (2026-12-22)

- Nothing of the app is built yet.
- Done: questions to the owner, an inventory of the Raspberry Pi, a container probe on the
  Pi (`probes/pi-container/`), research on Notion notifications and on power control, an
  independent design proposal, and three style mockups (`mockups/`).
- Waiting for the owner: pick a mockup style and answer the open questions below.
- Next: Notion notification test with the owner's key, then the full plan for approval,
  then the build in the order under "Build order".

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

## Open questions

Each has the planner's recommendation; none is answered yet.

| ID | Question | Recommendation |
| --- | --- | --- |
| D1 | Which mockup style: Console (dense and sharp), Soft (roomy rounded cards) or Panel (bold and status-led)? | None; the owner's taste |
| D2 | Give the Notion key now for the notification test, or at the start of the Reminders step? | Now, so the tab is not designed on a guess |
| D3 | If several Notion actions notify, which one does a reminder use? | A comment that mentions the person |
| D4 | Who does a reminder notify? | Chosen per reminder, the owner by default |
| D5 | Which columns of the plants table should be removed? | Leave the table as it is until the owner names them |
| D6 | Which schedule types? | Weekdays, every N days, and a day of the month, each with a time |
| D7 | A reminder was due while the Pi was off: what then? | Send the latest missed one if under 24 hours late, skip older ones |
| D8 | React 19 or Preact? | React 19: it is what HoneyHold and the owner's UI rules use, and the difference is about 45 KB loaded once by the browser, not load on the Pi |
| D9 | Which devices get working power buttons in this round? | The dual-boot server (on, off, pick system) and the NAS (on, off); the rest watched only |
| D10 | Git at the end? | Commits on the working branch, then push and a pull request to `main` |

## Build order

1. **Shell.** The empty app in the chosen style: top bar, tabs, themes, shared
   components, the small server, the JSON files, Docker. Test: it runs in its container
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
