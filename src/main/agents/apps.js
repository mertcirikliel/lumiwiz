// Connects AI apps on this computer: registers the MCP server and installs a skill, which is a short
// note that tells the app when and how to use Lumiwiz.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { COMMAND, MCP_SERVER } from './launcher.js';

const home = os.homedir();
const inHome = (...parts) => path.join(home, ...parts);
const isMac = process.platform === 'darwin';
const macApps = (name) => (isMac ? [`/Applications/${name}.app`, inHome('Applications', `${name}.app`)] : []);

const CLAUDE_FOLDER = isMac
  ? inHome('Library', 'Application Support', 'Claude')
  : process.platform === 'win32'
    ? path.join(process.env.APPDATA ?? inHome('AppData', 'Roaming'), 'Claude')
    : inHome('.config', 'Claude');

const APPS = [
  {
    id: 'chatgpt',
    name: 'ChatGPT',
    signs: [...macApps('ChatGPT'), ...macApps('Codex'), inHome('.codex')],
    skills: inHome('.agents', 'skills'),
    config: inHome('.codex', 'config.toml'),
    edit: editToml,
  },
  {
    id: 'claude',
    name: 'Claude',
    signs: [...macApps('Claude'), CLAUDE_FOLDER, inHome('.claude')],
    skills: inHome('.claude', 'skills'),
    config: path.join(CLAUDE_FOLDER, 'claude_desktop_config.json'),
    edit: editJson,
  },
];

const skillFile = ({ skills }) => path.join(skills, 'lumiwiz', 'SKILL.md');
const isConnected = (app) => fs.existsSync(skillFile(app));

export const listApps = () => APPS.map((app) => ({ id: app.id, name: app.name, found: app.signs.some((sign) => fs.existsSync(sign)), connected: isConnected(app) }));

export function connectApp(id) {
  const app = getApp(id);
  // The config is the step that can fail, so it goes first.
  changeFile(app.config, (text) => app.edit(text, MCP_SERVER));
  changeFile(skillFile(app), () => SKILL);
}

export function disconnectApp(id) {
  const app = getApp(id);
  if (fs.existsSync(app.config)) changeFile(app.config, (text) => app.edit(text, null));
  fs.rmSync(path.dirname(skillFile(app)), { recursive: true, force: true });
}

/** Updates connected apps after Lumiwiz moved or changed. Files that are already right are not touched. */
export function refreshApps() {
  for (const app of APPS) if (isConnected(app)) connectApp(app.id);
}

function getApp(id) {
  const app = APPS.find((entry) => entry.id === id);
  if (!app) throw new Error('Unknown app');
  return app;
}

function changeFile(file, edit) {
  const exists = fs.existsSync(file);
  // Some people keep these files elsewhere and link to them. The link must survive.
  const target = exists ? fs.realpathSync(file) : file;
  const before = exists ? fs.readFileSync(target, 'utf8') : '';
  const after = edit(before);
  if (after === before) return;
  fs.mkdirSync(path.dirname(target), { recursive: true });
  const temporary = `${target}.lumiwiz-tmp`;
  fs.writeFileSync(temporary, after, { mode: exists ? fs.statSync(target).mode : 0o600 });
  fs.renameSync(temporary, target);
}

/** Sets or removes the Lumiwiz server in Claude's settings, and keeps everything else. */
export function editJson(text, server) {
  let config;
  try {
    config = text.trim() ? JSON.parse(text) : {};
  } catch {
    throw new Error("Claude's settings file has a mistake in it, so Lumiwiz left it alone. In Claude, open Settings > Developer > Edit Config to fix it.");
  }
  const { lumiwiz, ...others } = config.mcpServers ?? {};
  if (JSON.stringify(lumiwiz ?? null) === JSON.stringify(server)) return text;
  return `${JSON.stringify({ ...config, mcpServers: server ? { ...others, lumiwiz: server } : others }, null, 2)}\n`;
}

/** Sets or removes the Lumiwiz server in ChatGPT's settings, and keeps everything else as written. */
export function editToml(text, server) {
  if (/^\s*mcp_servers\s*(=|\.\s*lumiwiz)/m.test(text)) {
    throw new Error("ChatGPT's settings file is written in a way Lumiwiz cannot change safely. Use Copy instructions instead.");
  }
  let isOurs = false;
  const others = text.split('\n').filter((line) => {
    const header = line.match(/^\s*\[+\s*([^\]]*)\]/);
    if (header) isOurs = /^mcp_servers\s*\.\s*"?lumiwiz"?\s*(\.|$)/.test(header[1].trim());
    return !isOurs;
  });
  const kept = others.join('\n').trimEnd();
  if (!server) return kept && `${kept}\n`;
  // JSON strings and lists of strings are also valid TOML.
  const { command, args, env } = server;
  const section = [
    '[mcp_servers.lumiwiz]',
    `command = ${JSON.stringify(command)}`,
    `args = ${JSON.stringify(args)}`,
    // Opening the app and searching for lights can take a while.
    'tool_timeout_sec = 90',
    '',
    '[mcp_servers.lumiwiz.env]',
    ...Object.entries(env).map(([key, value]) => `${key} = ${JSON.stringify(value)}`),
  ].join('\n');
  return `${kept ? `${kept}\n\n` : ''}${section}\n`;
}

const SKILL = `---
name: lumiwiz
description: Controls the user's WiZ smart lights through the Lumiwiz app. Use for turning lights on or off, their color or brightness, moods and scenes, rooms, light schedules, and setting up lights for the first time.
---

# Lumiwiz

If you have Lumiwiz tools, call the "guide" tool first and use those tools.

Otherwise run this on the user's own computer, and follow what it prints:

    ${COMMAND} guide

If your sandbox blocks it, run it outside the sandbox and ask the user for permission if needed.
`;

/** What the user pastes into any other agent. It has to make sense to one that has never heard of Lumiwiz. */
export const INSTRUCTIONS = `I use Lumiwiz, a desktop app that controls my WiZ smart lights. It is already installed on my computer, and I want you to control it for me.

Run this command on my own computer (${os.hostname()}), not on your cloud computer:

${COMMAND} guide

It prints a guide with everything you can do. Read all of it and follow it. If your sandbox blocks the command, ask me for permission to run it outside the sandbox. If you cannot run commands on my computer at all, tell me, and do not try another way.

Then check the status of my lights. If they are not set up yet, help me set them up the way I like. Otherwise tell me briefly what you can do and ask what I want.`;
