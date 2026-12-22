import { randomUUID } from 'node:crypto';
import { EventEmitter } from 'node:events';
import { LATE_LIMIT_MS, Scheduler, activeDays, nextRun } from './automations.js';
import { cleanName } from './store.js';
import { cleanRgb } from '../shared/color.js';
import { adaptChange, buildPilot } from './wiz/protocol.js';

const PHOTO = /^(room|scene)-[a-z]+$/;
const TRIGGERS = ['time', 'sunrise', 'sunset'];
// When to try again after a scheduled run could not reach a light.
const RETRY_DELAYS = [15_000, 45_000, 60_000, 120_000];

/**
 * Rooms, groups, scenes and automations on top of the lights.
 * Emits "changed" with a full snapshot, which is all the UI needs to draw itself.
 */
export class Home extends EventEmitter {
  // The latest change sent to each light, so that a retry never undoes a newer one.
  #latest = new Map();

  constructor(lights, store, { retryDelays = RETRY_DELAYS } = {}) {
    super();
    this.lights = lights;
    this.store = store;
    this.retryDelays = retryDelays;
    this.scheduler = new Scheduler({
      getAutomations: () => store.data.automations,
      getLocation: () => store.data.settings.location,
      run: (automation) => this.#run(automation).catch((error) => this.emit('failed', error)),
      onMissed: ({ id }, due) => this.#record(id, due.getTime(), 'Missed because the computer was asleep'),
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
      agentCardHidden: Boolean(this.store.data.agentCardHidden),
      hasRemovedLights: (this.store.data.removedLights ?? []).length > 0,
      automations: automations.map((automation) => ({
        ...automation,
        nextRun: automation.enabled ? (nextRun(automation, now, settings.location)?.getTime() ?? null) : null,
        problem: this.#findProblem(automation),
        lastRun: this.store.data.lastRuns?.[automation.id] ?? null,
      })),
    };
  }

  /** Applies one change to several lights, fitted to what each supports. */
  async setLights(ids, change) {
    buildPilot(change); // Reject a bad change before any light reacts to it.
    const [failure] = await this.#setEach(ids, change);
    if (failure) throw failure.error;
  }

  /** Applies a change to each light and returns the ones that failed, as [{ light, change, error }]. */
  async #setEach(ids, change) {
    const targets = this.lights.list().filter(({ id }) => ids.includes(id));
    const results = await Promise.allSettled(
      targets.map(({ id, features }) => {
        this.#latest.set(id, change);
        return this.lights.set(id, adaptChange(change, features));
      }),
    );
    return targets.flatMap((light, index) => (results[index].status === 'rejected' ? [{ light, change, error: results[index].reason }] : []));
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
    data.removedLights = (data.removedLights ?? []).map((light) => (light.roomId === id ? { ...light, roomId: null } : light));
    this.#removeActions(({ roomId }) => roomId === id);
    this.#remove('rooms', id);
  }

  saveGroup({ id, name, roomIds }) {
    this.#put('groups', { id, name: cleanName(name), roomIds: this.#cleanRooms(roomIds) });
  }

  deleteGroup(id) {
    this.#remove('groups', id);
  }

  /** Creates or replaces a scene, and returns its id. */
  saveScene({ id, name, description = '', photo, favorite = false, roomIds = null, look }) {
    const existing = this.store.data.scenes.find((scene) => scene.id === id);
    return this.#put('scenes', {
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
    this.#removeActions(({ set }) => set.scene === id);
    this.#remove('scenes', id);
  }

