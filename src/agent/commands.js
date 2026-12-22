// Everything an AI agent can do. The command line, the MCP server and the guide are all built
// from this list. App settings are left out on purpose: only the user changes those.
import { adaptChange, applyPilot, buildPilot } from '../main/wiz/protocol.js';
import { AgentError, describeFailure, explain } from '../shared/errors.js';
import { KINDS } from '../shared/kinds.js';
import { WIZ_SCENES } from '../shared/wizScenes.js';

export const ROOM_PHOTOS = ['bathroom', 'bedroom', 'kitchen', 'living', 'myroom', 'workspace'];
export const SCENE_PHOTOS = ['cozy', 'deepwork', 'focus', 'movie', 'party', 'reading', 'sunset', 'wakeup'];
const ICONS = ['sun', 'sunset', 'moon', 'calendar', 'briefcase', 'home'];
const DAYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];

const text = (description, more) => ({ type: 'string', description, ...more });
const flag = (description) => ({ type: 'boolean', description });
const list = (description, items = { type: 'string' }) => ({ type: 'array', items, description });

const LOOK = {
  color: text('Color as hex, such as #ff7a1e. Use only one of color, warmth and effect'),
  warmth: { type: 'integer', minimum: 1000, maximum: 10000, description: 'White light in kelvin: 2700 is warm, 4000 neutral, 6500 cool daylight' },
  effect: text('An effect built into the light', { enum: WIZ_SCENES.map(({ name }) => name) }),
  brightness: { type: 'integer', minimum: 10, maximum: 100, description: 'Percent' },
};
const DETAILS = {
  description: text('Short text shown under the name'),
  favorite: flag('Whether it is marked as a favorite'),
};
const ROOM = { ...DETAILS, photo: text('Picture', { enum: ROOM_PHOTOS }) };
const SCENE = {
  ...DETAILS,
  photo: text('Picture', { enum: SCENE_PHOTOS }),
  rooms: list('Names of the rooms it changes, or "all" for every light'),
  ...LOOK,
};
const ACTION = {
  type: 'object',
  properties: {
    room: text('Room to change. Leave out for every light'),
    scene: text('Scene to apply. Use this, off, or a look'),
    off: flag('Turn the lights off'),
    ...LOOK,
  },
};
const AUTOMATION = {
  at: text('When it runs: a 24-hour time such as 07:30, or "sunrise" or "sunset"'),
  days: list('Days it runs', { type: 'string', enum: DAYS }),
  actions: list('What it does, in order', ACTION),
  onlyIf: text('Run only if a light is already on, or if all are off', { enum: ['lights-on', 'lights-off', 'always'] }),
  description: DETAILS.description,
  icon: text('Icon', { enum: ICONS }),
  enabled: flag('Whether it runs on schedule'),
};
const NAME = text('Name or id');
const NEW_NAME = text('A new name, up to 40 characters');

const article = (kind) => (kind === 'automation' ? 'an automation' : `a ${kind}`);

/**
 * "main" is the input that can be given without its name on the command line.
 * "run" receives { home, lights, version } and the checked input. What it returns is sent to the agent.
 */
