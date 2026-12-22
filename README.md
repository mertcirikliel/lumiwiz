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

Closing the window keeps Lumiwiz running in the menu bar, so automations still run. They do not run while the computer sleeps or after you quit. Click the bulb icon for quick controls, or right-click it to quit.

### If macOS blocks the connection

Allow local network access under System Settings > Privacy & Security > Local Network. When you start Lumiwiz from a terminal, the permission may be listed under the terminal app's name.

## Use it with AI agents

Open **Settings** in the app. **Connect** sets up ChatGPT or Claude on the same computer. For any other agent, **Copy instructions** gives you a message to paste into its chat. The agent can then control your lights and edit rooms, scenes and automations, or help you set everything up for the first time. It cannot change app settings.

Everything stays on your computer. Agents that run in the cloud can use Lumiwiz only if they can run commands on your computer.

The button also installs a command you can use yourself:

```sh
~/.lumiwiz/lumiwiz guide
~/.lumiwiz/lumiwiz set-lights --color "#ff7a1e" --brightness 40
```

## Develop

| Command | What it does |
| --- | --- |
| `npm run dev` | Starts the app with live reload for the UI |
| `npm test` | Runs the tests against a simulated bulb |
| `npm run fake-bulb` | Starts a simulated bulb. Add it in the app as `127.0.0.1` |

- `src/main` is the Electron main process: network control, storage, windows and the menu bar icon.
- `src/agent` is what AI agents use: the command list, the guide, the command line and the MCP server. They run outside the app and reach it over a local socket. Add a command to `commands.js` and it appears everywhere. Packaged builds must keep Electron's `runAsNode` fuse on, because the command line depends on it.
- `src/renderer` is the React UI. It reaches the main process only through `src/main/preload.cjs`.

A photo for a room or scene goes in `src/renderer/photos`, with a copy 32 pixels wide in `photos/blur` that shows behind the controls on a card.

## Not supported yet

- Signed commands, which some newer WiZ firmware may require
- Installers

## Credits

The city list used for sunrise and sunset comes from [GeoNames](https://www.geonames.org), under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). It is shortened to larger cities.
