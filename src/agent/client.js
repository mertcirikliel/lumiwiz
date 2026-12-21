// Used by the command line and the MCP server, which run outside the app.
import { spawn } from 'node:child_process';
import path from 'node:path';
import { AgentError } from '../shared/errors.js';
import { send } from './connection.js';

const START_TIMEOUT_MS = 20_000;
const root = path.join(import.meta.dirname, '..', '..');

/** Runs a command in the app, and opens the app first if it is closed. */
export async function request(command, input) {
  try {
    return await send(command, input);
  } catch (error) {
    if (!isClosed(error)) throw explainAccess(error);
  }
  openApp();
  const deadline = Date.now() + START_TIMEOUT_MS;
  while (Date.now() < deadline) {
    await new Promise((resolve) => setTimeout(resolve, 300));
    try {
      return await send(command, input);
    } catch (error) {
      if (!isClosed(error)) throw explainAccess(error);
    }
  }
  throw new AgentError('APP_NOT_RUNNING', 'Lumiwiz is not running and could not be opened from here. Ask the user to open it, then try again.');
}

const isClosed = ({ code }) => code === 'ENOENT' || code === 'ECONNREFUSED';

function explainAccess(error) {
  if (error.code !== 'EPERM' && error.code !== 'EACCES') return error;
  return new AgentError(
    'LOCAL_CONNECTION_BLOCKED',
    'Your sandbox blocks the connection to Lumiwiz. Run this same command again outside the sandbox, and ask the user for permission if needed. Ask only for Lumiwiz commands, not for broad access. They only talk to the Lumiwiz app on this computer.',
  );
}

/** Opens the app in the menu bar, without a window. */
function openApp() {
  const env = { ...process.env };
  delete env.ELECTRON_RUN_AS_NODE;
  const args = [...(root.endsWith('.asar') ? [] : [root]), '--background'];
  // Opening the bundle makes macOS ask for permissions for Lumiwiz, not for the agent's app.
  const bundle = process.platform === 'darwin' && process.execPath.match(/^.*?\.app(?=\/)/)?.[0];
  const [file, all] = bundle ? ['/usr/bin/open', ['-g', '-n', '-a', bundle, '--args', ...args]] : [process.execPath, args];
  const child = spawn(file, all, { env, detached: true, stdio: 'ignore' });
  child.on('error', () => {}); // The caller reports that the app did not start.
  child.unref();
}
