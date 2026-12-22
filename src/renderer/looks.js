// How lights look on screen: colors, names and summaries of several lights.

import { rgbToHue, screenToLed } from '../shared/color.js';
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
  if (kelvin < 3300) return 'Warm white';
  if (kelvin < 5000) return 'Neutral white';
  return 'Daylight';
}

/** Colors that have a name, by hue. */
export const HUES = [
  ['Red', 0],
  ['Orange', 24],
  ['Yellow', 48],
  ['Green', 120],
  ['Cyan', 180],
  ['Blue', 230],
  ['Purple', 275],
  ['Pink', 325],
];

function colorName(rgb) {
  const { hue, saturation } = rgbToHue(rgb);
  if (saturation < 0.15) return 'White';
  const distance = ([, other]) => Math.min(Math.abs(hue - other), 360 - Math.abs(hue - other));
  return HUES.reduce((best, next) => (distance(next) < distance(best) ? next : best))[0];
}

/** Name of a light's or scene's color, e.g. "Warm white" or "Ocean". */
export function lookName({ sceneId, rgb, temp }) {
  if (sceneId) return wizScene(sceneId)?.name ?? 'Scene';
  if (rgb) return colorName(rgb);
  return whiteName(temp ?? 2700);
}

/** A look in words, e.g. "Warm white, 70%". */
export const describeLook = (look) => [look.sceneId || look.rgb || look.temp ? lookName(look) : 'On', look.dimming && `${look.dimming}%`].filter(Boolean).join(', ');

export function lookColor({ sceneId, rgb, temp }) {
  if (sceneId) return wizScene(sceneId)?.colors[0] ?? '#ffcf87';
  if (rgb) return toCss(rgb);
  return { 'Warm white': '#ffcf87', 'Neutral white': '#ffeccb', Daylight: '#dce9ff' }[whiteName(temp ?? 2700)];
}

/** Treats several lights as one, so a room can use the same controls as a light. */
export function summarize(lights) {
  const online = lights.filter((light) => light.online);
  const on = online.filter((light) => light.state.on);
  const shown = on[0] ?? online[0] ?? lights[0];
  const levels = (on.length > 0 ? on : online).map(({ state }) => state.dimming).filter(Boolean);
  return {
    ids: online.map(({ id }) => id),
    onIds: on.map(({ id }) => id),
    count: lights.length,
    onCount: on.length,
    online: online.length > 0,
    on: on.length > 0,
    dimming: levels.length > 0 ? Math.round(levels.reduce((sum, level) => sum + level, 0) / levels.length) : 100,
    look: shown?.state ?? {},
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
  if (rssi === null || rssi === undefined) return 'Unknown';
  if (rssi >= -60) return 'Excellent';
  if (rssi >= -70) return 'Good';
  return rssi >= -80 ? 'Fair' : 'Weak';
}

export const plural = (count, word) => `${count} ${word}${count === 1 ? '' : 's'}`;
