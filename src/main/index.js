import path from 'node:path';
import { app, BrowserWindow, clipboard, ipcMain, Menu, nativeImage, powerMonitor, systemPreferences, Tray } from 'electron';
import { INSTRUCTIONS, connectApp, disconnectApp, listApps, refreshApps } from './agents/apps.js';
import { installLauncher } from './agents/launcher.js';
import { serveAgents } from './agents/server.js';
import { DEFAULTS } from './defaults.js';
import { Home } from './home.js';
import { Lights } from './lights.js';
import { JsonStore } from './store.js';
import { WizClient } from './wiz/client.js';
import { openMainWindow, togglePopup } from './windows.js';

const REFRESH_MS = 5000;
// Given when an agent opens the app, which then stays in the menu bar.
const BACKGROUND = '--background';

let tray = null;
let refreshTimer = null;
const logged = new Set();

if (app.requestSingleInstanceLock()) {
  app.on('second-instance', (_event, argv) => {
    if (!argv.includes(BACKGROUND)) openMainWindow();
  });
  app.on('activate', openMainWindow);
  // Without this listener Electron would quit when the last window closes.
  app.on('window-all-closed', stopRefreshing);
  app.whenReady().then(start);
} else {
  app.quit();
}

function start() {
  // Stops macOS from delaying automations while no window is open. Applies from the next launch.
  if (process.platform === 'darwin') systemPreferences.setUserDefault('NSAppSleepDisabled', 'boolean', true);

  const store = new JsonStore(path.join(app.getPath('userData'), 'lumiwiz.json'), DEFAULTS);
  const lights = new Lights(new WizClient({ onError: logError }), store);
  const home = new Home(lights, store);

  home.on('changed', (snapshot) => {
    for (const window of BrowserWindow.getAllWindows()) window.webContents.send('changed', snapshot);
  });
  home.on('failed', logError);
  registerIpc(home, lights);
  home.scheduler.tick();
  powerMonitor.on('resume', () => home.scheduler.tick());

  // Poll only while a window is open, so the app does nothing in the background.
  app.on('browser-window-created', () => {
    lights.refresh().catch(logError);
    refreshTimer ??= setInterval(() => {
      const isVisible = BrowserWindow.getAllWindows().some((w) => w.isVisible() && !w.isMinimized());
      if (isVisible) lights.refresh().catch(logError);
    }, REFRESH_MS);
  });

  startAgents(home, lights);
  createTray();
  if (process.argv.includes(BACKGROUND)) app.dock?.hide();
  else openMainWindow();
}

/** Lets AI agents on this computer use the app, if the user allows it. */
function startAgents(home, lights) {
  serveAgents({ home, lights, version: app.getVersion() }, () => home.agentsAllowed, logError);
  if (!home.agentsAllowed) return;
  try {
    installLauncher();
    refreshApps();
  } catch (error) {
    logError(error);
  }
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

function registerIpc(home, lights) {
  const allowAgents = (allowed) => {
    if (allowed) installLauncher();
    home.allowAgents(allowed);
  };
  const handlers = {
    snapshot: () => home.snapshot(),
    discover: async () => (await lights.discover()).length,
    addByIp: async (ip) => {
      await lights.addByIp(ip);
    },
    setLights: (ids, change) => home.setLights(ids, change),
    updateLight: (id, changes) => home.updateLight(id, changes),
    forgetLight: (id) => lights.forget(id),
    identify: (id) => lights.identify(id),
    saveRoom: (room) => home.saveRoom(room),
    deleteRoom: (id) => home.deleteRoom(id),
    saveGroup: (group) => home.saveGroup(group),
    deleteGroup: (id) => home.deleteGroup(id),
    saveScene: (scene) => home.saveScene(scene),
    deleteScene: (id) => home.deleteScene(id),
    applyScene: (id, lightIds) => home.applyScene(id, lightIds),
    importScenes: (scenes) => home.importScenes(scenes),
    saveAutomation: (automation) => home.saveAutomation(automation),
    deleteAutomation: (id) => home.deleteAutomation(id),
    runAutomation: (id) => home.runAutomation(id),
    saveSettings: (settings) => home.saveSettings(settings),
    getOpenAtLogin: () => app.getLoginItemSettings().openAtLogin,
    setOpenAtLogin: (openAtLogin) => app.setLoginItemSettings({ openAtLogin: Boolean(openAtLogin) }),
    openMainWindow: () => openMainWindow(),
    allowAgents: (allowed) => allowAgents(allowed),
    hideAgentCard: () => home.hideAgentCard(),
    getAgentApps: () => listApps(),
    connectAgentApp: (id) => {
      allowAgents(true);
      connectApp(id);
    },
    disconnectAgentApp: (id) => disconnectApp(id),
    copyAgentInstructions: () => {
      allowAgents(true);
      clipboard.writeText(INSTRUCTIONS);
    },
  };
  // Electron wraps errors thrown by handlers in extra text, so failures are returned as data.
  for (const [name, handler] of Object.entries(handlers)) {
    ipcMain.handle(name, async (_event, ...args) => {
      try {
        return { value: await handler(...args) };
      } catch (error) {
        logError(error);
        return { error: { message: error.message, code: error.code ?? null } };
      }
    });
  }
}

/** Logs an error once, not on every poll that repeats it. */
function logError(error) {
  const line = `[lumiwiz] ${error.code ?? error.name}: ${error.message}`;
  if (!logged.has(line)) console.error(line);
  logged.add(line);
}