export const COMMANDS = [
  {
    name: 'status',
    summary: 'Shows every light, room, group, scene and automation as it is now. Looks for lights if none are known',
    readOnly: true,
    async run(app) {
      await app.lights.refresh();
      return describeHome(app);
    },
  },
  {
    name: 'find-lights',
    summary: 'Searches the home network for lights and adds the ones it finds',
    async run(app) {
      await app.lights.discover();
      return { lights: describeHome(app).lights };
    },
  },
  {
    name: 'add-light',
    summary: 'Adds a light by its IP address, when searching does not find it',
    main: 'ip',
    required: ['ip'],
    input: { ip: text('Address shown in the WiZ app, such as 192.168.1.20') },
    async run(app, { ip }) {
      await app.lights.addByIp(ip);
      return { light: describeHome(app).lights.find((light) => light.ip === ip) };
    },
  },
  {
    name: 'set-lights',
    summary: 'Turns lights on or off and changes their color or brightness. Changes every light unless given a light, room or group. Setting a look also turns the lights on. What is left out, such as brightness, stays as it is',
    input: {
      light: text('Change only this light'),
      room: text('Change only this room'),
      group: text('Change only the rooms in this group'),
      power: text('Turn on or off', { enum: ['on', 'off'] }),
      ...LOOK,
    },
    async run(app, { light, room, group, power, ...look }) {
      if ([light, room, group].filter(Boolean).length > 1) throw new Error('Choose only one of light, room and group');
      const change = power === 'off' ? { on: false } : { on: true, ...toLook(look) };
      if (power === 'off' && Object.keys(look).length > 0) throw new Error('Lights cannot be turned off and given a look at once');
      if (!power && Object.keys(look).length === 0) throw new Error('Say what to change, such as power, brightness, color, warmth or effect');
      let targets = app.lights.list();
      if (light) targets = [find(app, 'lights', light)];
      if (room) targets = lightsIn(app, [find(app, 'rooms', room).id]);
      if (group) targets = lightsIn(app, find(app, 'groups', group).roomIds);
      return changeEach(app, targets, (id) => app.home.setLights([id], change), change);
    },
  },
  {
    name: 'edit-light',
    summary: 'Changes the name, room or kind of a light',
    main: 'name',
    required: ['name'],
    input: { name: NAME, newName: NEW_NAME, room: text('Room it is in, or "none"'), kind: text('What it looks like', { enum: Object.keys(KINDS) }) },
    run(app, { name, newName, room, kind }) {
      const { id } = find(app, 'lights', name);
      if (newName) checkFree(app, 'lights', newName, id);
      const roomId = room === undefined ? undefined : room === 'none' ? null : find(app, 'rooms', room).id;
      app.home.updateLight(id, { name: newName, roomId, kind });
      return { light: describeHome(app).lights.find((light) => light.id === id) };
    },
  },
  {
    name: 'blink-light',
    summary: 'Makes a light blink, so the user can see which one it is',
    main: 'name',
    required: ['name'],
    input: { name: NAME },
    async run(app, { name }) {
      const light = find(app, 'lights', name);
      await app.lights.identify(light.id);
      return { blinked: light.name };
    },
  },
  {
    name: 'forget-light',
    summary: 'Removes a light from Lumiwiz. It stays away until find-lights or add-light brings it back, with its name and room',
    destructive: true,
    main: 'name',
    required: ['name'],
    input: { name: NAME },
    run(app, { name }) {
      const light = find(app, 'lights', name);
      app.lights.forget(light.id);
      return { removed: light.name };
    },
  },

  ...itemCommands('room', 'rooms', {
    input: ROOM,
    save: (app, { photo, ...changes }, old) => app.home.saveRoom({ photo: 'room-myroom', ...old, ...changes, ...(photo && { photo: `room-${photo}` }) }),
    remove: (app, id) => app.home.deleteRoom(id),
    deleteNote: 'Its lights stay, without a room. Scenes and automations stop using the room, and an automation left without actions is turned off',
  }),
  ...itemCommands('group', 'groups', {
    input: { rooms: list('Names of the rooms in it') },
    required: ['rooms'],
    about: 'A group is a set of rooms',
    save: (app, { rooms, ...changes }, old) => app.home.saveGroup({ ...old, ...changes, ...(rooms && { roomIds: rooms.map((room) => find(app, 'rooms', room).id) }) }),
    remove: (app, id) => app.home.deleteGroup(id),
  }),
  {
    name: 'apply-scene',
    summary: 'Applies a scene now',
    main: 'name',
    required: ['name'],
    input: { name: NAME, room: text('Apply it only in this room') },
    run(app, { name, room }) {
      const scene = find(app, 'scenes', name);
      const roomIds = room ? [find(app, 'rooms', room).id] : scene.roomIds;
      const targets = roomIds ? lightsIn(app, roomIds) : app.lights.list();
      return changeEach(app, targets, (id) => app.home.applyScene(scene.id, [id]), scene.look);
    },
  },
  ...itemCommands('scene', 'scenes', {
    input: SCENE,
    about: 'A scene is a saved look. It needs a color, warmth or effect, and usually a brightness',
    save(app, { photo, rooms, color, warmth, effect, brightness, ...changes }, old) {
      const look = mergeLook(old?.look, toLook({ color, warmth, effect, brightness }));
      if (!look.rgb && !look.temp && !look.sceneId) throw new Error('A scene needs a color, warmth or effect');
      const roomIds = rooms && (rooms.includes('all') ? null : rooms.map((room) => find(app, 'rooms', room).id));
      app.home.saveScene({ photo: 'scene-cozy', roomIds: null, ...old, ...changes, look, ...(photo && { photo: `scene-${photo}` }), ...(rooms && { roomIds }) });
    },
    remove: (app, id) => app.home.deleteScene(id),
    deleteNote: 'Automations stop using it, and one left without actions is turned off',
  }),
  {
    name: 'run-automation',
    summary: 'Runs an automation once now, ignoring its schedule and condition',
    main: 'name',
    required: ['name'],
    input: { name: NAME },
    async run(app, { name }) {
      const automation = find(app, 'automations', name);
      await app.home.runAutomation(automation.id);
      await app.lights.read(app.lights.list().map(({ id }) => id));
      return { ran: automation.name, lights: describeHome(app).lights };
    },
  },
  ...itemCommands('automation', 'automations', {
    input: AUTOMATION,
    required: ['at', 'actions'],
    about: 'An automation changes lights on a schedule. It runs every day unless given days',
    save(app, { at, days, actions, onlyIf, ...changes }, old) {
      const automation = { enabled: true, days: DAYS.map((_, day) => day), condition: null, ...old, ...changes };
      if (at) automation.trigger = ['sunrise', 'sunset'].includes(at) ? { type: at } : { type: 'time', time: at };
      if (days) {
        automation.days = days.map((day) => DAYS.indexOf(day));
        // A condition about days made in the app would silently override the new days.
        if (automation.condition?.days) automation.condition = null;
      }
      if (onlyIf) automation.condition = onlyIf === 'always' ? null : { lights: onlyIf === 'lights-on' ? 'on' : 'off' };
      if (actions) {
        if (actions.length === 0) throw new Error('An automation needs at least one action');
        automation.actions = actions.map((action) => toAction(app, action));
      }
      app.home.saveAutomation(automation);
    },
    remove: (app, id) => app.home.deleteAutomation(id),
  }),
];

