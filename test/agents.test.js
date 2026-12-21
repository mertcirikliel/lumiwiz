import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { after, before, beforeEach, test } from 'node:test';
import { promisify } from 'node:util';
import { Client } from '@modelcontextprotocol/client';
import { StdioClientTransport } from '@modelcontextprotocol/client/stdio';
import { createFakeBulb } from '../scripts/fake-bulb.js';
import { COMMANDS, ROOM_PHOTOS, SCENE_PHOTOS } from '../src/agent/commands.js';
import { DEFAULTS } from '../src/main/defaults.js';
import { Home } from '../src/main/home.js';
import { Lights } from '../src/main/lights.js';
import { WizClient } from '../src/main/wiz/client.js';

const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'lumiwiz-agents-'));
process.env.LUMIWIZ_AGENT_HOME = directory;
const { serveAgents } = await import('../src/main/agents/server.js');
const { editJson, editToml } = await import('../src/main/agents/apps.js');

const CLI = path.join(import.meta.dirname, '..', 'src', 'agent', 'cli.js');
let bulb;
let client;
let server;
let store;
let home;
let allowed;

/** Runs a command the way an agent does, in a separate process. */
async function lumiwiz(...args) {
  const { stdout } = await promisify(execFile)(process.execPath, [CLI, ...args]);
  return JSON.parse(stdout);
}
const fails = (message, ...args) => assert.rejects(lumiwiz(...args), ({ stderr, code }) => code === 1 && message.test(stderr) || assert.fail(stderr));

before(async () => {
  bulb = createFakeBulb();
  const port = await bulb.listen();
  client = new WizClient({ port, retryDelays: [60, 60, 60], getBroadcastAddresses: () => ['127.0.0.1'] });
  store = { data: structuredClone(DEFAULTS), save() {} };
  const lights = new Lights(client, store);
  home = new Home(lights, store);
  server = serveAgents({ home, lights, version: '1.2.3' }, () => allowed, assert.ifError);
});
beforeEach(() => {
  allowed = true;
});
after(async () => {
  home.scheduler.stop();
  server.close();
  client.close();
  await bulb.close();
  fs.rmSync(directory, { recursive: true });
});

test('sets up a new home from nothing', async () => {
  const first = await lumiwiz('status');
  assert.equal(first.lights[0].room, 'My Room');
  assert.deepEqual(first.lights[0].canChange, ['brightness', 'warmth', 'color', 'effect']);

  await lumiwiz('edit-light', first.lights[0].name, '--new-name', 'Desk');
  await lumiwiz('edit-room', 'my room', '--new-name', 'Office', '--photo', 'workspace', '--favorite');
  await lumiwiz('add-scene', 'Rainy Day', '--color', '#ff7a1e', '--brightness', '35', '--rooms', 'Office');
  await lumiwiz('add-automation', 'Lights out', '--at', '23:30', '--days', 'mon,fri', '--actions', '[{"off":true},{"room":"Office","scene":"Rainy Day"}]');

  const { lights, rooms, scenes, automations } = await lumiwiz('status');
  assert.equal(lights[0].name, 'Desk');
  assert.deepEqual([rooms[0].name, rooms[0].photo, rooms[0].favorite, rooms[0].lights], ['Office', 'workspace', true, ['Desk']]);
  const { color, brightness, rooms: sceneRooms } = scenes.at(-1);
  assert.deepEqual([color, brightness, sceneRooms], ['#ff7a1e', 35, ['Office']]);
  const { at, days, enabled, actions } = automations.at(-1);
  assert.deepEqual([at, days, enabled, actions], ['23:30', ['mon', 'fri'], true, [{ off: true }, { room: 'Office', scene: 'Rainy Day' }]]);
});

test('controls lights by light, room and scene', async () => {
  await lumiwiz('set-lights', '--light', 'desk', '--warmth', '4000', '--brightness', '50');
  assert.deepEqual([bulb.pilot.temp, bulb.pilot.dimming], [4000, 50]);
  // A color alone keeps the brightness, and nothing about brightness is sent.
  const pink = await lumiwiz('set-lights', '--color', '#ff5fa2');
  assert.deepEqual([pink.lights[0].result, pink.lights[0].brightness], ['confirmed', 50]);
  assert.equal('dimming' in bulb.received.findLast(({ method }) => method === 'setPilot').params, false);
  await lumiwiz('set-lights', '--room', 'Office', '--effect', 'Ocean');
  assert.equal(bulb.pilot.sceneId, 1);
  await lumiwiz('set-lights', '--power', 'off');
  assert.equal(bulb.pilot.state, false);
  const { lights } = await lumiwiz('apply-scene', 'rainy day');
  assert.deepEqual([lights[0].power, lights[0].brightness], ['on', 35]);
  await lumiwiz('run-automation', 'Bedtime');
  assert.equal(bulb.pilot.state, false);
});

test('tells apart what the light confirmed from what it only accepted', async () => {
  bulb.afterSet = (pilot) => ({ ...pilot, dimming: 77 });
  const other = await lumiwiz('set-lights', '--brightness', '40');
  assert.deepEqual([other.lights[0].result, other.lights[0].brightness], ['different', 77]);
  bulb.afterSet = () => null;
  const silent = await lumiwiz('set-lights', '--brightness', '40');
  assert.deepEqual([silent.lights[0].result, silent.lights[0].online], ['accepted', false]);
  await fails(/"LIGHT_NO_REPLY"/, 'set-lights', '--brightness', '40');
  bulb.afterSet = null;
  bulb.wake();
});

