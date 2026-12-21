// How lights look on screen: colors, names and summaries of several lights.

import { screenToLed } from '../shared/color.js';
import { WIZ_SCENES } from '../shared/wizScenes.js';

const wizScene = (id) => WIZ_SCENES.find((scene) => scene.id === id);

export const SWATCHES = [
  { name: 'Orange', change: { rgb: [255, 122, 30] }, color: '#ffa04e' },
  { name: 'Warm white', change: { temp: 2700 }, color: '#ffd9a0' },
  { name: 'Daylight', change: { temp: 6500 }, color: '#f1f5ff' },
  { name: 'Blue', change: { rgb: [50, 120, 255] }, color: '#6ea2ff' },
  { name: 'Purple', change: { rgb: [150, 60, 255] }, color: '#a566ff' },
];

export const toCss = (rgb) => `rgb(${rgb.join(', ')})`;

/** Whether two screen colors give the same light. */
export const isSameColor = (a, b) => Boolean(a && b) && String(screenToLed(a)) === String(screenToLed(b));

function whiteName(kelvin) {
  if (kelvin < 3300) return 'Warm White';
  if (kelvin < 5000) return 'Neutral White';
  return 'Daylight';
}

/** Name of a light's or scene's color, e.g. "Warm White" or "Ocean". */
export function lookName({ sceneId, rgb, temp }) {
  if (sceneId) return wizScene(sceneId)?.name ?? 'Scene';
  if (rgb) return 'Color';
  return whiteName(temp ?? 2700);
}

export function lookColor({ sceneId, rgb, temp }) {
  if (sceneId) return wizScene(sceneId)?.colors[0] ?? '#ffcf87';
  if (rgb) return toCss(rgb);
  return { 'Warm White': '#ffcf87', 'Neutral White': '#ffeccb', Daylight: '#8fc0ff' }[whiteName(temp ?? 2700)];
}

/** Treats several lights as one, so a room can use the same controls as a light. */
export function summarize(lights) {
  const online = lights.filter((light) => light.online);
  const on = online.filter((light) => light.state.on);
  const shown = on[0] ?? online[0] ?? lights[0];
  const levels = (on.length > 0 ? on : online).map(({ state }) => state.dimming).filter(Boolean);
  const mixed = new Set(on.map(({ state }) => lookName(state))).size > 1;
  return {
    ids: online.map(({ id }) => id),
    count: lights.length,
    onCount: on.length,
    online: online.length > 0,
    on: on.length > 0,
    dimming: levels.length > 0 ? Math.round(levels.reduce((sum, level) => sum + level, 0) / levels.length) : 100,
    look: shown?.state ?? {},
    label: mixed ? 'Mixed' : lookName(shown?.state ?? {}),
    color: lookColor(shown?.state ?? {}),
    kelvin: [Math.min(...lights.map(({ kelvin }) => kelvin[0]), 6500), Math.max(...lights.map(({ kelvin }) => kelvin[1]), 2700)],
    features: {
      dimming: lights.some(({ features }) => features.dimming),
      temp: lights.some(({ features }) => features.temp),
      color: lights.some(({ features }) => features.color),
    },
  };
}

export const sceneLights = (scene, lights) => (scene.roomIds ? lights.filter(({ roomId }) => scene.roomIds.includes(roomId)) : lights);

/** Whether every reachable light currently shows the scene. */
export function isSceneActive({ look }, lights) {
  const online = lights.filter((light) => light.online);
  return (
    online.length > 0 &&
    online.every(({ state, features }) => {
      if (!state.on) return false;
      if (features.dimming && look.dimming !== undefined && state.dimming !== look.dimming) return false;
      if (look.sceneId) return state.sceneId === look.sceneId;
      if (look.rgb) return !features.color || isSameColor(state.rgb, look.rgb);
      return !features.temp || state.temp === look.temp;
    })
  );
}

/** Signal strength in words, from the bulb's reading in dBm. */
export function signal(rssi) {
  if (rssi === null || rssi === undefined) return { name: 'Unknown', bars: 0 };
  if (rssi >= -60) return { name: 'Excellent', bars: 4 };
  if (rssi >= -70) return { name: 'Good', bars: 3 };
  if (rssi >= -80) return { name: 'Fair', bars: 2 };
  return { name: 'Weak', bars: 1 };
}

const plural = (count, word) => `${count} ${word}${count === 1 ? '' : 's'}`;
export { plural };
