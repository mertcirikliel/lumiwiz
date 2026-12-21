import path from 'node:path';
import { app, BrowserWindow, ipcMain, Menu, nativeImage, Tray } from 'electron';
import { Lights } from './lights.js';
import { JsonStore } from './store.js';
import { WizClient } from './wiz/client.js';
import { openMainWindow, togglePopup } from './windows.js';

const REFRESH_MS = 5000;

let tray = null;
let refreshTimer = null;

if (app.requestSingleInstanceLock()) {
  app.on('second-instance', openMainWindow);
  app.on('activate', openMainWindow);
  // Without this listener Electron would quit when the last window closes.
  app.on('window-all-closed', stopRefreshing);
  app.whenReady().then(start);
} else {
  app.quit();
}

function start() {
  const store = new JsonStore(path.join(app.getPath('userData'), 'lumiwiz.json'), { lights: [] });
  const lights = new Lights(new WizClient(), store);

  lights.on('changed', (list) => {
    for (const window of BrowserWindow.getAllWindows()) window.webContents.send('lights:changed', list);
  });
  registerIpc(lights);

  // Poll only while a window is open, so the app does nothing in the background.
  app.on('browser-window-created', () => {
    lights.refresh().catch(logError);
    refreshTimer ??= setInterval(() => {
      const isVisible = BrowserWindow.getAllWindows().some((w) => w.isVisible() && !w.isMinimized());
      if (isVisible) lights.refresh().catch(logError);
    }, REFRESH_MS);
  });

  createTray();
  openMainWindow();
  if (lights.list().length === 0) lights.discover().catch(logError);
}

function stopRefreshing() {
  clearInterval(refreshTimer);
  refreshTimer = null;
}

function createTray() {
  // On macOS, the "Template" suffix lets the system color the icon for light and dark menu bars.
  const file = process.platform === 'darwin' ? 'trayTemplate.png' : 'tray.png';
  tray = new Tray(nativeImage.createFromPath(path.join(import.meta.dirname, '..', '..', 'assets', file)));
  tray.setToolTip('Lumiwiz');
  tray.on('click', () => togglePopup(tray.getBounds()));
  const menu = Menu.buildFromTemplate([
    { label: 'Open Lumiwiz', click: openMainWindow },
    { type: 'separator' },
    { label: 'Quit Lumiwiz', click: () => app.quit() },
  ]);
  tray.on('right-click', () => tray.popUpContextMenu(menu));
}

function registerIpc(lights) {
  // Electron wraps errors thrown by handlers in extra text, so failures are returned as data.
  const handle = (channel, handler) =>
    ipcMain.handle(channel, async (_event, ...args) => {
      try {
        return { value: await handler(...args) };
      } catch (error) {
        logError(error);
        return { error: { message: error.message, code: error.code ?? null } };
      }
    });

  handle('lights:list', () => lights.list());
  handle('lights:discover', () => lights.discover());
  handle('lights:add', (ip) => lights.addByIp(ip));
  handle('lights:set', (id, change) => lights.set(id, change));
  handle('lights:rename', (id, name) => lights.rename(id, name));
  handle('lights:forget', (id) => lights.forget(id));
  handle('window:open-main', () => openMainWindow());
}

function logError(error) {
  console.error(`[lumiwiz] ${error.code ?? error.name}: ${error.message}`);
}