test('edits only what was given', async () => {
  const { scene } = await lumiwiz('edit-scene', 'Rainy Day', '--warmth', '2700', '--rooms', 'all');
  assert.deepEqual([scene.warmth, scene.color, scene.brightness, scene.rooms], [2700, undefined, 35, ['all']]);
  // The sample has a weekday condition, which must not block the new days.
  const { automation } = await lumiwiz('edit-automation', 'Good Morning', '--days', 'sat,sun', '--enabled');
  assert.deepEqual([automation.at, automation.days, automation.onlyOnDays, automation.enabled], ['07:00', ['sun', 'sat'], undefined, true]);
  const off = await lumiwiz('edit-automation', 'Good Morning', '--no-enabled');
  assert.equal(off.automation.nextRun, null);
});

test('deletes items', async () => {
  await lumiwiz('add-group', 'Upstairs', '--rooms', 'Office');
  await lumiwiz('delete-group', 'Upstairs');
  await lumiwiz('delete-scene', 'Rainy Day');
  await lumiwiz('delete-automation', 'Lights out');
  const { groups, scenes, automations } = await lumiwiz('status');
  assert.equal(groups.length, 0);
  assert.ok(![...scenes, ...automations].some(({ name }) => ['Rainy Day', 'Lights out'].includes(name)));
});

test('explains mistakes', async () => {
  await fails(/There are: Office/, 'edit-room', 'Kitchen', '--favorite');
  await fails(/already used/, 'add-room', 'office');
  await fails(/whole number from 10 to 100/, 'set-lights', '--brightness', 'max');
  await fails(/only one of color, warmth and effect/, 'set-lights', '--color', '#ffffff', '--warmth', '2700');
  await fails(/Say what to change/, 'set-lights');
  await fails(/exactly one of/, 'add-automation', 'X', '--at', '10:00', '--actions', '[{"room":"Office"}]');
  await fails(/Enter a time/, 'add-automation', 'X', '--at', '25:00', '--actions', '[{"off":true}]');
  await fails(/"INVALID_REQUEST"[^]*Unknown command/, 'save-settings');
  await fails(/Put quotes/, 'apply-scene', 'Movie', 'Time');
});

test('refuses everything while the user has AI access turned off', async () => {
  allowed = false;
  await fails(/"AI_ACCESS_OFF"/, 'status');
});

test('gives a blocked connection its own code', { skip: process.getuid?.() === 0 && 'root ignores file permissions' }, async () => {
  fs.chmodSync(directory, 0o000);
  try {
    await fails(/"LOCAL_CONNECTION_BLOCKED"/, 'status');
  } finally {
    fs.chmodSync(directory, 0o700);
  }
});

test('offers the same commands over MCP', async () => {
  const mcp = new Client({ name: 'test', version: '1.0.0' });
  await mcp.connect(new StdioClientTransport({ command: process.execPath, args: [CLI, 'mcp'], env: { ...process.env } }));
  try {
    const { tools } = await mcp.listTools();
    assert.equal(tools.length, COMMANDS.length + 1);
    assert.match(mcp.getInstructions(), /first time/);
    await mcp.callTool({ name: 'set_lights', arguments: { color: '#0000ff', brightness: 60 } });
    assert.deepEqual([bulb.pilot.b, bulb.pilot.dimming], [255, 60]);
    const failed = await mcp.callTool({ name: 'apply_scene', arguments: { name: 'Nope' } });
    assert.equal(failed.isError, true);
    assert.match(failed.content[0].text, /There are: Cozy Night/);
  } finally {
    await mcp.close();
  }
});

test('the guide covers every command', async () => {
  const { stdout } = await promisify(execFile)(process.execPath, [CLI, 'guide']);
  for (const { name } of COMMANDS) assert.ok(stdout.includes(`\n${name}`), name);
});

test('the photo names match the files', () => {
  const files = fs.readdirSync(path.join(import.meta.dirname, '..', 'src', 'renderer', 'photos'));
  const names = (prefix) => files.filter((file) => file.startsWith(prefix)).map((file) => file.slice(prefix.length, -'.webp'.length)).sort();
  assert.deepEqual(names('room-'), ROOM_PHOTOS);
  assert.deepEqual(names('scene-'), SCENE_PHOTOS);
});

const SERVER = { command: '/Applications/Lumi "wiz".app/x', args: ['/a b/cli.js', 'mcp'], env: { ELECTRON_RUN_AS_NODE: '1' } };

test("keeps everything else in Claude's settings", () => {
  const before = '{"theme":"dark","mcpServers":{"other":{"command":"x"}}}';
  const connected = editJson(before, SERVER);
  assert.deepEqual(JSON.parse(connected), { theme: 'dark', mcpServers: { other: { command: 'x' }, lumiwiz: SERVER } });
  assert.equal(editJson(connected, SERVER), connected);
  assert.deepEqual(JSON.parse(editJson(connected, null)), JSON.parse(before));
  assert.deepEqual(JSON.parse(editJson('', SERVER)).mcpServers.lumiwiz, SERVER);
  assert.throws(() => editJson('{ broken', SERVER), /left it alone/);
});

test("keeps everything else in ChatGPT's settings", () => {
  const before = '# mine\nmodel = "x"\n\n[mcp_servers.other]\ncommand = "y"\n';
  const connected = editToml(before, SERVER);
  assert.ok(connected.startsWith(before));
  assert.ok(connected.includes('command = "/Applications/Lumi \\"wiz\\".app/x"'));
  assert.equal(editToml(connected, SERVER), connected);
  assert.equal(editToml(connected, null), before);
  const withMore = `${connected}\n[projects."/a"]\ntrust_level = "trusted"\n`;
  assert.equal(editToml(withMore, null), `${before}\n[projects."/a"]\ntrust_level = "trusted"\n`);
  assert.throws(() => editToml('mcp_servers = { a = 1 }', SERVER), /cannot change safely/);
});
