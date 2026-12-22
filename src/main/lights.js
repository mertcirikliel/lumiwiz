import { EventEmitter } from 'node:events';
import net from 'node:net';
import { KINDS } from '../shared/kinds.js';
import { cleanName } from './store.js';
import { applyPilot, buildPilot, parseFeatures, parseKelvin, parsePilot } from './wiz/protocol.js';

const ACTIVITY_LIMIT = 20;

/**
 * Owns the list of known lights. Lights are identified by MAC address, because
 * the router can give a bulb a new IP address at any time.
 * Emits "changed" with the full list whenever something the UI shows changes.
 */
export class Lights extends EventEmitter {
  #lights = new Map();
  #scan = null;
  #restoreRemoved = false;

  constructor(client, store) {
    super();
    this.client = client;
    this.store = store;
    for (const saved of store.data.lights) this.#add(saved);
  }

  list() {
    return [...this.#lights.values()].map(({ queued, sending, revision, ...light }) => light);
  }

  /**
   * Scans the network. Calls made during a scan share its result.
   * Lights the user removed come back only when the user asks for the scan.
   */
  discover({ restoreRemoved = true } = {}) {
    this.#restoreRemoved ||= restoreRemoved;
    this.#scan ??= this.#discover().finally(() => {
      this.#scan = null;
      this.#restoreRemoved = false;
    });
    return this.#scan;
  }

  async addByIp(ip) {
    if (!net.isIPv4(ip)) throw new Error('Enter an IP address such as 192.168.1.20');
    const { mac } = await this.client.request(ip, 'getPilot');
    if (typeof mac !== 'string') throw new Error('That device is not a WiZ light');
    await this.#register({ ip, mac }, true);
    this.#save();
    this.#changed();
    return this.list();
  }

  /** Changes what the user can edit: name, room and kind. */
  update(id, { name, roomId, kind }) {
    const light = this.#get(id);
    if (name !== undefined) light.name = cleanName(name);
    if (roomId !== undefined) light.roomId = roomId;
    if (kind !== undefined) {
      if (!Object.hasOwn(KINDS, kind)) throw new Error('Unknown kind of light');
      light.kind = kind;
    }
    this.#save();
    this.#changed();
  }

  /** Makes the light blink, to show which one it is. */
  async identify(id) {
    await this.client.request(this.#get(id).ip, 'pulse', { delta: -60, duration: 900 });
  }

  /** Removes a light, and remembers its name and room in case the user adds it again. */
  forget(id) {
    const { name, roomId, kind } = this.#get(id);
    this.#lights.delete(id);
    this.store.data.removedLights = [...this.#removed(), { id, name, roomId, kind }];
    this.#save();
    this.#changed();
  }

  /**
   * Applies a change. Dragging a slider produces many changes, so while one is
   * on its way to the bulb only the combined latest change is kept.
   */
  async set(id, change) {
    const light = this.#get(id);
    const params = buildPilot(change, light.kelvin);
    light.state = applyPilot(light.state, params);
    light.revision += 1;
    logActivity(light, params);
    light.queued = mergeParams(light.queued, params);
    this.#changed();
    light.sending ??= this.#flush(light).finally(() => {
      light.sending = null;
    });
    return light.sending;
  }

  /** Asks these lights for their current state. One that does not answer is marked offline. */
  async read(ids) {
    await Promise.all(ids.map((id) => this.#read(this.#get(id))));
  }

  /** Reads the current state of every light, then looks for any that did not answer. */
  async refresh() {
    const lights = [...this.#lights.values()];
    // At first launch macOS may still be asking for network permission, so keep looking.
    if (lights.length === 0) await this.discover({ restoreRemoved: false });
    await Promise.all(lights.map((light) => this.#read(light)));
    if (lights.some((light) => !light.online)) await this.discover({ restoreRemoved: false });
  }

  async #discover() {
    const found = await this.client.discover();
    await Promise.all(found.map((device) => this.#register(device, this.#restoreRemoved)));
    this.#save();
    this.#changed();
    return this.list();
  }

  async #register({ ip, mac }, restoreRemoved) {
    let light = this.#lights.get(mac);
    if (!light) {
      const removed = this.#removed().find(({ id }) => id === mac);
      if (removed && !restoreRemoved) return;
      this.store.data.removedLights = this.#removed().filter(({ id }) => id !== mac);
      light = this.#add({ name: `Light ${mac.slice(-4).toUpperCase()}`, ...removed, id: mac, ip });
    }
    light.ip = ip;
    if (!light.model) await this.#identify(light);
    await this.#read(light);
  }

  async #identify(light) {
    try {
      const system = await this.client.request(light.ip, 'getSystemConfig');
      light.model = system.moduleName ?? null;
      light.firmware = system.fwVersion ?? null;
      light.features = parseFeatures(system.moduleName);
      // Newer firmware has getModelConfig. Older firmware reports the range in getUserConfig.
      const config = await this.client
        .request(light.ip, 'getModelConfig')
        .catch(() => this.client.request(light.ip, 'getUserConfig'));
      light.kelvin = parseKelvin(config);
    } catch {
      // Basic control still works without these details. The next scan tries again.
    }
  }

  async #read(light) {
    const { revision } = light;
    try {
      const result = await this.client.request(light.ip, 'getPilot');
      // Another device may have taken over this IP address.
      if (result.mac && result.mac !== light.id) throw new Error('Different device');
      light.online = true;
      light.problem = null;
      light.rssi = result.rssi ?? null;
      light.lastSeen = Date.now();
      // A change made while we were reading is newer than what we read.
      if (light.revision === revision && !light.sending) light.state = parsePilot(result);
    } catch (error) {
      light.online = false;
      light.problem = error.code ?? null;
    }
    this.#changed();
  }

  async #flush(light) {
    while (light.queued) {
      const params = light.queued;
      light.queued = null;
      try {
        await this.client.request(light.ip, 'setPilot', params);
        light.online = true;
      } catch (error) {
        light.queued = null;
        // An error code from the bulb means it is reachable but refused the command.
        light.online = typeof error.code === 'number';
        light.problem = light.online ? null : (error.code ?? null);
        light.sending = null;
        if (light.online) await this.#read(light);
        else this.#changed();
        throw error;
      }
    }
    this.#changed();
  }

  #add({ id, ip, name, roomId = null, kind = 'bulb', model = null, firmware = null, features, kelvin }) {
    const light = {
      id,
      ip,
      name,
      roomId,
      // Versions before 0.4 had one kind for all lamps.
      kind: kind === 'lamp' ? 'desk' : kind,
      model,
      firmware,
      features: features ?? parseFeatures(),
      kelvin: kelvin ?? parseKelvin(),
      online: false,
      problem: null,
      state: parsePilot({}),
      rssi: null,
      lastSeen: null,
      activity: [],
      queued: null,
      sending: null,
      revision: 0,
    };
    this.#lights.set(id, light);
    return light;
  }

  #removed() {
    return this.store.data.removedLights ?? [];
  }

  #get(id) {
    const light = this.#lights.get(id);
    if (!light) throw new Error('Unknown light');
    return light;
  }

  #save() {
    this.store.data.lights = [...this.#lights.values()].map(
      ({ id, ip, name, roomId, kind, model, firmware, features, kelvin }) => ({ id, ip, name, roomId, kind, model, firmware, features, kelvin }),
    );
    this.store.save();
  }

  #changed() {
    this.emit('changed', this.list());
  }
}

const MODE_KEYS = ['temp', 'r', 'g', 'b', 'c', 'w', 'sceneId'];

/** Combines a waiting change with a newer one. A new color mode replaces the old one. */
export function mergeParams(waiting, next) {
  if (!waiting || !next.state) return next;
  const merged = { ...waiting };
  if (MODE_KEYS.some((key) => key in next)) for (const key of MODE_KEYS) delete merged[key];
  return { ...merged, ...next };
}

/** Remembers recent changes. Repeats of the same kind, as when dragging a slider, update one entry. */
function logActivity(light, params) {
  const type = !params.state ? 'off' : (['sceneId', 'temp', 'r', 'dimming'].find((key) => key in params) ?? 'on');
  const entry = { time: Date.now(), type, value: type === 'r' ? null : (params[type] ?? null) };
  const [latest] = light.activity;
  if (latest?.type === type && entry.time - latest.time < 5000) light.activity = [entry, ...light.activity.slice(1)];
  else light.activity = [entry, ...light.activity].slice(0, ACTIVITY_LIMIT);
}
