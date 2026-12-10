import path from 'path';
import fs from 'fs';
import { app, BrowserWindow, globalShortcut, ipcMain, nativeImage, screen, session, shell } from 'electron';
import { DiskCache } from './cache';
import { D4GameDatabase, GameLanguage } from './d4Resolver';
import { MaxrollScraper, TIER_CATEGORIES, TierCategoryKey } from './scraper';
import { D4Translator } from './translator';
import { AppUpdaterManager } from './updater';
import { CropRectNormalized, OcrCaptureResult, WindowsOcrService } from './ocrEngine';
import { isMouseAccelerator, NativeHotkeyWatcher } from './hotkeyWatcher';

interface AppPreferences {
  language: GameLanguage;
  favorites: string[];
  autoCheckOnTabChange: boolean;
  scannerHotkey: string;
  scannerHotkeyEnabled: boolean;
}

interface WindowBoundsState {
  x: number;
  y: number;
  width: number;
  height: number;
  isMaximized: boolean;
  isFullScreen?: boolean;
}

const UPDATE_CHECK_INTERVAL_MS = 30 * 60 * 1000; // Check GitHub Releases every 30 minutes

const DEFAULT_PREFS: AppPreferences = {
  language: 'eses',
  favorites: [],
  autoCheckOnTabChange: true,
  scannerHotkey: 'F8',
  scannerHotkeyEnabled: true,
};

const VALID_CATEGORIES = new Set<TierCategoryKey>(['endgame', 'leveling', 'push', 'speedfarming', 'bossing']);
const VALID_LANGS = new Set<GameLanguage>(['eses', 'enus']);
const ALLOWED_EXTERNAL_HOSTS = new Set([
  'maxroll.gg',
  'www.maxroll.gg',
  'diablonext.com',
  'www.diablonext.com',
  'github.com',
]);

function assertCategory(raw: unknown): TierCategoryKey {
  if (typeof raw === 'string' && VALID_CATEGORIES.has(raw as TierCategoryKey)) {
    return raw as TierCategoryKey;
  }
  throw new Error('Categoría de Tier List inválida');
}

function assertLang(raw: unknown): GameLanguage {
  if (typeof raw === 'string' && VALID_LANGS.has(raw as GameLanguage)) {
    return raw as GameLanguage;
  }
  return 'eses';
}

function assertMaxrollD4Url(raw: unknown): string {
  if (typeof raw !== 'string' || raw.length > 512) {
    throw new Error('URL de guía inválida');
  }
  let u: URL;
  try {
    u = new URL(raw);
  } catch {
    throw new Error('URL malformada');
  }
  if (u.protocol !== 'https:' || u.username || u.password) {
    throw new Error('Protocolo o credenciales no permitidas');
  }
  if (u.hostname !== 'maxroll.gg' || !u.pathname.startsWith('/d4/')) {
    throw new Error('Solo se permiten URLs oficiales de maxroll.gg/d4/');
  }
  return u.toString();
}

function validateExternalUrl(raw: unknown): string | null {
  if (typeof raw !== 'string' || raw.length > 1024) return null;
  let u: URL;
  try {
    u = new URL(raw);
  } catch {
    return null;
  }
  if (u.protocol !== 'https:' || u.username || u.password) return null;
  if (!ALLOWED_EXTERNAL_HOSTS.has(u.hostname.toLowerCase())) return null;
  return u.toString();
}