  /** Applies a scene to its own rooms, or only to the given lights. */
  async applyScene(id, lightIds = null) {
    const scene = this.#find('scenes', id);
    await this.setLights(lightIds ?? this.#lightsIn(scene.roomIds), scene.look);
  }

  /** Creates or replaces an automation, and returns its id. */
  saveAutomation({ id, name, description = '', icon = 'sun', enabled, trigger, days, condition = null, actions }) {
    if (!TRIGGERS.includes(trigger?.type)) throw new Error('Choose when the automation runs');
    if (trigger.type === 'time' && !/^([01]\d|2[0-3]):[0-5]\d$/.test(trigger.time)) throw new Error('Enter a time');
    if (enabled && activeDays({ days, condition }).length === 0) throw new Error('Choose at least one day for the automation to run');
    if (enabled && actions.length === 0) throw new Error('Add at least one action before you turn the automation on');
    const savedId = this.#put('automations', {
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
    return savedId;
  }

  deleteAutomation(id) {
    delete this.store.data.lastRuns?.[id];
    this.#remove('automations', id);
    this.scheduler.tick();
  }

  /** Runs an automation now, ignoring its condition, so the user can see what it does. */
  async runAutomation(id) {
    const failures = await this.#perform(this.#find('automations', id));
    this.#record(id, Date.now(), describeFailures(failures));
    if (failures.length > 0) throw failures[0].error;
  }

  saveSettings({ location = null }) {
    if (location) {
      const { city, latitude, longitude } = location;
      const valid = Number.isFinite(latitude) && Number.isFinite(longitude) && Math.abs(latitude) <= 90 && Math.abs(longitude) <= 180;
      if (!valid) throw new Error('Choose a city');
      location = { city: cleanName(city), latitude, longitude };
    }
    this.store.data.settings = { location };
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

  /** Stops Home from suggesting an AI agent. */
  hideAgentCard() {
    this.store.data.agentCardHidden = true;
    this.#saved();
  }

  async #run(automation) {
    const { condition } = automation;
    if (condition?.lights) {
      await this.lights.refresh();
      const ids = automation.actions.flatMap(({ roomId }) => this.#lightsIn(roomId ? [roomId] : null));
      const anyOn = this.lights.list().some(({ id, online, state }) => ids.includes(id) && online && state.on);
      if (anyOn !== (condition.lights === 'on')) return;
    }
    const time = Date.now();
    let failures = await this.#perform(automation);
    this.#record(automation.id, time, describeFailures(failures));

    for (const delay of this.retryDelays) {
      if (!failures.some(canRetry)) return;
      await new Promise((resolve) => setTimeout(resolve, delay).unref());
      // The computer may have slept in between. Lights must not change long after the planned time.
      if (Date.now() - time > LATE_LIMIT_MS) return;
      if (!this.store.data.automations.some(({ id, enabled }) => id === automation.id && enabled)) return;
      const waiting = failures.filter(({ light, change }) => this.#latest.get(light.id) === change);
      const results = await Promise.all(waiting.map((failure) => (canRetry(failure) ? this.#setEach([failure.light.id], failure.change) : [failure])));
      failures = results.flat();
      this.#record(automation.id, time, describeFailures(failures));
    }
  }

  /** Runs every action, even if a light in an earlier one failed. Returns the failures that still matter. */
  async #perform({ actions }) {
    const failures = [];
    for (const { roomId, set } of actions) {
      const change = { ...(set.scene ? this.#find('scenes', set.scene).look : set) };
      failures.push(...(await this.#setEach(this.#lightsIn(roomId ? [roomId] : null), change)));
    }
    // A later action or the user may have changed the light since.
    return failures.filter(({ light, change }) => this.#latest.get(light.id) === change);
  }

  /** Remembers how the last run went. */
  #record(id, time, problem) {
    if (!this.store.data.automations.some((automation) => automation.id === id)) return;
    this.store.data.lastRuns = { ...this.store.data.lastRuns, [id]: { time, problem } };
    this.#saved();
  }

  /** Why an automation can never do anything, or null if it can. */
  #findProblem(automation) {
    const { trigger, actions } = automation;
    if (activeDays(automation).length === 0) return 'No days are chosen';
    if (actions.length === 0) return 'It has no actions';
    if (trigger.type !== 'time' && !this.store.data.settings.location) return 'Choose your city in Settings';
    if (actions.every(({ roomId }) => this.#lightsIn(roomId ? [roomId] : null).length === 0)) return 'It has no lights to change';
    return null;
  }

  /** Removes actions that used a deleted room or scene. An automation left without any is turned off. */
  #removeActions(isGone) {
    const { data } = this.store;
    data.automations = data.automations.map((automation) => {
      const actions = automation.actions.filter((action) => !isGone(action));
      return { ...automation, actions, enabled: automation.enabled && actions.length > 0 };
    });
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
    const id = exists ? item.id : randomUUID();
    this.store.data[list] = exists ? items.map((entry) => (entry.id === id ? item : entry)) : [...items, { ...item, id }];
    this.#saved();
    return id;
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

// An error code from the light means that it refused the change, and would refuse it again.
const canRetry = ({ error }) => typeof error.code !== 'number';

function describeFailures(failures) {
  if (failures.length === 0) return null;
  const names = [...new Set(failures.map(({ light }) => light.name))];
  const who = names.length > 2 ? `${names.length} lights` : names.join(' and ');
  return failures.some(canRetry) ? `${who} did not respond` : `${who} refused the change`;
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
