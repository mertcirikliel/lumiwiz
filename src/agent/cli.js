// The "lumiwiz" command. The app installs a small launcher for it, see src/main/agents/launcher.js.
import { parseArgs } from 'node:util';
import { describeFailure } from '../shared/errors.js';
import { request } from './client.js';
import { COMMANDS } from './commands.js';
import { commandHelp, guide, toFlag } from './guide.js';

const [name = 'help', ...args] = process.argv.slice(2);

try {
  if (name === 'mcp') {
    const { serveMcp } = await import('./mcp.js');
    serveMcp();
  } else {
    console.log(await run());
  }
} catch (error) {
  console.error(JSON.stringify({ error: describeFailure(error) }, null, 2));
  process.exitCode = 1;
}

async function run() {
  if (['guide', 'help', '--help', '-h'].includes(name)) return guide(process.env.LUMIWIZ_COMMAND ?? 'lumiwiz');
  const command = COMMANDS.find((entry) => entry.name === name);
  if (!command) throw new Error(`Unknown command "${name}". Run "guide" to see them all.`);
  if (args.includes('--help') || args.includes('-h')) return commandHelp(command);
  return JSON.stringify(await request(name, readInput(command)), null, 2);
}

/** Turns "--new-name Desk" into { newName: 'Desk' }, using the types the command declares. */
function readInput({ name: commandName, input = {}, main }) {
  const options = Object.fromEntries(Object.entries(input).map(([key, { type }]) => [toFlag(key), { type: type === 'boolean' ? 'boolean' : 'string' }]));
  const { values, positionals } = parseArgs({ args, options, allowPositionals: true, allowNegative: true });
  if (positionals.length > (main ? 1 : 0)) throw new Error(`Unexpected "${positionals.at(-1)}". Put quotes around text with spaces. See "${commandName} --help".`);
  const result = positionals.length ? { [main]: positionals[0] } : {};
  for (const [key, schema] of Object.entries(input)) {
    const value = values[toFlag(key)];
    if (value !== undefined) result[key] = convert(value, schema, toFlag(key));
  }
  return result;
}

function convert(value, { type, items }, flagName) {
  if (type === 'integer') return value.trim() === '' ? NaN : Number(value);
  if (type !== 'array') return value;
  if (items.type === 'string' && !value.trim().startsWith('[')) return value.split(',').map((item) => item.trim());
  try {
    return JSON.parse(value);
  } catch {
    throw new Error(`--${flagName} must be valid JSON`);
  }
}
