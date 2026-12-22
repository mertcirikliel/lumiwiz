import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { afterEach, test } from 'node:test';
import { Scheduler, nextRun } from '../src/main/automations.js';
import { DEFAULTS } from '../src/main/defaults.js';
import { Home } from '../src/main/home.js';
import { sunTimes } from '../src/main/sun.js';

const COLOR = { dimming: true, temp: true, color: true };
const WHITE = { dimming: true, temp: true, color: false };

class FakeLights extends EventEmitter {
  sent = [];
  constructor(lights) {
    super();
    this.items = lights.map((light) => ({ roomId: null, online: true, state: { on: false }, features: COLOR, ...light }));
  }
  list() { return this.items; }
  update(id, changes) { Object.assign(this.items.find((l) => l.id === id), changes); }
  async refresh() {}
  async set(id, change) {
    if (this.failure?.[id]) throw this.failure[id];
    this.sent.push([id, change]);
  }
}

const homes = [];
afterEach(() => {
  // The scheduler's timer would keep the tests running.
  for (const home of homes.splice(0)) home.scheduler.stop();
});

function setUp(lights = [{ id: 'a' }, { id: 'b', features: WHITE }], options) {
  const store = { data: structuredClone(DEFAULTS), save() {} };
  const fake = new FakeLights(lights);
  const home = new Home(fake, store, options);
  homes.push(home);
  return { home, store, lights: fake };
}

test('the first lights get a room once', () => {
  const { home, lights } = setUp();
  const [room] = home.snapshot().rooms;
  assert.equal(room.name, 'My Room');
  assert.equal(lights.items[0].roomId, room.id);
  home.deleteRoom(room.id);
  lights.emit('changed');
  assert.equal(home.snapshot().rooms.length, 0);
});

test('a scene is fitted to each light and limited to its rooms', async () => {
  const { home, lights } = setUp();
  await home.applyScene('movie');
  assert.deepEqual(lights.sent, [
    ['a', { on: true, dimming: 30, rgb: [110, 40, 255] }],
    ['b', { on: true, dimming: 30 }],
  ]);
  home.saveRoom({ name: 'Office', photo: 'room-workspace' });
  const office = home.snapshot().rooms[1];
  home.updateLight('b', { roomId: office.id });
  home.saveScene({ ...home.snapshot().scenes[0], roomIds: [office.id] });
  lights.sent = [];
  await home.applyScene('cozy');
  assert.deepEqual(lights.sent.map(([id]) => id), ['b']);
});

test('deleting a room never widens a scene or automation to every light', async () => {
  const { home, lights } = setUp();
  const [room] = home.snapshot().rooms;
  home.saveScene({ ...home.snapshot().scenes[0], roomIds: [room.id] });
  home.saveAutomation({ ...home.snapshot().automations[0], actions: [{ roomId: room.id, set: { on: false } }] });
  home.deleteRoom(room.id);
  await home.applyScene('cozy');
  await home.runAutomation('good-morning');
  assert.deepEqual(lights.sent, []);
});

test('rejects invalid scenes and automations', () => {
  const { home } = setUp();
  assert.throws(() => home.saveScene({ name: ' ', photo: 'scene-cozy', look: { temp: 2700 } }), /name/);
  assert.throws(() => home.saveScene({ name: 'X', photo: '../x', look: { temp: 2700 } }), /photo/);
  assert.throws(() => home.saveAutomation({ ...home.snapshot().automations[0], trigger: { type: 'time', time: '25:00' } }), /time/);
  assert.throws(() => home.importScenes('nope'), /no Lumiwiz scenes/);
});

test('conditions decide whether a scheduled run happens', async () => {
  const { home, lights } = setUp();
  const base = { ...home.snapshot().automations[0], enabled: true, actions: [{ roomId: null, set: { on: false } }] };
  const runWith = async (condition) => {
    lights.sent = [];
    home.saveAutomation({ ...base, condition });
    home.scheduler.run(home.snapshot().automations[0]);
    await new Promise((resolve) => setImmediate(resolve));
    return lights.sent.length;
  };
  assert.equal(await runWith(null), 2);
  assert.equal(await runWith({ lights: 'on' }), 0);
  assert.equal(await runWith({ lights: 'off' }), 2);
  assert.throws(() => home.saveAutomation({ ...base, condition: 'sometimes' }), /condition/);
});

