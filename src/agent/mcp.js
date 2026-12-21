// Offers the commands as MCP tools, for AI apps that cannot run terminal commands.
import { McpServer, fromJsonSchema } from '@modelcontextprotocol/server';
import { serveStdio } from '@modelcontextprotocol/server/stdio';
import packageJson from '../../package.json' with { type: 'json' };
import { describeFailure } from '../shared/errors.js';
import { request } from './client.js';
import { COMMANDS, inputSchema } from './commands.js';
import { MCP_GUIDE } from './guide.js';

const answer = (text, isError = false) => ({ content: [{ type: 'text', text }], isError });

export function serveMcp() {
  serveStdio(() => {
    const server = new McpServer({ name: 'lumiwiz', title: 'Lumiwiz', version: packageJson.version }, { instructions: MCP_GUIDE });
    // Some apps do not pass the instructions on, so the guide is also a tool.
    server.registerTool(
      'guide',
      { description: 'Explains Lumiwiz, how to set it up for the first time and how to fix problems. Read this first', annotations: { readOnlyHint: true, openWorldHint: false } },
      () => answer(MCP_GUIDE),
    );
    for (const command of COMMANDS) {
      server.registerTool(
        command.name.replaceAll('-', '_'),
        {
          description: command.summary,
          inputSchema: fromJsonSchema(inputSchema(command)),
          annotations: { readOnlyHint: Boolean(command.readOnly), destructiveHint: Boolean(command.destructive), openWorldHint: false },
        },
        async (input) => {
          try {
            return answer(JSON.stringify(await request(command.name, input)));
          } catch (error) {
            return answer(JSON.stringify({ error: describeFailure(error) }), true);
          }
        },
      );
    }
    return server;
  });
}
