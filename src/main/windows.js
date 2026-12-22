import path from 'node:path';
import { app, BrowserWindow, dialog, screen } from 'electron';

const isMac = process.platform === 'darwin';
const root = path.join(import.meta.dirname, '..', '..');
const POPUP = { width: 340, height: 410 };

let mainWindow = null;
let popup = null;

function createWindow(view, options) {
  const window = new BrowserWindow({
    show: false,
    backgroundColor: '#10141f',
    ...options,
    webPreferences: { preload: path.join(import.meta.dirname, 'preload.cjs'), sandbox: true },
  });
  // The app shows only its own pages.
  window.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  window.webContents.on('will-navigate', (event) => event.preventDefault());
  // The page objects to closing only while it has unsaved changes.
  window.webContents.on('will-prevent-unload', (event) => {
    const choice = dialog.showMessageBoxSync(window, {
      type: 'warning',
      message: 'Close without saving?',
      detail: 'Your unsaved changes will be lost.',
      buttons: ['Keep Editing', 'Close Without Saving'],
      defaultId: 0,
      cancelId: 0,
    });
    if (choice === 1) event.preventDefault();
  });
  window.once('ready-to-show', () => window.show());

  const devUrl = process.env.LUMIWIZ_DEV_URL;
  if (devUrl && !app.isPackaged) window.loadURL(`${devUrl}?view=${view}`);
  else window.loadFile(path.join(root, 'dist', 'index.html'), { query: { view } });
  return window;
}

export function openMainWindow() {
  if (mainWindow) {
    if (mainWindow.isMinimized()) mainWindow.restore();
    mainWindow.focus();
    return;
  }
  app.dock?.show();
  mainWindow = createWindow('main', {
    width: 1360,
    height: 1002,
    minWidth: 760,
    minHeight: 560,
    title: 'Lumiwiz',
    titleBarStyle: 'hidden',
    ...(isMac ? { trafficLightPosition: { x: 9, y: 18 } } : { titleBarOverlay: { color: '#00000000', symbolColor: '#e8eaf0', height: 34 } }),
  });
  // Closing destroys the window, which frees its memory. The app stays in the menu bar.
  mainWindow.on('closed', () => {
    mainWindow = null;
    app.dock?.hide();
  });
}

/** Opens the quick controls beside the menu bar or tray icon, or closes it if it is open. */
export function togglePopup(iconBounds) {
  if (popup) {
    if (!popup.isDestroyed()) popup.close();
    return;
  }
  popup = createWindow('quick', {
    ...POPUP,
    ...popupPosition(iconBounds),
    frame: false,
    resizable: false,
    fullscreenable: false,
    skipTaskbar: true,
    alwaysOnTop: true,
  });
  const window = popup;
  window.on('blur', () => {
    if (!window.isDestroyed()) window.close();
  });
  window.on('closed', () => {
    // The click that closes the popup by taking its focus also reaches the icon.
    // Waiting keeps that same click from opening it again.
    setTimeout(() => {
      popup = null;
    }, 150);
  });
}

function popupPosition(icon) {
  const { workArea } = screen.getDisplayNearestPoint({ x: icon.x, y: icon.y });
  const x = Math.round(icon.x + icon.width / 2 - POPUP.width / 2);
  const iconIsAtTop = icon.y < workArea.y + workArea.height / 2;
  const y = iconIsAtTop ? icon.y + icon.height + 6 : icon.y - POPUP.height - 6;
  return {
    x: Math.min(Math.max(x, workArea.x + 8), workArea.x + workArea.width - POPUP.width - 8),
    y: Math.min(Math.max(y, workArea.y + 4), workArea.y + workArea.height - POPUP.height - 4),
  };
}
