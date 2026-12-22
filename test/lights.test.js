import assert from 'node:assert/strict';
import dgram from 'node:dgram';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { createFakeBulb } from '../scripts/fake-bulb.js';
import { Lights, mergeParams } from '../src/main/lights.js';
import { JsonStore } from '../src/main/store.js';
import { WizClient } from '../src/main/wiz/client.js';

async function setUp(t, options) {
  const bulb = createFakeBulb(options);
  const port = await bulb.listen();
  const client = new WizClient({ port, retryDelays: [60, 60, 60], getBroadcastAddresses: () => ['127.0.0.1'] });
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'lumiwiz-'));
  const file = path.join(directory, 'data.json');
  const lights = new Lights(client, new JsonStore(file, { lights: [] }));
  t.after(async () => {
    client.close();
    await bulb.close();
    fs.rmSync(directory, { recursive: true });
  });
  return { bulb, client, lights, file };
}

test('discovers a light with its details and state', async (t) => {
  const { lights, file } = await setUp(t);
  const [light] = await lights.discover();
  assert.equal(light.id, 'd8a0110000aa');
  assert.equal(light.online, true);
  assert.equal(light.features.color, true);
  assert.equal(light.state.temp, 2700);
  assert.equal(JSON.parse(fs.readFileSync(file)).lights[0].ip, '127.0.0.1');
});

test('a removed light stays away until the user searches, and keeps its name and room', async (t) => {
  const { lights } = await setUp(t);
  const [{ id }] = await lights.discover();
  lights.update(id, { name: 'Desk', roomId: 'office', kind: 'floor' });
  lights.forget(id);
  await lights.refresh();
  assert.deepEqual(lights.list(), []);
  const [light] = await lights.discover();
  assert.deepEqual([light.name, light.roomId, light.kind, light.online], ['Desk', 'office', 'floor', true]);
  assert.deepEqual(lights.store.data.removedLights, []);
});

test('resends a command when a packet is lost', async (t) => {
  const { bulb, client } = await setUp(t, { dropFirst: 2 });
  await client.request('127.0.0.1', 'setPilot', { state: false });
  assert.equal(bulb.received.length, 3);
  assert.equal(bulb.pilot.state, false);
});

test('concurrent first requests all complete', async (t) => {
  const { client } = await setUp(t);
  const results = await Promise.all(['getPilot', 'getSystemConfig', 'getPilot'].map((m) => client.request('127.0.0.1', m)));
  assert.equal(results[1].moduleName, 'ESP01_SHRGB1C_31');
});

test('dragging a slider sends few commands and ends on the last value', async (t) => {
  const { bulb, lights } = await setUp(t, { delay: 15 });
  const [{ id }] = await lights.addByIp('127.0.0.1');
  const changes = [];
  for (let value = 20; value <= 90; value += 1) changes.push(lights.set(id, { dimming: value }));
  await Promise.all(changes);
  assert.equal(bulb.pilot.dimming, 90);
  assert.equal(bulb.received.filter((m) => m.method === 'setPilot').length, 2);
});

test('restores the real state when the light refuses a command', async (t) => {
  const { lights } = await setUp(t, { rejectSet: true });
  const [{ id }] = await lights.addByIp('127.0.0.1');
  await assert.rejects(lights.set(id, { dimming: 20 }), { code: -32602 });
  const [light] = lights.list();
  assert.equal(light.online, true);
  assert.equal(light.state.dimming, 70);
});

test('marks a light offline when it stops answering', async (t) => {
  const { lights } = await setUp(t);
  const [{ id }] = await lights.addByIp('127.0.0.1');
  lights.client.port = 9;
  await assert.rejects(lights.set(id, { on: false }));
  assert.equal(lights.list()[0].online, false);
});

test('merging keeps brightness and replaces the color mode', () => {
  assert.deepEqual(mergeParams({ state: true, dimming: 30, temp: 2700 }, { state: true, sceneId: 6 }), {
    state: true,
    dimming: 30,
    sceneId: 6,
  });
  assert.deepEqual(mergeParams({ state: true, dimming: 30 }, { state: false }), { state: false });
});

test('keeps a damaged data file instead of overwriting it', () => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'lumiwiz-'));
  const file = path.join(directory, 'data.json');
  fs.writeFileSync(file, '{"lights": [');
  assert.deepEqual(new JsonStore(file, { lights: [] }).data, { lights: [] });
  assert.equal(fs.existsSync(`${file}.broken`), true);
  fs.rmSync(directory, { recursive: true });
});

for (const moment of ['while waiting for a reply', 'between requests']) {
  test(`recovers when the socket fails ${moment}`, async (t) => {
    const sockets = [];
    const { createSocket } = dgram;
    t.mock.method(dgram, 'createSocket', (...args) => {
      const socket = createSocket(...args);
      sockets.push(socket);
      return socket;
    });
    const waiting = moment === 'while waiting for a reply';
    const { client } = await setUp(t, { dropFirst: waiting ? 1 : 0 });
    const first = client.request('127.0.0.1', 'getPilot');
    if (waiting) await new Promise((resolve) => setTimeout(resolve, 30));
    else await first;
    // sockets[0] belongs to the fake bulb.
    sockets[1].emit('error', new Error('recvmsg EHOSTUNREACH'));
    assert.equal((await first).state, true);
    assert.equal((await client.request('127.0.0.1', 'getPilot')).state, true);
    assert.equal(sockets.length, 3);
  });
}

test('an unreachable network does not stop the scan', async (t) => {
  const { client } = await setUp(t);
  const errors = [];
  client.onError = (error) => errors.push(error);
  client.getBroadcastAddresses = () => ['not an address', '127.0.0.1'];
  assert.equal((await client.discover(300)).length, 1);
  assert.ok(errors.length > 0);
});

test('a lamp saved by an earlier version becomes a desk lamp', () => {
  const client = new WizClient({ getBroadcastAddresses: () => [] });
  const store = { data: { lights: [{ id: 'aabbccddeeff', ip: '127.0.0.1', name: 'Lamp', kind: 'lamp' }] }, save() {} };
  const lights = new Lights(client, store);
  assert.equal(lights.list()[0].kind, 'desk');
  assert.throws(() => lights.update('aabbccddeeff', { kind: 'lamp' }), /kind/);
  client.close();
});
