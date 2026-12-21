import { randomUUID } from 'node:crypto';
import { EventEmitter } from 'node:events';
import { Scheduler, nextRun } from './automations.js';
import { cleanName } from './store.js';
import { cleanRgb } from '../shared/color.js';
import { adaptChange, buildPilot } from './wiz/protocol.js';

const PHOTO = /^(room|scene)-[a-z]+$/;
const TRIGGERS = ['time', 'sunrise', 'sunset'];

/**
 * Rooms, groups, scenes and automations on top of the lights.
 * Emits "changed" with a full snapshot, which is all the UI needs to draw itself.
 */
export class Home extends EventEmitter {
  constructor(lights, store) {
    super();
    this.lights = lights;
    this.store = store;
    this.scheduler = new Scheduler({
      getAutomations: () => store.data.automations,
      getLocation: () => store.data.settings.location,
      run: (automation) => this.#run(automation).catch((error) => this.emit('failed', error)),
    });
    lights.on('changed', () => {
      this.#addFirstRoom();
      this.#changed();
    });
    this.#addFirstRoom();
  }

  snapshot() {
    const { rooms, groups, scenes, automations, settings } = this.store.data;
    const now = new Date();
    return {
      lights: this.lights.list(),
      rooms,
      groups,
      scenes,
      settings,
      agentsAllowed: this.agentsAllowed,
      automations: automations.map((automation) => ({
        ...automation,
        nextRun: automation.enabled ? (nextRun(automation, now, settings.location)?.getTime() ?? null) : null,
      })),
    };
  }

  /** Applies one change to several lights, fitted to what each supports. */
  async setLights(ids, change) {
    buildPilot(change); // Reject a bad change before any light reacts to it.
    const targets = this.lights.list().filter(({ id }) => ids.includes(id));
    const results = await Promise.allSettled(targets.map(({ id, features }) => this.lights.set(id, adaptChange(change, features))));
    const failure = results.find(({ status }) => status === 'rejected');
    if (failure) throw failure.reason;
  }

  updateLight(id, changes) {
    if (changes.roomId) this.#find('rooms', changes.roomId);
    this.lights.update(id, changes);
  }

  saveRoom({ id, name, description = '', photo, favorite = false }) {
    this.#put('rooms', { id, name: cleanName(name), description: cleanText(description), photo: cleanPhoto(photo), favorite: Boolean(favorite) });
  }

  deleteRoom(id) {
    const { data } = this.store;
    for (const light of this.lights.list()) if (light.roomId === id) this.lights.update(light.id, { roomId: null });
    data.groups = data.groups.map((group) => ({ ...group, roomIds: group.roomIds.filter((roomId) => roomId !== id) }));
    // A scene or action for a deleted room must not turn into one for every light.
    data.scenes = data.scenes.map((scene) => (scene.roomIds ? { ...scene, roomIds: scene.roomIds.filter((roomId) => roomId !== id) } : scene));
    data.automations = data.automations.map((automation) => ({ ...automation, actions: automation.actions.filter(({ roomId }) => roomId !== id) }));
    this.#remove('rooms', id);
  }

  saveGroup({ id, name, roomIds }) {
    this.#put('groups', { id, name: cleanName(name), roomIds: this.#cleanRooms(roomIds) });
  }

  deleteGroup(id) {
    this.#remove('groups', id);
  }