function sanitizePreferencesPatch(raw: unknown): Partial<AppPreferences> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const obj = raw as Record<string, unknown>;
  const patch: Partial<AppPreferences> = {};

  if (typeof obj.language === 'string' && VALID_LANGS.has(obj.language as GameLanguage)) {
    patch.language = obj.language as GameLanguage;
  }
  if (typeof obj.autoCheckOnTabChange === 'boolean') {
    patch.autoCheckOnTabChange = obj.autoCheckOnTabChange;
  }
  if (Array.isArray(obj.favorites)) {
    patch.favorites = obj.favorites
      .filter((x): x is string => typeof x === 'string' && x.length > 0 && x.length <= 160)
      .slice(0, 200);
  }
  if (typeof obj.scannerHotkey === 'string') {
    const cleaned = obj.scannerHotkey.trim();
    if (cleaned.length > 0 && cleaned.length <= 48 && /^[\x21-\x7E]+$/.test(cleaned)) {
      patch.scannerHotkey = cleaned;
    }
  }
  if (typeof obj.scannerHotkeyEnabled === 'boolean') {
    patch.scannerHotkeyEnabled = obj.scannerHotkeyEnabled;
  }
  return patch;
}

let mainWindow: BrowserWindow | null = null;
let cache: DiskCache;
let db: D4GameDatabase;
let scraper: MaxrollScraper;
let updater: AppUpdaterManager;
let ocrService: WindowsOcrService;
let hotkeyWatcher: NativeHotkeyWatcher;
let activeScannerHotkey: string | null = null;
let scannerHotkeyError: string | null = null;
let scannerBusy = false;
let windowSaveTimer: NodeJS.Timeout | null = null;
let updateCheckTimer: NodeJS.Timeout | null = null;

function readCurrentPrefs(): AppPreferences {
  const saved = cache.readJson<AppPreferences>('prefs', 'user');
  return { ...DEFAULT_PREFS, ...(saved ? sanitizePreferencesPatch(saved) : {}) };
}

async function triggerScreenCaptureAndSend(
  lang?: GameLanguage,
  source: 'hotkey' | 'button' = 'hotkey'
): Promise<OcrCaptureResult> {
  if (scannerBusy) {
    return {
      ok: false,
      lines: [],
      rawText: '',
      croppedPreviewDataUrl: '',
      ocrMs: 0,
      ocrLang: '',
      error: 'Ya hay una captura en curso...',
    };
  }
  scannerBusy = true;
  const effectiveLang = lang || readCurrentPrefs().language;
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('d4:scanner-capture', { status: 'capturing' });
  }
  try {
    let avoidDisplayId: number | undefined;
    if (source === 'button' && mainWindow && !mainWindow.isDestroyed()) {
      try {
        avoidDisplayId = screen.getDisplayMatching(mainWindow.getBounds()).id;
      } catch {
        // Ignore
      }
    }
    const res = await ocrService.captureScreenAndAnalyze(effectiveLang, { avoidDisplayId });
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('d4:scanner-capture', { status: 'done', result: res });
    }
    return res;
  } finally {
    scannerBusy = false;
  }
}

function applyScannerHotkey(prefs: AppPreferences): {
  activeHotkey: string | null;
  hotkeyEnabled: boolean;
  hotkeyError: string | null;
} {
  if (activeScannerHotkey) {
    try {
      globalShortcut.unregister(activeScannerHotkey);
    } catch {
      // Ignore
    }
    activeScannerHotkey = null;
  }
  if (hotkeyWatcher) {
    hotkeyWatcher.stop();
  }
  scannerHotkeyError = null;

  if (!prefs.scannerHotkeyEnabled || !prefs.scannerHotkey) {
    return { activeHotkey: null, hotkeyEnabled: false, hotkeyError: null };
  }

  const acc = prefs.scannerHotkey.trim();
  const trigger = () => {
    void triggerScreenCaptureAndSend(undefined, 'hotkey');
  };

  // Mouse buttons (MouseMiddle, Mouse4, Mouse5, Mod+MouseLeft/Right) use lightweight read-only GetAsyncKeyState watcher
  if (isMouseAccelerator(acc)) {
    const res = hotkeyWatcher.start(acc, trigger);
    if (res.ok) {
      activeScannerHotkey = acc;
    } else {
      scannerHotkeyError = res.error || `No se pudo activar el botón "${acc}".`;
    }
    return {
      activeHotkey: activeScannerHotkey,
      hotkeyEnabled: prefs.scannerHotkeyEnabled,
      hotkeyError: scannerHotkeyError,
    };
  }

  // Standard keyboard keys & combos: try Electron globalShortcut first, fallback to read-only Win32 watcher for keys globalShortcut rejects (CapsLock, Pause, PrintScreen, Numpad, etc.)
  let registered = false;
  try {
    registered = globalShortcut.register(acc, trigger);
  } catch {
    registered = false;
  }

  if (registered) {
    activeScannerHotkey = acc;
  } else {
    const fallback = hotkeyWatcher.start(acc, trigger);
    if (fallback.ok) {
      activeScannerHotkey = acc;
    } else {
      scannerHotkeyError =
        fallback.error || `No se pudo registrar "${acc}" (puede estar en uso o no ser compatible).`;
    }
  }

  return {
    activeHotkey: activeScannerHotkey,
    hotkeyEnabled: prefs.scannerHotkeyEnabled,
    hotkeyError: scannerHotkeyError,
  };
}

