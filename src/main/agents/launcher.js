import fs from 'node:fs';
import path from 'node:path';
import { AGENT_HOME } from '../../agent/connection.js';

const isWindows = process.platform === 'win32';
const CLI = path.join(import.meta.dirname, '..', '..', 'agent', 'cli.js');
const LAUNCHER = path.join(AGENT_HOME, isWindows ? 'lumiwiz.cmd' : 'lumiwiz');

/** How to start a Lumiwiz command in a terminal. */
export const COMMAND = LAUNCHER.includes(' ') ? `"${LAUNCHER}"` : LAUNCHER;

/** How an AI app starts the MCP server. Electron runs as plain Node, so nothing else has to be installed. */
export const MCP_SERVER = { command: process.execPath, args: [CLI, 'mcp'], env: { ELECTRON_RUN_AS_NODE: '1' } };

/** Writes the command to a place that stays the same when the app moves or updates. */
export function installLauncher() {
  const quote = (text) => `'${text.replaceAll("'", "'\\''")}'`;
  const script = isWindows
    ? `@echo off\r\nsetlocal\r\nset "ELECTRON_RUN_AS_NODE=1"\r\nset LUMIWIZ_COMMAND=${COMMAND}\r\n"${process.execPath}" "${CLI}" %*\r\n`
    : `#!/bin/sh\nexport ELECTRON_RUN_AS_NODE=1 LUMIWIZ_COMMAND=${quote(COMMAND)}\nexec ${quote(process.execPath)} ${quote(CLI)} "$@"\n`;
  fs.mkdirSync(AGENT_HOME, { recursive: true, mode: 0o700 });
  fs.writeFileSync(LAUNCHER, script, { mode: 0o755 });
}
