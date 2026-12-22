const { contextBridge, ipcRenderer } = require('electron');

// The only main process functions the UI can call. index.js has a handler for each.
const METHODS = [
  'snapshot', 'discover', 'addByIp', 'setLights', 'updateLight', 'forgetLight', 'identify',
  'saveRoom', 'deleteRoom', 'saveGroup', 'deleteGroup',
  'saveScene', 'deleteScene', 'applyScene', 'importScenes',
  'saveAutomation', 'deleteAutomation', 'runAutomation',
  'saveSettings', 'getOpenAtLogin', 'setOpenAtLogin', 'openMainWindow',
  'allowAgents', 'hideAgentCard', 'getAgentApps', 'connectAgentApp', 'disconnectAgentApp', 'copyAgentInstructions',
];

contextBridge.exposeInMainWorld('lumiwiz', {
  platform: process.platform,
  ...Object.fromEntries(METHODS.map((name) => [name, (...args) => ipcRenderer.invoke(name, ...args)])),
  onChange: (callback) => {
    const listener = (_event, snapshot) => callback(snapshot);
    ipcRenderer.on('changed', listener);
    return () => ipcRenderer.off('changed', listener);
  },
});
