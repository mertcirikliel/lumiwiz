const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('lumiwiz', {
  platform: process.platform,
  list: () => ipcRenderer.invoke('lights:list'),
  discover: () => ipcRenderer.invoke('lights:discover'),
  addByIp: (ip) => ipcRenderer.invoke('lights:add', ip),
  set: (id, change) => ipcRenderer.invoke('lights:set', id, change),
  rename: (id, name) => ipcRenderer.invoke('lights:rename', id, name),
  forget: (id) => ipcRenderer.invoke('lights:forget', id),
  openMainWindow: () => ipcRenderer.invoke('window:open-main'),
  onLights: (callback) => {
    const listener = (_event, lights) => callback(lights);
    ipcRenderer.on('lights:changed', listener);
    return () => ipcRenderer.off('lights:changed', listener);
  },
});