/** The add, edit and delete commands for one kind of item. */
function itemCommands(kind, listName, { input, required = [], about, save, remove, deleteNote }) {
  const saved = (app, id) => ({ [kind]: describeHome(app)[listName].find((item) => item.id === id) });
  const items = (app) => app.home.snapshot()[listName];
  return [
    {
      name: `add-${kind}`,
      summary: about ? `Creates ${article(kind)}. ${about}` : `Creates ${article(kind)}`,
      main: 'name',
      required: ['name', ...required],
      input: { name: NEW_NAME, ...input },
      run(app, values) {
        checkFree(app, listName, values.name);
        const before = new Set(items(app).map(({ id }) => id));
        save(app, values);
        return saved(app, items(app).find(({ id }) => !before.has(id)).id);
      },
    },
    {
      name: `edit-${kind}`,
      summary: `Changes ${article(kind)}. What is left out stays as it is`,
      main: 'name',
      required: ['name'],
      input: { name: NAME, newName: NEW_NAME, ...input },
      run(app, { name, newName, ...changes }) {
        const old = find(app, listName, name);
        if (newName) checkFree(app, listName, newName, old.id);
        save(app, { ...changes, name: newName ?? old.name }, old);
        return saved(app, old.id);
      },
    },
    {
      name: `delete-${kind}`,
      summary: `Deletes ${article(kind)}. ${deleteNote ? `${deleteNote}. ` : ''}This cannot be undone`,
      destructive: true,
      main: 'name',
      required: ['name'],
      input: { name: NAME },
      run(app, { name }) {
        const old = find(app, listName, name);
        remove(app, old.id);
        return { deleted: old.name };
      },
    },
  ];
}

/** JSON Schema of a command's input. */
export const inputSchema = ({ input = {}, required = [] }) => ({ type: 'object', properties: input, required, additionalProperties: false });

/** Runs a command by name. Failures are errors whose message tells the agent what to do. */
export async function runCommand(app, name, input = {}) {
  const command = COMMANDS.find((entry) => entry.name === name);
  if (!command) throw new Error(`Unknown command "${name}"`);
  check(input, inputSchema(command), 'input');
  return command.run(app, input);
}

