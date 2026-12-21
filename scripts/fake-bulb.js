// A simulated WiZ bulb, for developing and testing without a real light.
// Run "npm run fake-bulb", then add 127.0.0.1 in the app.
import dgram from 'node:dgram';
import { pathToFileURL } from 'node:url';

export function createFakeBulb({ mac = 'd8a0110000aa', moduleName = 'ESP01_SHRGB1C_31', dropFirst = 0, rejectSet = false, delay = 0 } = {}) {
  const socket = dgram.createSocket('udp4');
  const received = [];
  let pilot = { mac, rssi: -58, state: true, sceneId: 0, temp: 2700, dimming: 70 };
  let toDrop = dropFirst;
  let silent = false;

  const handlers = {
    registration: () => ({ result: { mac, success: true } }),
    getPilot: () => ({ result: pilot }),
    getSystemConfig: () => ({ result: { mac, moduleName, fwVersion: '1.35.0' } }),
    getModelConfig: () => ({ result: { cctRange: [2200, 2700, 6500, 6500] } }),
    pulse: () => ({ result: { success: true } }),
    setPilot: (params) => {
      if (rejectSet) return { error: { code: -32602, message: 'Invalid params' } };
      const { mac: id, rssi, state, dimming } = pilot;
      const setsMode = ['temp', 'r', 'sceneId'].some((key) => key in params);
      pilot = setsMode ? { mac: id, rssi, state, dimming, sceneId: 0, ...params } : { ...pilot, ...params };
      if (bulb.afterSet) {
        const next = bulb.afterSet(pilot);
        silent = next === null;
        pilot = next ?? pilot;
      }
      return { result: { success: true } };
    },
  };

  socket.on('message', (data, remote) => {
    const { method, params } = JSON.parse(data.toString());
    received.push({ method, params });
    if (silent) return;
    if (toDrop > 0) {
      toDrop -= 1;
      return;
    }
    const reply = handlers[method]?.(params) ?? { error: { code: -32601, message: 'Method not found' } };
    setTimeout(() => {
      socket.send(JSON.stringify({ method, env: 'pro', ...reply }), remote.port, remote.address);
    }, delay);
  });

  const bulb = {
    received,
    /** Tests set this to change the state after a command, or return null to go silent. */
    afterSet: null,
    wake: () => {
      silent = false;
    },
    get pilot() {
      return pilot;
    },
    listen: (port = 0, host = '127.0.0.1') =>
      new Promise((resolve) => socket.bind(port, host, () => resolve(socket.address().port))),
    close: () => new Promise((resolve) => socket.close(resolve)),
  };
  return bulb;
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const port = await createFakeBulb().listen(38899);
  console.log(`Fake WiZ bulb listening on 127.0.0.1:${port}`);
}