function isRectVisibleOnAnyDisplay(b: { x: number; y: number; width: number; height: number }): boolean {
  try {
    const displays = screen.getAllDisplays();
    return displays.some((d) => {
      const wa = d.workArea;
      const overlapX = Math.min(b.x + b.width, wa.x + wa.width) - Math.max(b.x, wa.x);
      const overlapY = Math.min(b.y + b.height, wa.y + wa.height) - Math.max(b.y, wa.y);
      return overlapX >= Math.min(120, b.width) && overlapY >= Math.min(80, b.height);
    });
  } catch {
    return false;
  }
}

function loadSavedWindowState(): WindowBoundsState | null {
  try {
    const raw = cache.readJson<WindowBoundsState>('prefs', 'window_state');
    if (!raw || typeof raw !== 'object') return null;
    if (
      !Number.isFinite(raw.x) ||
      !Number.isFinite(raw.y) ||
      !Number.isFinite(raw.width) ||
      !Number.isFinite(raw.height)
    ) {
      return null;
    }
    const candidate: WindowBoundsState = {
      x: Math.round(raw.x),
      y: Math.round(raw.y),
      width: Math.max(1024, Math.round(raw.width)),
      height: Math.max(700, Math.round(raw.height)),
      isMaximized: Boolean(raw.isMaximized),
      isFullScreen: Boolean(raw.isFullScreen),
    };
    return isRectVisibleOnAnyDisplay(candidate) ? candidate : null;
  } catch {
    return null;
  }
}

function captureWindowState(win: BrowserWindow): WindowBoundsState | null {
  if (win.isDestroyed() || win.isMinimized()) return null;
  const isMaximized = win.isMaximized();
  const isFullScreen = win.isFullScreen();
  const normal = win.getNormalBounds();
  const current = win.getBounds();

  let target = normal;
  try {
    const activeDisplay = screen.getDisplayMatching(current);
    const normalDisplay = screen.getDisplayMatching(normal);
    // If maximized/fullscreen window was moved to another monitor (e.g. Win+Shift+Arrow),
    // place normal bounds inside the active monitor's workArea so reopening restores on the exact same screen.
    if ((isMaximized || isFullScreen) && activeDisplay.id !== normalDisplay.id) {
      const wa = activeDisplay.workArea;
      const w = Math.min(Math.max(normal.width, 1024), wa.width);
      const h = Math.min(Math.max(normal.height, 700), wa.height);
      target = {
        x: Math.round(wa.x + (wa.width - w) / 2),
        y: Math.round(wa.y + (wa.height - h) / 2),
        width: w,
        height: h,
      };
    }
  } catch {
    // Fallback to normal bounds
  }

  return {
    x: Math.round(target.x),
    y: Math.round(target.y),
    width: Math.max(1024, Math.round(target.width)),
    height: Math.max(700, Math.round(target.height)),
    isMaximized,
    isFullScreen,
  };
}