/** Checks a value against the parts of JSON Schema used above. */
function check(value, schema, label) {
  const fail = (expected) => {
    throw new Error(`${label}: expected ${expected}`);
  };
  if (schema.type === 'string' && typeof value !== 'string') fail('text');
  if (schema.type === 'boolean' && typeof value !== 'boolean') fail('true or false');
  if (schema.type === 'integer') {
    if (!Number.isInteger(value) || value < schema.minimum || value > schema.maximum) fail(`a whole number from ${schema.minimum} to ${schema.maximum}`);
  }
  if (schema.enum && !schema.enum.includes(value)) fail(`one of ${schema.enum.join(', ')}`);
  if (schema.type === 'array') {
    if (!Array.isArray(value)) fail('a list');
    value.forEach((item, index) => check(item, schema.items, `${label}[${index}]`));
  }
  if (schema.type === 'object') {
    if (value === null || typeof value !== 'object' || Array.isArray(value)) fail('an object');
    for (const [key, item] of Object.entries(value)) {
      if (!Object.hasOwn(schema.properties, key)) throw new Error(`Unknown ${label} "${key}". Known: ${Object.keys(schema.properties).join(', ') || 'none'}`);
      check(item, schema.properties[key], key);
    }
    for (const key of schema.required ?? []) if (value[key] === undefined) throw new Error(`Missing "${key}"`);
  }
}

const same = (a, b) => a.trim().toLowerCase() === b.trim().toLowerCase();
const itemsOf = (app, listName) => (listName === 'lights' ? app.lights.list() : app.home.snapshot()[listName]);

/** Finds an item by id, or by name in any letter case. */
function find(app, listName, wanted) {
  const items = itemsOf(app, listName);
  const byId = items.find(({ id }) => id === wanted);
  if (byId) return byId;
  const matches = items.filter(({ name }) => same(name, wanted));
  if (matches.length === 1) return matches[0];
  if (matches.length > 1) throw new Error(`Several ${listName} are called "${wanted}". Use an id: ${matches.map(({ id }) => id).join(', ')}`);
  throw new Error(`No match for "${wanted}" in ${listName}. There are: ${items.map(({ name }) => name).join(', ') || 'none yet'}`);
}

function checkFree(app, listName, name, ownId) {
  if (itemsOf(app, listName).some((item) => item.id !== ownId && same(item.name, name))) throw new Error(`The name "${name}" is already used in ${listName}`);
}

const lightsIn = (app, roomIds) => app.lights.list().filter(({ roomId }) => roomIds.includes(roomId));

/**
 * Changes lights separately, so one that is off at the wall does not hide that the others worked.
 * Then asks each light for its state, so the answer is what the light reports and not what was requested.
 */
async function changeEach(app, targets, change, look) {
  if (targets.length === 0) throw new Error('There are no lights there. Use status to see the lights and their rooms');
  const results = await Promise.allSettled(targets.map(({ id }) => change(id)));
  const failed = targets.flatMap(({ name }, index) => (results[index].status === 'rejected' ? [{ light: name, ...describeFailure(results[index].reason) }] : []));
  if (failed.length === targets.length) throw new AgentError(failed[0].code, failed.map(({ light, message }) => `${light}: ${message}`).join('\n'));
  const changed = targets.filter((_, index) => results[index].status === 'fulfilled');
  await app.lights.read(changed.map(({ id }) => id));
  const outcomes = new Map(changed.map((light) => [light.id, outcome(app.lights.list().find(({ id }) => id === light.id), look)]));
  const unsupported = targets.filter(({ features }) => (look.rgb && !features.color) || (look.temp && !features.temp) || (look.sceneId && !features.dimming));
  return {
    lights: describeHome(app)
      .lights.filter(({ id }) => outcomes.has(id))
      .map((light) => ({ result: outcomes.get(light.id), ...light })),
    ...(failed.length > 0 && { failed }),
    ...(unsupported.length > 0 && { note: `These lights cannot show that color or white: ${unsupported.map(({ name }) => name).join(', ')}` }),
  };
}

/** Compares what a light reports after a change with what was requested. */
function outcome({ online, state, features, kelvin }, look) {
  if (!online) return 'accepted';
  const params = buildPilot(adaptChange(look, features), kelvin);
  const wanted = applyPilot({}, params);
  const matches = Object.entries(wanted).every(([key, value]) => {
    if (value === null) return true;
    // Lights may round color levels.
    if (key === 'rgb') return state.rgb?.every((channel, index) => Math.abs(channel - value[index]) <= 3);
    return state[key] === value;
  });
  return matches ? 'confirmed' : 'different';
}

