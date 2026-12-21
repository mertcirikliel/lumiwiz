# Lumiwiz

A desktop app for controlling WiZ smart lights over your home network. It needs no account or cloud connection.

Lumiwiz is an unofficial project and is not affiliated with WiZ or Signify.

**Status:** early development. macOS is the first target, with Windows to follow.

## Run it

You need [Node.js](https://nodejs.org) 22.12 or newer.

```sh
npm install
npm start
```

Your computer and light must be on the same home network. The computer can use Wi-Fi or Ethernet. In the WiZ app, turn on local communication and all controls under Settings > Security. If they are off, the light refuses commands.

Closing the window keeps Lumiwiz running in the menu bar, so automations still run. They do not run while the computer sleeps or after you quit. Click the bulb icon for Quick Control, or right-click it to quit.

### If macOS blocks the connection

Allow local network access under System Settings > Privacy & Security > Local Network. When you start Lumiwiz from a terminal, the permission may be listed under the terminal app's name.

## Develop

| Command | What it does |
| --- | --- |
| `npm run dev` | Starts the app with live reload for the UI |
| `npm test` | Runs the tests against a simulated bulb |
| `npm run fake-bulb` | Starts a simulated bulb. Add it in the app as `127.0.0.1` |

- `src/main` is the Electron main process: network control, storage, windows and the menu bar icon.
- `src/renderer` is the React UI. It reaches the main process only through `src/main/preload.cjs`.

## Not supported yet

- Signed commands, which some newer WiZ firmware may require
- Energy readings: the figure on Home is an estimate that assumes 8.5 W bulbs
- Installers
