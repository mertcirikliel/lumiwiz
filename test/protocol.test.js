import assert from 'node:assert/strict';
import { test } from 'node:test';
import { applyPilot, broadcastAddresses, buildPilot, parseFeatures, parseKelvin, parsePilot } from '../src/main/wiz/protocol.js';

test('builds and clamps setPilot params', () => {
  assert.deepEqual(buildPilot({ on: false }), { state: false });
  assert.deepEqual(buildPilot({ dimming: 3 }), { state: true, dimming: 10 });
  assert.deepEqual(buildPilot({ temp: 9000 }, [2700, 6500]), { state: true, temp: 6500 });
  assert.deepEqual(buildPilot({ rgb: [300, -1, 12.4] }), { state: true, r: 255, g: 0, b: 1, c: 0, w: 0 });
});

test('rejects invalid changes', () => {
  assert.throws(() => buildPilot({ temp: 3000, sceneId: 6 }), /Cannot combine/);
  assert.throws(() => buildPilot({ dimming: 'bright' }), TypeError);
  assert.throws(() => buildPilot({ rgb: [1, 2] }), TypeError);
  assert.throws(() => buildPilot(null), TypeError);
});

test('changing mode clears the previous mode', () => {
  const scene = parsePilot({ state: true, sceneId: 6, dimming: 40 });
  const color = applyPilot(scene, buildPilot({ rgb: [255, 61, 0] }));
  assert.deepEqual(color, { on: true, dimming: 40, temp: null, rgb: [255, 61, 0], sceneId: null, speed: null });
});

test('reads features and white range', () => {
  assert.equal(parseFeatures('ESP01_SHRGB1C_31').color, true);
  assert.deepEqual(parseFeatures('ESP56_SHTW3_01'), { dimming: true, temp: true, color: false });
  assert.deepEqual(parseKelvin({ cctRange: [2200, 2700, 6500, 6500] }), [2200, 6500]);
  assert.deepEqual(parseKelvin({}), [2200, 6500]);
});

test('finds the broadcast address of each network', () => {
  const addresses = broadcastAddresses({
    lo0: [{ internal: true, family: 'IPv4', address: '127.0.0.1', netmask: '255.0.0.0' }],
    en0: [{ internal: false, family: 'IPv4', address: '192.168.1.42', netmask: '255.255.255.0' }],
    en7: [{ internal: false, family: 'IPv4', address: '10.0.5.9', netmask: '255.255.252.0' }],
  });
  assert.deepEqual(addresses, ['255.255.255.255', '192.168.1.255', '10.0.7.255']);
});