/** Two rooms with a light each, and an automation that changes both. */
function setUpTwoRooms(options) {
  const parts = setUp([{ id: 'a', name: 'Desk' }, { id: 'b', name: 'Lamp' }], options);
  const { home } = parts;
  home.saveRoom({ name: 'Office', photo: 'room-workspace' });
  const [first, second] = home.snapshot().rooms;
  home.updateLight('b', { roomId: second.id });
  const id = home.saveAutomation({
    ...home.snapshot().automations[0],
    enabled: true,
    condition: null,
    actions: [{ roomId: first.id, set: { on: false } }, { roomId: second.id, set: { on: false } }],
  });
  const automation = () => home.snapshot().automations.find((item) => item.id === id);
  return { ...parts, automation };
}
const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const noReply = () => Object.assign(new Error('No reply'), { code: 'TIMEOUT' });

test('a light that does not answer does not stop later actions, and is tried again', async () => {
  const { home, lights, automation } = setUpTwoRooms({ retryDelays: [20, 20, 20] });
  lights.failure = { a: noReply() };
  home.scheduler.run(automation());
  await pause(5);
  assert.deepEqual(lights.sent.map(([id]) => id), ['b']);
  assert.equal(automation().lastRun.problem, 'Desk did not respond');
  lights.failure = null;
  await pause(60);
  assert.deepEqual(lights.sent.map(([id]) => id), ['b', 'a']);
  assert.equal(automation().lastRun.problem, null);
});

test('a retry never undoes a newer change, and a refused change is not retried', async () => {
  const { home, lights, automation } = setUpTwoRooms({ retryDelays: [20, 20] });
  lights.failure = { a: noReply() };
  home.scheduler.run(automation());
  await pause(5);
  lights.failure = null;
  await home.setLights(['a'], { on: true });
  await pause(60);
  assert.deepEqual(lights.sent.filter(([id]) => id === 'a'), [['a', { on: true }]]);

  lights.sent = [];
  lights.failure = { a: Object.assign(new Error('Invalid params'), { code: -32602 }) };
  home.scheduler.run(automation());
  await pause(5);
  lights.failure = null;
  await pause(60);
  assert.deepEqual(lights.sent.map(([id]) => id), ['b']);
  assert.equal(automation().lastRun.problem, 'Desk refused the change');
});

test('running an automation by hand reports a failure after trying every action', async () => {
  const { home, lights, automation } = setUpTwoRooms();
  lights.failure = { a: noReply() };
  await assert.rejects(home.runAutomation(automation().id), { code: 'TIMEOUT' });
  assert.deepEqual(lights.sent.map(([id]) => id), ['b']);
});

test('an automation that can never run is refused or explained', () => {
  const { home, store } = setUp();
  const base = { ...home.snapshot().automations[0], enabled: true, condition: null };
  assert.throws(() => home.saveAutomation({ ...base, days: [] }), /day/);
  assert.throws(() => home.saveAutomation({ ...base, days: [1], condition: { days: [0, 6] } }), /day/);
  assert.throws(() => home.saveAutomation({ ...base, actions: [] }), /action/);
  home.saveAutomation({ ...base, enabled: false, days: [] });
  assert.equal(home.snapshot().automations[0].problem, 'No days are chosen');
  // Earlier versions could save these turned on.
  store.data.automations[0] = { ...base, actions: [] };
  assert.equal(home.snapshot().automations[0].problem, 'It has no actions');
  assert.equal(home.snapshot().automations.find(({ id }) => id === 'sunset-lights').problem, 'Choose your city in Settings');
});

