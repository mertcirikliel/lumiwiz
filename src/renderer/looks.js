// How lights look on screen: colors, names and summaries of several lights.

// Scenes built into WiZ bulbs. The ids are fixed by the firmware.
const wiz = (id, name, group, ...colors) => ({ id, name, group, colors });
export const WIZ_SCENES = [
  wiz(6, 'Cozy', 'Static', '#ffb45c', '#5a2c12'),
  wiz(11, 'Warm white', 'Static', '#ffd09a', '#5b3d22'),
  wiz(12, 'Daylight', 'Static', '#eaf2ff', '#3f5878'),
  wiz(13, 'Cool white', 'Static', '#d3e4ff', '#34507c'),
  wiz(14, 'Night light', 'Static', '#ff9340', '#2b140a'),
  wiz(15, 'Focus', 'Static', '#dcebff', '#21508c'),
  wiz(16, 'Relax', 'Static', '#ffc27a', '#54301c'),
  wiz(17, 'True colors', 'Static', '#fff1dc', '#6a4a62'),
  wiz(18, 'TV time', 'Static', '#8f8cff', '#201c52'),
  wiz(19, 'Plant growth', 'Static', '#e06bff', '#3a1652'),
  wiz(1, 'Ocean', 'Dynamic', '#3fa9ff', '#06305e'),
  wiz(2, 'Romance', 'Dynamic', '#ff5f8f', '#4d1033'),
  wiz(3, 'Sunset', 'Dynamic', '#ff8a4a', '#5b1f4c'),
  wiz(4, 'Party', 'Dynamic', '#c65bff', '#2a1166'),
  wiz(5, 'Fireplace', 'Dynamic', '#ff7a2a', '#4a1206'),
  wiz(7, 'Forest', 'Dynamic', '#6fd66b', '#0f3d24'),
  wiz(8, 'Pastel colors', 'Dynamic', '#f6b7e4', '#4c5a94'),
  wiz(20, 'Spring', 'Dynamic', '#b7ec7a', '#4a4f7a'),
  wiz(21, 'Summer', 'Dynamic', '#ffd84a', '#0f5a72'),
  wiz(22, 'Fall', 'Dynamic', '#ff9d3c', '#5a2410'),
  wiz(23, 'Deep dive', 'Dynamic', '#2a7bff', '#041a4a'),
  wiz(24, 'Jungle', 'Dynamic', '#3fcf7a', '#0a3a2c'),
  wiz(25, 'Mojito', 'Dynamic', '#a4f07a', '#0f4a3a'),
  wiz(26, 'Club', 'Dynamic', '#ff4ad0', '#1a1060'),
  wiz(27, 'Christmas', 'Dynamic', '#ff5a4a', '#0f4a26'),
  wiz(28, 'Halloween', 'Dynamic', '#ff8a1f', '#34104e'),
  wiz(29, 'Candlelight', 'Dynamic', '#ffae52', '#43200c'),
  wiz(30, 'Golden white', 'Dynamic', '#ffd27a', '#5c4016'),
  wiz(31, 'Pulse', 'Dynamic', '#ffc9a0', '#4c2a3a'),
  wiz(32, 'Steampunk', 'Dynamic', '#e8a05a', '#3c2416'),
];
const wizScene = (id) => WIZ_SCENES.find((scene) => scene.id === id);

export const SWATCHES = [
  { name: 'Orange', change: { rgb: [255, 122, 30] }, color: '#ffa04e' },
  { name: 'Warm white', change: { temp: 2700 }, color: '#ffd9a0' },
  { name: 'Daylight', change: { temp: 6500 }, color: '#f1f5ff' },
  { name: 'Blue', change: { rgb: [50, 120, 255] }, color: '#6ea2ff' },
  { name: 'Purple', change: { rgb: [150, 60, 255] }, color: '#a566ff' },
];

export const toCss = (rgb) => `rgb(${rgb.join(', ')})`;
export const hexToRgb = (hex) => [1, 3, 5].map((start) => parseInt(hex.slice(start, start + 2), 16));
export const rgbToHex = (rgb) => `#${rgb.map((channel) => channel.toString(16).padStart(2, '0')).join('')}`;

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
      if (look.rgb) return !features.color || String(state.rgb) === String(look.rgb);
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
