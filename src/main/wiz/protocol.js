// Pure helpers for the WiZ local protocol: JSON messages over UDP port 38899.
import { ledToScreen, screenToLed } from '../../shared/color.js';

export const WIZ_PORT = 38899;
export const MIN_DIMMING = 10;
const DEFAULT_KELVIN = [2200, 6500];

const clampInt = (value, min, max) => {
  const number = Number(value);
  if (!Number.isFinite(number)) throw new TypeError(`Expected a number, got ${value}`);
  return Math.min(max, Math.max(min, Math.round(number)));
};

/**
 * Turns a change requested by the UI into setPilot params.
 * Color, temperature and scene are exclusive on the bulb, so only one may be set.
 */
export function buildPilot(change, kelvin = DEFAULT_KELVIN) {
  if (change === null || typeof change !== 'object') throw new TypeError('Expected a change object');
  const modes = ['rgb', 'temp', 'sceneId'].filter((key) => change[key] !== undefined);
  if (modes.length > 1) throw new TypeError(`Cannot combine ${modes.join(' and ')}`);

  if (change.on === false) return { state: false };

  const params = { state: true };
  if (change.dimming !== undefined) params.dimming = clampInt(change.dimming, MIN_DIMMING, 100);
  if (change.temp !== undefined) params.temp = clampInt(change.temp, kelvin[0], kelvin[1]);
  if (change.sceneId !== undefined) params.sceneId = clampInt(change.sceneId, 1, 1000);
  if (change.speed !== undefined) params.speed = clampInt(change.speed, 10, 200);
  if (change.rgb !== undefined) {
    [params.r, params.g, params.b] = screenToLed(change.rgb);
    // Switch off the cold and warm white LEDs, which would wash the color out.
    Object.assign(params, { c: 0, w: 0 });
  }
  return params;
}

/** Converts a getPilot result into the state the UI uses. */
export function parsePilot(result) {
  const hasColor = [result.r, result.g, result.b].every(Number.isFinite);
  return {
    on: Boolean(result.state),
    dimming: result.dimming ?? null,
    temp: result.temp ?? null,
    rgb: hasColor ? ledToScreen([result.r, result.g, result.b]) : null,
    sceneId: result.sceneId || null,
    speed: result.speed ?? null,
  };
}

/** Predicts the state after setPilot, so the UI can update before the bulb replies. */
export function applyPilot(state, params) {
  if (!params.state) return { ...state, on: false };
  const next = { ...state, on: true };
  if (params.dimming !== undefined) next.dimming = params.dimming;
  if (params.speed !== undefined) next.speed = params.speed;
  if (params.temp !== undefined) Object.assign(next, { temp: params.temp, rgb: null, sceneId: null });
  if (params.r !== undefined) Object.assign(next, { rgb: ledToScreen([params.r, params.g, params.b]), temp: null, sceneId: null });
  if (params.sceneId !== undefined) Object.assign(next, { sceneId: params.sceneId, temp: null, rgb: null });
  return next;
}

/** Reads what a device supports from its module name, e.g. ESP01_SHRGB1C_31. */
export function parseFeatures(moduleName = '') {
  if (moduleName.includes('SOCKET')) return { dimming: false, temp: false, color: false };
  if (moduleName.includes('RGB')) return { dimming: true, temp: true, color: true };
  if (moduleName.includes('TW')) return { dimming: true, temp: true, color: false };
  if (moduleName.includes('DW')) return { dimming: true, temp: false, color: false };
  // Unknown model: show everything instead of hiding a control that may work.
  return { dimming: true, temp: true, color: true };
}

export function parseKelvin(config = {}) {
  const range = [config.extRange, config.cctRange].find((r) => Array.isArray(r) && r.length > 0);
  if (!range) return DEFAULT_KELVIN;
  const values = range.map(Number).filter((v) => v > 0);
  const min = Math.min(...values);
  const max = Math.max(...values);
  return min < max ? [min, max] : DEFAULT_KELVIN;
}

/** Broadcast address of every connected IPv4 network, wired or wireless. */
export function broadcastAddresses(interfaces) {
  const addresses = new Set(['255.255.255.255']);
  for (const entry of Object.values(interfaces).flat()) {
    if (!entry || entry.internal || entry.family !== 'IPv4') continue;
    const mask = entry.netmask.split('.').map(Number);
    const ip = entry.address.split('.').map(Number);
    addresses.add(ip.map((octet, i) => (octet & mask[i]) | (~mask[i] & 255)).join('.'));
  }
  return [...addresses];
}

/** Fits a change to what a light supports, so one scene can be used on mixed lights. */
export function adaptChange(change, features) {
  if (change.on === false) return change;
  const { rgb, temp, sceneId, dimming } = change;
  const adapted = { on: true };
  if (dimming !== undefined && features.dimming) adapted.dimming = dimming;
  if (rgb !== undefined && features.color) adapted.rgb = rgb;
  if (temp !== undefined && features.temp) adapted.temp = temp;
  if (sceneId !== undefined && features.dimming) adapted.sceneId = sceneId;
  return adapted;
}
