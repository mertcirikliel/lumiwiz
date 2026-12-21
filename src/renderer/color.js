import { SCENES } from './scenes.js';

export const toCss = (rgb) => `rgb(${rgb.join(', ')})`;

export const hexToRgb = (hex) => [1, 3, 5].map((start) => parseInt(hex.slice(start, start + 2), 16));

export const rgbToHex = (rgb) => `#${rgb.map((channel) => channel.toString(16).padStart(2, '0')).join('')}`;

/** Approximate screen color of white light between about 1000 K and 10000 K (Tanner Helland's fit). */
export function kelvinToRgb(kelvin) {
  const t = kelvin / 100;
  const red = t <= 66 ? 255 : 329.7 * (t - 60) ** -0.1332;
  const green = t <= 66 ? 99.47 * Math.log(t) - 161.12 : 288.12 * (t - 60) ** -0.0755;
  const blue = t >= 66 ? 255 : t <= 19 ? 0 : 138.52 * Math.log(t - 10) - 305.04;
  return [red, green, blue].map((channel) => Math.round(Math.min(255, Math.max(0, channel))));
}

/** The color shown for a light, whichever mode it is in. */
export function lightColor(state) {
  if (state.rgb) return toCss(state.rgb);
  if (state.sceneId) return SCENES.find(({ id }) => id === state.sceneId)?.colors[0] ?? '#ffcf87';
  return toCss(kelvinToRgb(state.temp ?? 2700));
}

export function describeWhite(kelvin) {
  if (kelvin < 3300) return 'Warm white';
  if (kelvin < 5000) return 'Neutral white';
  return 'Daylight';
}

export function describeLight({ online, state }) {
  if (!online) return 'Offline';
  if (!state.on) return 'Off';
  if (state.sceneId) return SCENES.find(({ id }) => id === state.sceneId)?.name ?? 'Scene';
  if (state.rgb) return 'Custom color';
  return describeWhite(state.temp ?? 2700);
}