test('deleting a scene turns off an automation that is left without actions', () => {
  const { home } = setUp();
  const base = { ...home.snapshot().automations[0], id: undefined, enabled: true };
  const only = home.saveAutomation({ ...base, actions: [{ roomId: null, set: { scene: 'focus' } }] });
  const both = home.saveAutomation({ ...base, actions: [{ roomId: null, set: { scene: 'focus' } }, { roomId: null, set: { on: false } }] });
  home.deleteScene('focus');
  const enabled = (id) => home.snapshot().automations.find((item) => item.id === id).enabled;
  assert.equal(enabled(only), false);
  assert.equal(enabled(both), true);
});

test('finds the next run on the chosen days', () => {
  const automation = { trigger: { type: 'time', time: '07:00' }, days: [1, 2, 3, 4, 5] };
  const friday = new Date(2026, 11, 18, 7, 0);
  assert.deepEqual(nextRun(automation, friday), new Date(2026, 11, 21, 7, 0));
  assert.deepEqual(nextRun(automation, new Date(2026, 11, 18, 6, 59)), friday);
  assert.equal(nextRun({ ...automation, days: [] }, friday), null);
  assert.deepEqual(nextRun({ ...automation, condition: { days: [0, 3] } }, friday), new Date(2026, 11, 23, 7, 0));
  assert.equal(nextRun({ ...automation, condition: { days: [0, 6] } }, friday), null);
  assert.equal(nextRun({ trigger: { type: 'sunset' }, days: [1] }, friday, null), null);
});

test('the scheduler runs due automations once and skips long-missed ones', () => {
  let now = new Date(2026, 11, 21, 6, 59);
  const ran = [];
  const missed = [];
  const automation = { enabled: true, trigger: { type: 'time', time: '07:00' }, days: [1, 2] };
  const scheduler = new Scheduler({ getAutomations: () => [automation], getLocation: () => null, run: () => ran.push(now), onMissed: (_, due) => missed.push(due), now: () => now });
  now = new Date(2026, 11, 21, 7, 0, 1);
  scheduler.tick();
  scheduler.tick();
  assert.equal(ran.length, 1);
  now = new Date(2026, 11, 22, 11, 0); // woke up four hours late
  scheduler.tick();
  assert.equal(ran.length, 1);
  assert.deepEqual(missed, [new Date(2026, 11, 22, 7, 0)]);
  scheduler.stop();
});

test('sun times match published values within five minutes', () => {
  // Ankara, 21 June 2024: sunrise 05:20, sunset 20:20 local time (UTC+3).
  const { sunrise, sunset } = sunTimes(new Date(2024, 5, 21), { latitude: 39.93, longitude: 32.86 });
  assert.ok(Math.abs(sunrise - Date.UTC(2024, 5, 21, 2, 20)) < 5 * 60_000, sunrise.toISOString());
  assert.ok(Math.abs(sunset - Date.UTC(2024, 5, 21, 17, 20)) < 5 * 60_000, sunset.toISOString());
  assert.equal(sunTimes(new Date(2024, 5, 21), { latitude: 78, longitude: 15 }), null);
});

test('the city sets sunrise and sunset', () => {
  const { home } = setUp();
  const sunset = () => home.snapshot().automations.find(({ id }) => id === 'sunset-lights');
  assert.throws(() => home.saveSettings({ location: { city: 'Nowhere', latitude: 91, longitude: 0 } }), /city/);
  assert.throws(() => home.saveSettings({ location: { city: '', latitude: 40, longitude: 33 } }));
  home.saveSettings({ location: { city: 'Ankara, Türkiye', latitude: 39.92, longitude: 32.85 } });
  assert.deepEqual(home.snapshot().settings.location, { city: 'Ankara, Türkiye', latitude: 39.92, longitude: 32.85 });
  assert.equal(sunset().problem ?? null, null);
  home.saveSettings({ location: null });
  assert.equal(home.snapshot().settings.location, null);
});

test('the AI agent card stays hidden once dismissed', () => {
  const { home, store } = setUp();
  assert.equal(home.snapshot().agentCardHidden, false);
  home.hideAgentCard();
  assert.equal(home.snapshot().agentCardHidden, true);
  assert.equal(store.data.agentCardHidden, true);
});