function saveWindowState(win: BrowserWindow | null, sync = false): void {
  if (!win || win.isDestroyed() || !cache) return;
  const state = captureWindowState(win);
  if (!state) return;
  if (sync) {
    if (windowSaveTimer) {
      clearTimeout(windowSaveTimer);
      windowSaveTimer = null;
    }
    try {
      cache.writeJson('prefs', 'window_state', state);
    } catch {
      // Ignore disk errors on exit
    }
  } else {
    void cache.writeJsonAsync('prefs', 'window_state', state);
  }
}

function scheduleWindowStateSave(win: BrowserWindow): void {
  if (windowSaveTimer) clearTimeout(windowSaveTimer);
  windowSaveTimer = setTimeout(() => {
    windowSaveTimer = null;
    saveWindowState(win, false);
  }, 250);
}

function configureSessionSecurity(): void {
  const ses = session.defaultSession;

  // Deny all browser hardware/OS permission requests (camera, mic, geolocation, USB, notifications...)
  ses.setPermissionRequestHandler((_webContents, _permission, callback) => {
    callback(false);
  });
  ses.setPermissionCheckHandler(() => false);

  // Enforce strict Content-Security-Policy on packaged builds
  if (app.isPackaged) {
    const csp = [
      "default-src 'self'",
      "script-src 'self'",
      "style-src 'self' 'unsafe-inline'",
      "img-src 'self' data: https://assets-ng.maxroll.gg https://maxroll.gg",
      "font-src 'self' data:",
      "connect-src 'self'",
      "object-src 'none'",
      "base-uri 'self'",
      "form-action 'none'",
      "frame-ancestors 'none'",
    ].join('; ');

    ses.webRequest.onHeadersReceived((details, callback) => {
      callback({
        responseHeaders: {
          ...details.responseHeaders,
          'Content-Security-Policy': [csp],
        },
      });
    });
  }
}

function resolveAppIconPath(): string {
  const candidates = app.isPackaged
    ? [
        path.join(process.resourcesPath, 'icon.ico'),
        path.join(process.resourcesPath, 'icon.png'),
        path.join(__dirname, '..', 'build', 'icon.png'),
      ]
    : [
        path.join(__dirname, '..', 'build', process.platform === 'win32' ? 'icon.ico' : 'icon.png'),
        path.join(__dirname, '..', 'build', 'icon.png'),
      ];
  return candidates.find((p) => fs.existsSync(p)) || candidates[0];
}

