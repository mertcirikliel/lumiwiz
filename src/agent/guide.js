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

1. Start with status, so you use the user's real lights, rooms and scenes. Do it again if some time has passed.
2. Do what the user asks without asking about details you can choose well yourself. "Make it cozy" is enough: apply a fitting scene, or set a warm, dim light.
3. Changes show on the lights at once. Status shows how the lights look now, so note it first if you may need to put them back.
4. Ask before you delete or replace something the user did not mention.
5. Say in plain words what changed. The user may not know what a terminal or a kelvin is.

You cannot change app settings: the user's name, their location, opening at login, and AI access. Ask the user to change those in Lumiwiz.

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
- AI access is off: ask the user to turn it on in Lumiwiz under AI agents.`;

/** The guide for agents that run terminal commands. "command" is how to start Lumiwiz commands. */
export function guide(command) {
  return `# Lumiwiz guide for AI agents

${ABOUT}

## Running commands

Run commands on the user's own computer, not on a cloud machine. Start each one with:

    ${command}

Lumiwiz opens by itself if it is closed. If your sandbox blocks a command, run it outside the sandbox and ask the user for permission if needed.

Answers are JSON. A failed command prints a line starting with "Error:" that says what to do. Put quotes around text with spaces. Separate items in a list with commas. Write --no-enabled to turn an option off.

    ${command} status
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
