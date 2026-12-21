import fs from 'node:fs';
import net from 'node:net';
import { runCommand } from '../../agent/commands.js';
import { AGENT_HOME, SOCKET_PATH, readMessage, writeMessage } from '../../agent/connection.js';
import { AgentError, describeFailure } from '../../shared/errors.js';

const OFF = 'AI access is off. Ask the user to open Lumiwiz, go to AI Agents and turn on "Allow AI agents".';

/** Runs commands from agents. The socket is in a folder that only this user can open. */
export function serveAgents(app, isAllowed, onError) {
  fs.mkdirSync(AGENT_HOME, { recursive: true, mode: 0o700 });
  if (process.platform !== 'win32') {
    fs.chmodSync(AGENT_HOME, 0o700);
    // Left behind if the app crashed. Only one Lumiwiz runs at a time, so it is not in use.
    fs.rmSync(SOCKET_PATH, { force: true });
  }
  const server = net.createServer(async (socket) => {
    try {
      const { command, input } = await readMessage(socket);
      if (!isAllowed()) throw new AgentError('AI_ACCESS_OFF', OFF);
      writeMessage(socket, { value: (await runCommand(app, command, input)) ?? {} });
    } catch (error) {
      writeMessage(socket, { error: describeFailure(error) });
    }
  });
  server.on('error', onError);
  server.listen(SOCKET_PATH);
  return server;
}
