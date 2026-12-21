// How agents reach the running app: one JSON line each way over a local socket.
// It is a file on macOS and Linux and a named pipe on Windows, so no network port is opened.
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { AgentError } from '../shared/errors.js';

/** A folder with a path that never changes, which holds the command and the socket. */
export const AGENT_HOME = process.env.LUMIWIZ_AGENT_HOME ?? path.join(os.homedir(), '.lumiwiz');

export const SOCKET_PATH = process.platform === 'win32' ? `\\\\.\\pipe\\lumiwiz-${os.userInfo().username}` : path.join(AGENT_HOME, 'agent.sock');

const MAX_MESSAGE = 1_000_000;

/** Reads one line of JSON from a socket. */
export function readMessage(socket) {
  return new Promise((resolve, reject) => {
    let text = '';
    socket.setEncoding('utf8');
    socket.on('data', (chunk) => {
      text += chunk;
      const end = text.indexOf('\n');
      if (end === -1 && text.length > MAX_MESSAGE) return reject(new Error('Message too long'));
      if (end === -1) return undefined;
      try {
        return resolve(JSON.parse(text.slice(0, end)));
      } catch (error) {
        return reject(error);
      }
    });
    socket.on('error', reject);
    socket.on('close', () => reject(new Error('Lumiwiz closed the connection')));
  });
}

export const writeMessage = (socket, message) => socket.end(`${JSON.stringify(message)}\n`);

/** Sends one command to the running app. Failures other than an AgentError mean that the app was not reached. */
export function send(command, input) {
  return new Promise((resolve, reject) => {
    const socket = net.connect(SOCKET_PATH, () => socket.write(`${JSON.stringify({ command, input })}\n`));
    readMessage(socket)
      .then(({ value, error }) => (error ? reject(new AgentError(error.code, error.message)) : resolve(value)), reject)
      .finally(() => socket.destroy());
  });
}