function createWindow(): void {
  const devServerUrl = process.env.VITE_DEV_SERVER_URL;
  const distIndexUrl = `file://${path.join(__dirname, '..', 'dist', 'index.html').replace(/\\/g, '/')}`;
  const iconPath = resolveAppIconPath();
  const appIcon = nativeImage.createFromPath(iconPath);
  const savedState = loadSavedWindowState();

  mainWindow = new BrowserWindow({
    x: savedState?.x,
    y: savedState?.y,
    width: savedState?.width ?? 1440,
    height: savedState?.height ?? 920,
    minWidth: 1024,
    minHeight: 700,
    show: false,
    backgroundColor: '#0c0b0e',
    title: 'Sanctuary Codex — Diablo 4 Builds & Tierlists',
    icon: appIcon.isEmpty() ? iconPath : appIcon,
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true,
      allowRunningInsecureContent: false,
      webviewTag: false,
      navigateOnDragDrop: false,
    },
  });

  // Block all popups, webviews and unexpected navigations inside the app window
  mainWindow.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  mainWindow.webContents.on('will-attach-webview', (ev) => {
    ev.preventDefault();
  });
  mainWindow.webContents.on('will-navigate', (ev, targetUrl) => {
    const allowedOrigin = devServerUrl ? new URL(devServerUrl).origin : null;
    try {
      const parsed = new URL(targetUrl);
      if (allowedOrigin && parsed.origin === allowedOrigin) return;
      if (!devServerUrl && parsed.protocol === 'file:' && targetUrl.toLowerCase() === distIndexUrl.toLowerCase()) {
        return;
      }
    } catch {
      // Fall through to block
    }
    ev.preventDefault();
  });

  if (devServerUrl) {
    mainWindow.loadURL(devServerUrl);
  } else {
    mainWindow.loadFile(path.join(__dirname, '..', 'dist', 'index.html'));
  }

  if (!appIcon.isEmpty()) {
    mainWindow.setIcon(appIcon);
  }

  let revealed = false;
  const revealWindow = () => {
    if (revealed || !mainWindow || mainWindow.isDestroyed()) return;
    revealed = true;
    if (savedState?.isMaximized) {
      mainWindow.maximize();
    }
    if (savedState?.isFullScreen) {
      mainWindow.setFullScreen(true);
    }
    mainWindow.show();
  };
  mainWindow.once('ready-to-show', revealWindow);
  setTimeout(revealWindow, 2500);

  const trackBounds = () => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      scheduleWindowStateSave(mainWindow);
    }
  };
  mainWindow.on('resize', trackBounds);
  mainWindow.on('move', trackBounds);
  mainWindow.on('maximize', trackBounds);
  mainWindow.on('unmaximize', trackBounds);
  mainWindow.on('enter-full-screen', trackBounds);
  mainWindow.on('leave-full-screen', trackBounds);
  mainWindow.on('close', () => {
    saveWindowState(mainWindow, true);
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

function registerIpcHandlers(): void {
  ipcMain.handle('d4:get-categories', () => TIER_CATEGORIES);

  ipcMain.handle('d4:get-tierlist-cached', (_ev, category: unknown, lang: unknown = 'eses') => {
    return scraper.getCachedTierList(assertCategory(category), assertLang(lang));
  });

  ipcMain.handle('d4:sync-tierlist', async (_ev, category: unknown, lang: unknown = 'eses', force = false) => {
    return scraper.syncTierList(assertCategory(category), assertLang(lang), Boolean(force));
  });

  ipcMain.handle('d4:get-build-cached', (_ev, url: unknown, lang: unknown) => {
    return scraper.getCachedBuild(assertMaxrollD4Url(url), assertLang(lang));
  });

  ipcMain.handle('d4:sync-build-detail', async (_ev, url: unknown, lang: unknown, force = false) => {
    return scraper.syncBuildDetail(assertMaxrollD4Url(url), assertLang(lang), Boolean(force));
  });

  ipcMain.handle('d4:get-boss-loot-cached', (_ev, lang: unknown) => {
    return scraper.getCachedBossLoot(assertLang(lang));
  });

  ipcMain.handle('d4:sync-boss-loot', async (_ev, lang: unknown, force = false) => {
    return scraper.syncBossLoot(assertLang(lang), Boolean(force));
  });

  ipcMain.handle('d4:get-d4-hub-cached', (_ev, lang: unknown = 'eses') => {
    return scraper.getCachedD4Hub(assertLang(lang));
  });

  ipcMain.handle('d4:sync-d4-hub', async (_ev, lang: unknown = 'eses', force = false) => {
    return scraper.syncD4Hub(assertLang(lang), Boolean(force));
  });

  ipcMain.handle('d4:get-preferences', () => {
    return readCurrentPrefs();
  });

  ipcMain.handle('d4:save-preferences', (_ev, rawPatch: unknown) => {
    const current = readCurrentPrefs();
    const safePatch = sanitizePreferencesPatch(rawPatch);
    const next: AppPreferences = { ...DEFAULT_PREFS, ...current, ...safePatch };
    cache.writeJson('prefs', 'user', next);
    if (safePatch.scannerHotkey !== undefined || safePatch.scannerHotkeyEnabled !== undefined) {
      applyScannerHotkey(next);
    }
    return next;
  });

  ipcMain.handle('d4:get-scanner-status', async () => {
    await ocrService.ensureStarted();
    const prefs = readCurrentPrefs();
    return {
      ocrAvailable: ocrService.available,
      ocrLanguages: ocrService.languages,
      defaultLang: ocrService.defaultLang,
      hotkey: prefs.scannerHotkey,
      activeHotkey: activeScannerHotkey,
      hotkeyEnabled: prefs.scannerHotkeyEnabled,
      hotkeyError: scannerHotkeyError,
    };
  });

  ipcMain.handle('d4:scanner-capture-screen', async (_ev, lang: unknown) => {
    return triggerScreenCaptureAndSend(lang ? assertLang(lang) : undefined, 'button');
  });

  ipcMain.handle(
    'd4:scanner-analyze-image',
    async (_ev, dataUrl: unknown, lang: unknown, cropNorm: unknown, captureId: unknown) => {
      if (typeof dataUrl !== 'string' || !dataUrl.startsWith('data:image/') || dataUrl.length > 25 * 1024 * 1024) {
        return {
          ok: false,
          lines: [],
          rawText: '',
          croppedPreviewDataUrl: '',
          ocrMs: 0,
          ocrLang: '',
          error: 'Imagen no válida o demasiado grande.',
        };
      }
      let safeCrop: CropRectNormalized | undefined;
      if (cropNorm && typeof cropNorm === 'object') {
        const c = cropNorm as any;
        if (
          Number.isFinite(c.x) &&
          Number.isFinite(c.y) &&
          Number.isFinite(c.width) &&
          Number.isFinite(c.height)
        ) {
          safeCrop = {
            x: Math.max(0, Math.min(1, Number(c.x))),
            y: Math.max(0, Math.min(1, Number(c.y))),
            width: Math.max(0.02, Math.min(1, Number(c.width))),
            height: Math.max(0.02, Math.min(1, Number(c.height))),
          };
        }
      }
      const safeCapId = typeof captureId === 'string' && captureId.length <= 64 ? captureId : undefined;
      return ocrService.analyzeDataUrl(dataUrl, assertLang(lang), safeCrop, safeCapId);
    }
  );

  ipcMain.handle('d4:open-external', async (_ev, url: unknown) => {
    const safeUrl = validateExternalUrl(url);
    if (safeUrl) {
      await shell.openExternal(safeUrl);
    }
  });

  ipcMain.handle('d4:clear-cache', () => {
    cache.clearAllData();
  });

  ipcMain.handle('d4:get-update-state', () => updater.getState());
  ipcMain.handle('d4:check-for-updates', async (_ev, manual = true) => updater.checkForUpdates(Boolean(manual)));
  ipcMain.handle('d4:download-update', async () => updater.downloadUpdate());
  ipcMain.handle('d4:install-update', () => updater.quitAndInstall());
}

// Bind Windows Taskbar icon & jump-list cleanly to the installed appId
if (process.platform === 'win32') {
  app.setAppUserModelId('com.snolls.sanctuarycodex');
}

app.whenReady().then(() => {
  configureSessionSecurity();

  cache = new DiskCache();
  db = new D4GameDatabase(cache);
  const translator = new D4Translator(cache);
  scraper = new MaxrollScraper(cache, db, translator, (updatedBuild) => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('d4:build-updated', updatedBuild);
    }
  });
  updater = new AppUpdaterManager(() => mainWindow, cache);
  ocrService = new WindowsOcrService();
  hotkeyWatcher = new NativeHotkeyWatcher();

  registerIpcHandlers();
  createWindow();
  applyScannerHotkey(readCurrentPrefs());

  // Check GitHub Releases automatically 4s after launch and periodically every 30 min
  setTimeout(() => {
    void updater.checkForUpdates(false);
  }, 4000);
  updateCheckTimer = setInterval(() => {
    void updater.checkForUpdates(false);
  }, UPDATE_CHECK_INTERVAL_MS);

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on('before-quit', () => {
  saveWindowState(mainWindow, true);
  globalShortcut.unregisterAll();
  if (hotkeyWatcher) hotkeyWatcher.stop();
  if (ocrService) ocrService.dispose();
  if (updateCheckTimer) {
    clearInterval(updateCheckTimer);
    updateCheckTimer = null;
  }
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
