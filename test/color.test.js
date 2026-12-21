import assert from 'node:assert/strict';
import { test } from 'node:test';
import { hueToRgb, ledToScreen, rgbToHue, screenToLed } from '../src/shared/color.js';

test('pure colors stay pure and a slightly pale red does not turn pink', () => {
  assert.deepEqual(screenToLed([255, 0, 0]), [255, 0, 0]);
  assert.deepEqual(screenToLed([255, 60, 60]), [255, 12, 12]);
});

test('brightness is left to dimming, so a dark red gives full red', () => {
  assert.deepEqual(screenToLed([128, 0, 0]), [255, 0, 0]);
  assert.deepEqual(screenToLed([0, 0, 0]), [0, 0, 0]);
});

test('a color read back from the light gives the same levels again', () => {
  for (let channel = 0; channel <= 255; channel += 1) {
    const levels = screenToLed([255, channel, 0]);
    assert.deepEqual(screenToLed(ledToScreen(levels)), levels);
  }
});

test('converts between hue and screen color', () => {
  assert.deepEqual(hueToRgb(0, 1), [255, 0, 0]);
  assert.deepEqual(hueToRgb(240, 0.5), [128, 128, 255]);
  assert.deepEqual(rgbToHue([255, 0, 255]), { hue: 300, saturation: 1 });
  assert.deepEqual(rgbToHue([255, 255, 255]), { hue: 0, saturation: 0 });
});