  saveScene({ id, name, description = '', photo, favorite = false, roomIds = null, look }) {
    const existing = this.store.data.scenes.find((scene) => scene.id === id);
    this.#put('scenes', {
      id: existing?.id,
      name: cleanName(name),
      description: cleanText(description),
      photo: cleanPhoto(photo),
      favorite: Boolean(favorite),
      custom: existing?.custom ?? true,
      roomIds: roomIds === null ? null : this.#cleanRooms(roomIds),
      look: cleanLook(look),
    });
  }

  importScenes(scenes) {
    if (!Array.isArray(scenes) || scenes.length === 0 || scenes.length > 100) throw new Error('That file has no Lumiwiz scenes');
    // Room ids belong to the computer the scene came from, so imported scenes start with every light.
    for (const scene of scenes) this.saveScene({ ...scene, id: undefined, roomIds: null });
  }

  deleteScene(id) {
    const { data } = this.store;
    data.automations = data.automations.map((automation) => ({ ...automation, actions: automation.actions.filter(({ set }) => set.scene !== id) }));
    this.#remove('scenes', id);
  }

  /** Applies a scene to its own rooms, or only to the given lights. */
  async applyScene(id, lightIds = null) {
    const scene = this.#find('scenes', id);
    await this.setLights(lightIds ?? this.#lightsIn(scene.roomIds), scene.look);
  }

  saveAutomation({ id, name, description = '', icon = 'sun', enabled, trigger, days, condition = null, actions }) {
    if (!TRIGGERS.includes(trigger?.type)) throw new Error('Choose when the automation runs');
    if (trigger.type === 'time' && !/^([01]\d|2[0-3]):[0-5]\d$/.test(trigger.time)) throw new Error('Enter a time');
    this.#put('automations', {
      id,
      name: cleanName(name),
      description: cleanText(description),
      icon: String(icon).slice(0, 20),
      enabled: Boolean(enabled),
      trigger: trigger.type === 'time' ? { type: 'time', time: trigger.time } : { type: trigger.type },
      days: cleanDays(days),
      condition: cleanCondition(condition),
      actions: actions.map(({ roomId, set }) => {
        if (roomId) this.#find('rooms', roomId);
        return { roomId: roomId ?? null, set: this.#cleanAction(set) };
      }),
    });
    this.scheduler.tick();
  }

  deleteAutomation(id) {
    this.#remove('automations', id);
    this.scheduler.tick();
  }

  /** Runs an automation now, ignoring its condition, so the user can see what it does. */
  runAutomation(id) {
    return this.#perform(this.#find('automations', id));
  }

  saveSettings({ name = '', location = null }) {
    if (location) {
      const { latitude, longitude } = location;
      const valid = Number.isFinite(latitude) && Number.isFinite(longitude) && Math.abs(latitude) <= 90 && Math.abs(longitude) <= 180;
      if (!valid) throw new Error('Enter a latitude from -90 to 90 and a longitude from -180 to 180');
      location = { latitude, longitude };
    }
    this.store.data.settings = { name: String(name).trim().slice(0, 40), location };
    this.#saved();
    this.scheduler.tick();
  }

  get agentsAllowed() {
    return this.store.data.agentsAllowed;
  }

  allowAgents(allowed) {
    this.store.data.agentsAllowed = Boolean(allowed);
    this.#saved();
  }

  async #run(automation) {
    const { condition } = automation;
    if (condition?.days && !condition.days.includes(new Date().getDay())) return;
    if (condition?.lights) {
      await this.lights.refresh();
      const ids = automation.actions.flatMap(({ roomId }) => this.#lightsIn(roomId ? [roomId] : null));
      const anyOn = this.lights.list().some(({ id, online, state }) => ids.includes(id) && online && state.on);
      if (anyOn !== (condition.lights === 'on')) return;
    }
    await this.#perform(automation);
  }

  async #perform({ actions }) {
    for (const { roomId, set } of actions) {
      const change = set.scene ? this.#find('scenes', set.scene).look : set;
      await this.setLights(this.#lightsIn(roomId ? [roomId] : null), change);
    }
  }

  /** Light ids in the rooms, or every light when there is no list. */
  #lightsIn(roomIds) {
    return this.lights
      .list()
      .filter(({ roomId }) => roomIds === null || roomIds.includes(roomId))
      .map(({ id }) => id);
  }

  /** Gives the first light found a room, so Home is complete even with one light. */
  #addFirstRoom() {
    const { data } = this.store;
    const lights = this.lights.list();
    if (data.firstRoomAdded || lights.length === 0) return;
    data.firstRoomAdded = true;
    if (data.rooms.length > 0) return;
    const id = randomUUID();
    data.rooms = [{ id, name: 'My Room', description: 'Warm lights, peaceful vibes.', photo: 'room-myroom', favorite: false }];
    for (const light of lights) this.lights.update(light.id, { roomId: id });
  }

  #cleanAction(set) {
    if (set.scene) return { scene: this.#find('scenes', set.scene).id };
    return set.on === false ? { on: false } : cleanLook(set);
  }

  #cleanRooms(roomIds) {
    return this.store.data.rooms.map(({ id }) => id).filter((id) => roomIds.includes(id));
  }

  #find(list, id) {
    const item = this.store.data[list].find((entry) => entry.id === id);
    if (!item) throw new Error('That item no longer exists');
    return item;
  }

  #put(list, item) {
    const items = this.store.data[list];
    const exists = items.some(({ id }) => id === item.id);
    this.store.data[list] = exists ? items.map((entry) => (entry.id === item.id ? item : entry)) : [...items, { ...item, id: randomUUID() }];
    this.#saved();
  }

  #remove(list, id) {
    this.store.data[list] = this.store.data[list].filter((entry) => entry.id !== id);
    this.#saved();
  }

  #saved() {
    this.store.save();
    this.#changed();
  }

  #changed() {
    this.emit('changed', this.snapshot());
  }
}

const cleanDays = (days) => [0, 1, 2, 3, 4, 5, 6].filter((day) => days.includes(day));

/** A condition is about the day, { days: [1, 2] }, or the lights, { lights: 'on' | 'off' }. */
function cleanCondition(condition) {
  if (!condition) return null;
  if (Array.isArray(condition.days)) return { days: cleanDays(condition.days) };
  if (condition.lights === 'on' || condition.lights === 'off') return { lights: condition.lights };
  throw new Error('Unknown condition');
}

const cleanText = (text) => String(text).trim().slice(0, 120);

function cleanPhoto(photo) {
  if (!PHOTO.test(photo)) throw new Error('Choose a photo');
  return photo;
}

function cleanLook(look) {
  const { r, g, b, c, w, state, ...params } = buildPilot(look, [1000, 10000]);
  if (!state) throw new Error('A scene must turn lights on');
  return r === undefined ? params : { ...params, rgb: cleanRgb(look.rgb) };
}