function toLook({ color, warmth, effect, brightness }) {
  const look = {};
  if ([color, warmth, effect].filter((value) => value !== undefined).length > 1) throw new Error('Use only one of color, warmth and effect');
  if (color !== undefined) {
    if (!/^#?[0-9a-f]{6}$/i.test(color)) throw new Error('Write the color as hex, such as #ff7a1e');
    look.rgb = [...Buffer.from(color.replace('#', ''), 'hex')];
  }
  if (warmth !== undefined) look.temp = warmth;
  if (effect !== undefined) look.sceneId = WIZ_SCENES.find(({ name }) => name === effect).id;
  if (brightness !== undefined) look.dimming = brightness;
  return look;
}

/** Changes part of a look. A new color, warmth or effect replaces the old one. */
function mergeLook({ rgb, temp, sceneId, ...rest } = {}, next) {
  const hasMode = next.rgb || next.temp || next.sceneId;
  return { ...rest, ...(!hasMode && { rgb, temp, sceneId }), ...next };
}

function toAction(app, { room, scene, off, ...look }) {
  const kinds = [scene !== undefined, Boolean(off), Object.keys(look).length > 0].filter(Boolean).length;
  if (kinds !== 1) throw new Error('Each action needs exactly one of: scene, off, or a look such as color or brightness');
  const set = scene !== undefined ? { scene: find(app, 'scenes', scene).id } : off ? { on: false } : { on: true, ...toLook(look) };
  return { roomId: room ? find(app, 'rooms', room).id : null, set };
}

const toHex = (rgb) => `#${Buffer.from(rgb).toString('hex')}`;

const describeLook = ({ rgb, temp, sceneId, dimming }) => ({
  ...(sceneId ? { effect: WIZ_SCENES.find(({ id }) => id === sceneId)?.name ?? `Effect ${sceneId}` } : rgb ? { color: toHex(rgb) } : temp ? { warmth: temp } : {}),
  ...(dimming && { brightness: dimming }),
});

const removePrefix = (photo) => photo.slice(photo.indexOf('-') + 1);

/** The whole home in the words the commands use: names instead of ids, and hex colors. */
export function describeHome({ home, version }) {
  const { lights, rooms, groups, scenes, automations, settings } = home.snapshot();
  const roomName = (id) => rooms.find((room) => room.id === id)?.name ?? null;
  const usesSun = automations.some(({ enabled, trigger }) => enabled && trigger.type !== 'time');
  return {
    version,
    lights: lights.map(({ id, name, roomId, kind, model, ip, online, problem, state, features, kelvin }) => ({
      id,
      name,
      room: roomName(roomId),
      kind,
      model,
      ip,
      online,
      ...(!online && problem && { problem: explain({ message: String(problem), code: problem }) }),
      power: state.on ? 'on' : 'off',
      ...describeLook(state),
      canChange: [features.dimming && 'brightness', features.temp && 'warmth', features.color && 'color', features.dimming && 'effect'].filter(Boolean),
      ...(features.temp && { warmthRange: kelvin }),
    })),
    rooms: rooms.map(({ id, name, description, photo, favorite }) => ({
      id,
      name,
      description,
      photo: removePrefix(photo),
      favorite,
      lights: lights.filter(({ roomId }) => roomId === id).map((light) => light.name),
    })),
    groups: groups.map(({ id, name, roomIds }) => ({ id, name, rooms: roomIds.map(roomName) })),
    scenes: scenes.map(({ id, name, description, photo, favorite, roomIds, look }) => ({
      id,
      name,
      description,
      photo: removePrefix(photo),
      favorite,
      rooms: roomIds ? roomIds.map(roomName) : ['all'],
      ...describeLook(look),
    })),
    automations: automations.map(({ id, name, description, icon, enabled, trigger, days, condition, actions, nextRun, problem, lastRun }) => ({
      id,
      name,
      description,
      icon,
      enabled,
      at: trigger.time ?? trigger.type,
      days: days.map((day) => DAYS[day]),
      ...(condition?.lights && { onlyIf: `lights-${condition.lights}` }),
      ...(condition?.days && { onlyOnDays: condition.days.map((day) => DAYS[day]) }),
      actions: actions.map(({ roomId, set }) => ({
        ...(roomId && { room: roomName(roomId) }),
        ...(set.scene ? { scene: scenes.find((scene) => scene.id === set.scene)?.name } : set.on === false ? { off: true } : describeLook(set)),
      })),
      nextRun: nextRun ? new Date(nextRun).toString() : null,
      ...(problem && { problem }),
      ...(lastRun && { lastRun: { at: new Date(lastRun.time).toString(), ...(lastRun.problem && { problem: lastRun.problem }) } }),
    })),
    ...(!settings.location && usesSun && { note: 'Sunrise and sunset automations cannot run until the user chooses their city in Lumiwiz under Settings' }),
  };
}
