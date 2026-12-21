// What an agent needs to know. Written for one that has never heard of Lumiwiz.
import { COMMANDS } from './commands.js';

export const toFlag = (key) => key.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`);

const ABOUT = `Lumiwiz is a desktop app that controls WiZ smart lights over the user's home network. You control the running app with commands. Never click through its window, and never send commands to the lights yourself.

## How it is organized

- A light belongs to one room or none. A group is a set of rooms.
- A scene is a saved look: a color, a white warmth or a built-in effect, usually with a brightness. It changes every light, or only the rooms it lists.
- An automation changes lights at a time of day, or at sunrise or sunset. Automations run only while the computer is awake and Lumiwiz is open or in the menu bar.
- Names work in any letter case. If two items share a name, use the id from status.

## How to work

1. For a simple request about all lights, such as "make it pink", run set-lights right away. For anything about certain lights, rooms, scenes or automations, start with status, so you use the user's real ones.
2. Do what the user asks without asking about details you can choose well yourself. "Make it cozy" is enough: apply a fitting scene, or set a warm, dim light.
3. Set only what the user asked for. What you leave out is not sent, so the light keeps it: a new color keeps the brightness, and a new brightness keeps the color. Do not read a value just to send it back, because the user may have changed it in the meantime. The edit commands work the same way.
4. If you may need to put the lights back later, note status first.
5. Ask before you delete or replace something the user did not mention.
6. Say in plain words what changed. The user may not know what a terminal or a kelvin is.

You cannot change app settings: the user's name, their location, opening at login, and AI access. Ask the user to change those in Lumiwiz.

## What an answer tells you

After set-lights and apply-scene, Lumiwiz asks each light for its state again. What you see is what the light reports, not a copy of your request. "result" says how sure it is:

- confirmed: the light reports what you asked for. You can say that it changed.
- accepted: the light accepted the change but did not answer afterwards. Say that the change was sent.
- different: the light reports something else, for example because someone else changed it. Tell the user what it shows now.

"failed" lists lights that were not changed, and why. Status asks every light too. For a light with "online": false it shows the last known state. Colors can come back slightly different, and always at full strength, because brightness is separate.

## Setting up for the first time

If status shows no lights, a light named like "Light 00AA", or only a room called "My Room", offer to set things up together. Keep it a short, friendly conversation with one or two questions at a time.

1. Lights: run find-lights. If none are found, go through the problems below.
2. Names: with several lights, use blink-light on each and ask which one blinked. Give each a clear name with edit-light.
3. Rooms: ask which rooms the lights are in. Lumiwiz makes "My Room" for the first lights, so rename that with edit-room and add the others with add-room. Move lights with edit-light.
4. Taste: ask how they like their light, for example in the evening, for work and for films. Show a few looks with set-lights and let them react before you save anything.
5. Scenes: Lumiwiz comes with sample scenes. Adjust those to their taste, or add new ones.
6. Automations: ask about their day, such as when they wake up and go to bed. The sample automations are off. Adjust and enable the ones that fit, or add new ones.
7. Finish with a short summary, and two or three things they can now ask you.

## If something goes wrong

- No lights found, or a light does not answer: check that it has power, that it is already set up in the WiZ phone app, that the computer is on the same home network, and that no VPN is on. If searching still fails, ask for the IP address shown in the WiZ app and use add-light.
- The light refuses commands: in the WiZ app, open Settings > Security and turn on local communication and all controls.
- macOS blocks the network: open System Settings > Privacy & Security > Local Network and allow Lumiwiz. It may be listed as Electron or as the terminal app.
- AI access is off: ask the user to turn it on in Lumiwiz under AI Agents.

A failure has a "code" that stays the same between versions, and a "message" that says what to do:

- LOCAL_CONNECTION_BLOCKED: your sandbox blocked the command
- APP_NOT_RUNNING: Lumiwiz is closed and could not be opened
- AI_ACCESS_OFF: the user has not allowed AI agents
- LIGHT_NO_REPLY: the light did not answer
- LIGHT_REFUSED: the light refused the command
- NETWORK_BLOCKED: Lumiwiz cannot reach the home network
- INVALID_REQUEST: something in your request is wrong`;

/** The guide for agents that run terminal commands. "command" is how to start Lumiwiz commands. */
export function guide(command) {
  return `# Lumiwiz guide for AI agents

**In a sandbox?** Every command except guide has to reach the Lumiwiz app on this computer, which sandboxes usually block. Ask the user for permission to run that one command outside the sandbox, not for broad access. The code for this is LOCAL_CONNECTION_BLOCKED.

${ABOUT}

## Running commands

Run commands on the user's own computer, not on a cloud machine. Start each one with:

    ${command}

Lumiwiz opens by itself if it is closed.

Answers are JSON. A failed command exits with status 1 and prints {"error": {"code", "message"}} to standard error. Put quotes around text with spaces. Separate items in a list with commas. Write --no-enabled to turn an option off.

    ${command} status
    ${command} set-lights --color "#ff5fa2"
    ${command} set-lights --room "Bedroom" --color "#ff7a1e" --brightness 40
    ${command} set-lights --power off
    ${command} apply-scene "Movie Time"
    ${command} add-scene "Rainy Day" --warmth 2700 --brightness 35 --photo reading
    ${command} edit-scene "Rainy Day" --rooms "Bedroom,Office"
    ${command} add-automation "Lights out" --at 23:30 --days mon,tue,wed,thu,sun --actions '[{"off":true}]'
    ${command} edit-automation "Lights out" --no-enabled

## All commands

${COMMANDS.map(commandHelp).join('\n\n')}
`;
}

/** The guide for agents connected through MCP, which already see the commands as tools. */
export const MCP_GUIDE = `${ABOUT}

Each command is a tool, with underscores in place of dashes: set-lights is set_lights.`;

export function commandHelp({ name, summary, main, input = {}, required = [] }) {
  const flags = Object.entries(input).map(([key, schema]) => {
    const label = key === main ? `<${toFlag(key)}>` : `--${toFlag(key)}`;
    return `  ${label}${required.includes(key) ? ' (required)' : ''}: ${describe(schema)}`;
  });
  return [`${name}${main ? ` <${toFlag(main)}>` : ''}`, `  ${summary}.`, ...flags].join('\n');
}

function describe({ type, description, enum: choices, items, minimum, maximum }) {
  let note = description;
  if (type === 'integer') note += ` (${minimum} to ${maximum})`;
  if (choices) note += `. One of: ${choices.join(', ')}`;
  if (items?.enum) note += `. Any of: ${items.enum.join(', ')}`;
  if (items?.type === 'object') note += `. A JSON list of objects with: ${Object.keys(items.properties).join(', ')}`;
  return note;
}
