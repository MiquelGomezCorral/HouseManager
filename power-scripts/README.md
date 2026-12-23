# Power scripts

A device can be turned on or off by a script from this folder, chosen as **Script** in its
form. Use it for anything the built-in methods (a Wake-on-LAN packet, a shutdown over SSH) do
not cover, such as a smart plug.

## Add one

1. Put a `.mjs` (run with Node) or `.sh` (run with `sh`) file directly in this folder. The name
   starts with a letter or a digit, then letters, digits, `.`, `_` or `-`, 64 characters at most.
2. Deploy, or with Docker run `docker compose up -d --build`: the folder is part of the image.
3. Choose it in the device's form, under **Turn on with** or **Turn off with**.

A script gets no arguments, runs in this folder, is stopped after 60 s and has to end with exit
code 0. Anything else counts as a failure, and the last 2 KB of its output are kept with the
action. It gets only these variables:

| Variable | Value |
| --- | --- |
| `PATH` | The app's `PATH`. |
| `HM_ACTION` | `on` or `off`. |
| `HM_DEVICE_NAME` | The device's name. |
| `HM_MAC` | Its MAC address, or empty. |
| `HM_LAN_IP` | Its LAN IP, or empty. |
| `HM_ADDRESS` | The first system's address. |
| `HM_SSH_USER`, `HM_SSH_PORT` | The first system's, or empty. |
| `HM_SSH_KEY` | The app's SSH key file. |
| `HM_KNOWN_HOSTS` | The app's `known_hosts` file. |

In dry run (the default) a script is not started: the action records its name and the values it
would get.
