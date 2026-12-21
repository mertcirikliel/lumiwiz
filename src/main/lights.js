import { EventEmitter } from 'node:events';
import net from 'node:net';
import { applyPilot, buildPilot, parseFeatures, parseKelvin, parsePilot } from './wiz/protocol.js';

/**
 * Owns the list of known lights. Lights are identified by MAC address, because
 * the router can give a bulb a new IP address at any time.
 * Emits "changed" with the full list whenever something the UI shows changes.
 */
export class Lights extends EventEmitter {
  #lights = new Map();
  #scan = null;

  constructor(client, store) {
    super();
    this.client = client;
    this.store = store;
    for (const saved of store.data.lights) this.#add(saved);
  }

  list() {
    return [...this.#lights.values()].map(({ queued, sending, revision, ...light }) => light);
  }

  /** Scans the network. Calls made during a scan share its result. */
  discover() {
    this.#scan ??= this.#discover().finally(() => {
      this.#scan = null;
    });
    return this.#scan;
  }

  async addByIp(ip) {
    if (!net.isIPv4(ip)) throw new Error('Enter an IP address such as 192.168.1.20');
    const { mac } = await this.client.request(ip, 'getPilot');
    if (typeof mac !== 'string') throw new Error('That device is not a WiZ light');
    await this.#register({ ip, mac });
    this.#save();
    this.#changed();
    return this.list();
  }

  rename(id, name) {
    const trimmed = String(name).trim().slice(0, 40);
    if (!trimmed) throw new Error('A light needs a name');
    this.#get(id).name = trimmed;
    this.#save();
    this.#changed();
  }

  forget(id) {
    this.#lights.delete(id);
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
    light.queued = mergeParams(light.queued, params);
    this.#changed();
    light.sending ??= this.#flush(light).finally(() => {
      light.sending = null;
    });
    return light.sending;
  }

  /** Reads the current state of every light, then looks for any that did not answer. */
  async refresh() {
    const lights = [...this.#lights.values()];
    await Promise.all(lights.map((light) => this.#read(light)));
    if (lights.some((light) => !light.online)) await this.discover();
  }

  async #discover() {
    const found = await this.client.discover();
    await Promise.all(found.map((device) => this.#register(device)));
    this.#save();
    this.#changed();
    return this.list();
  }

  async #register({ ip, mac }) {
    let light = this.#lights.get(mac);
    if (!light) {
      light = this.#add({ id: mac, ip, name: `Light ${mac.slice(-4).toUpperCase()}` });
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
      // A change made while we were reading is newer than what we read.
      if (light.revision === revision && !light.sending) light.state = parsePilot(result);
    } catch {
      light.online = false;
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
        light.sending = null;
        if (light.online) await this.#read(light);
        else this.#changed();
        throw error;
      }
    }
    this.#changed();
  }

  #add({ id, ip, name, model = null, firmware = null, features, kelvin }) {
    const light = {
      id,
      ip,
      name,
      model,
      firmware,
      features: features ?? parseFeatures(),
      kelvin: kelvin ?? parseKelvin(),
      online: false,
      state: parsePilot({}),
      queued: null,
      sending: null,
      revision: 0,
    };
    this.#lights.set(id, light);
    return light;
  }

  #get(id) {
    const light = this.#lights.get(id);
    if (!light) throw new Error('Unknown light');
    return light;
  }

  #save() {
    this.store.data.lights = [...this.#lights.values()].map(
      ({ id, ip, name, model, firmware, features, kelvin }) => ({ id, ip, name, model, firmware, features, kelvin }),
    );
    this.store.save();
  }

  #changed() {
    this.emit('changed', this.list());
  }
}

const MODE_KEYS = ['temp', 'r', 'g', 'b', 'sceneId'];

/** Combines a waiting change with a newer one. A new color mode replaces the old one. */
export function mergeParams(waiting, next) {
  if (!waiting || !next.state) return next;
  const merged = { ...waiting };
  if (MODE_KEYS.some((key) => key in next)) for (const key of MODE_KEYS) delete merged[key];
  return { ...merged, ...next };
}
