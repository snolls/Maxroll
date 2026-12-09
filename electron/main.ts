import path from 'path';
import fs from 'fs';
import { app, BrowserWindow, ipcMain, nativeImage, session, shell } from 'electron';
import { DiskCache } from './cache';
import { D4GameDatabase, GameLanguage } from './d4Resolver';
import { MaxrollScraper, TIER_CATEGORIES, TierCategoryKey } from './scraper';
import { D4Translator } from './translator';
import { AppUpdaterManager } from './updater';

interface AppPreferences {
  language: GameLanguage;
  favorites: string[];
  autoCheckOnTabChange: boolean;
}

const DEFAULT_PREFS: AppPreferences = {
  language: 'eses',
  favorites: [],
  autoCheckOnTabChange: true,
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
  return patch;
}

let mainWindow: BrowserWindow | null = null;
let cache: DiskCache;
let db: D4GameDatabase;
let scraper: MaxrollScraper;
let updater: AppUpdaterManager;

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

  mainWindow = new BrowserWindow({
    width: 1440,
    height: 920,
    minWidth: 1024,
    minHeight: 700,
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
    const saved = cache.readJson<AppPreferences>('prefs', 'user');
    return { ...DEFAULT_PREFS, ...(saved ? sanitizePreferencesPatch(saved) : {}) };
  });

  ipcMain.handle('d4:save-preferences', (_ev, rawPatch: unknown) => {
    const current = cache.readJson<AppPreferences>('prefs', 'user') || DEFAULT_PREFS;
    const safePatch = sanitizePreferencesPatch(rawPatch);
    const next: AppPreferences = { ...DEFAULT_PREFS, ...sanitizePreferencesPatch(current), ...safePatch };
    cache.writeJson('prefs', 'user', next);
    return next;
  });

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

  registerIpcHandlers();
  createWindow();

  // Check GitHub Releases automatically 4s after launch (never auto-downloads without user confirmation)
  setTimeout(() => {
    void updater.checkForUpdates(false);
  }, 4000);

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
