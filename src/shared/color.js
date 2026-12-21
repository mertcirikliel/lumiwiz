// Conversion between screen colors and the levels of a bulb's red, green and blue LEDs.
//
// Screen colors (sRGB) are gamma encoded: a value of 60 is about 4% light, not 60/255 = 24%.
// LED levels are proportional to light. Without converting, every color gets too much of its
// weaker channels, which makes red look pink.

const clampChannel = (value) => {
  const number = Number(value);
  if (!Number.isFinite(number)) throw new TypeError(`Expected a number, got ${value}`);
  return Math.min(255, Math.max(0, Math.round(number)));
};

const toLinear = (value) => (value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4);
const toGamma = (value) => (value <= 0.0031308 ? value * 12.92 : 1.055 * value ** (1 / 2.4) - 0.055);

/** Checks a screen color and returns whole numbers from 0 to 255. */
export function cleanRgb(rgb) {
  if (!Array.isArray(rgb) || rgb.length !== 3) throw new TypeError('Expected rgb as [r, g, b]');
  return rgb.map(clampChannel);
}

/** LED levels for a screen color. The strongest is always 255, because "dimming" sets the brightness. */
export function screenToLed(rgb) {
  const clean = cleanRgb(rgb);
  const max = Math.max(...clean) || 1;
  return clean.map((channel) => Math.round(255 * toLinear(channel / max)));
}

/** The screen color that looks like the given LED levels. */
export const ledToScreen = (levels) => levels.map((level) => Math.round(255 * toGamma(level / 255)));

/** Screen color for a hue (0 to 360) and a saturation (0 to 1) at full brightness. */
export function hueToRgb(hue, saturation) {
  return [5, 3, 1].map((offset) => {
    const k = (offset + hue / 60) % 6;
    return Math.round(255 * (1 - saturation * Math.max(0, Math.min(k, 4 - k, 1))));
  });
}

/** The hue and saturation of a screen color. */
export function rgbToHue([r, g, b]) {
  const max = Math.max(r, g, b);
  const range = max - Math.min(r, g, b);
  if (range === 0) return { hue: 0, saturation: 0 };
  const sector = max === r ? (g - b) / range : max === g ? 2 + (b - r) / range : 4 + (r - g) / range;
  return { hue: (sector * 60 + 360) % 360, saturation: range / max };
}
