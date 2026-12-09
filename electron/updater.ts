import { app, BrowserWindow, Notification, shell } from 'electron';
import { autoUpdater, UpdateInfo } from 'electron-updater';
import { DiskCache } from './cache';

export interface AppUpdateState {
  status: 'idle' | 'checking' | 'available' | 'not-available' | 'downloading' | 'downloaded' | 'error';
  currentVersion: string;
  justUpdatedFrom?: string;
  availableVersion?: string;
  releaseNotes?: string;
  releaseUrl?: string;
  progress?: number;
  bytesPerSecond?: number;
  transferred?: number;
  total?: number;
  error?: string;
  manual?: boolean;
  isPackaged: boolean;
}

const GITHUB_OWNER = 'snolls';
const GITHUB_REPO = 'Sanctuary-Codex';
const RELEASES_API = `https://api.github.com/repos/${GITHUB_OWNER}/${GITHUB_REPO}/releases/latest`;
const RELEASES_PAGE = `https://github.com/${GITHUB_OWNER}/${GITHUB_REPO}/releases/latest`;

function stripHtmlNotes(raw: unknown): string {
  if (!raw) return '';
  if (typeof raw === 'string') {
    return raw
      .replace(/<br\s*\/?>/gi, '\n')
      .replace(/<\/p>/gi, '\n\n')
      .replace(/<\/li>/gi, '\n')
      .replace(/<li[^>]*>/gi, '• ')
      .replace(/<[^>]+>/g, '')
      .replace(/&amp;/g, '&')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/\n{3,}/g, '\n\n')
      .trim();
  }
  if (Array.isArray(raw)) {
    return raw
      .map((r: any) => stripHtmlNotes(r?.note || r))
      .filter(Boolean)
      .join('\n\n');
  }
  return '';
}

function compareSemver(a: string, b: string): number {
  const pa = a.replace(/^v/i, '').split('.').map((n) => parseInt(n, 10) || 0);
  const pb = b.replace(/^v/i, '').split('.').map((n) => parseInt(n, 10) || 0);
  for (let i = 0; i < 3; i++) {
    const diff = (pa[i] || 0) - (pb[i] || 0);
    if (diff !== 0) return diff;
  }
  return 0;
}

export class AppUpdaterManager {
  private getWindow: () => BrowserWindow | null;
  private state: AppUpdateState;
  private manualCheck = false;

  constructor(getWindow: () => BrowserWindow | null, cache?: DiskCache) {
    this.getWindow = getWindow;
    const curVer = app.getVersion();
    let justUpdatedFrom: string | undefined;

    if (cache) {
      const saved = cache.readJson<{ version?: string }>('prefs', 'app_version');
      if (saved?.version && compareSemver(curVer, saved.version) > 0) {
        justUpdatedFrom = saved.version;
      }
      if (saved?.version !== curVer) {
        void cache.writeJsonAsync('prefs', 'app_version', { version: curVer });
      }
    }

    this.state = {
      status: 'idle',
      currentVersion: curVer,
      justUpdatedFrom,
      isPackaged: app.isPackaged,
    };

    // Always ask the user before downloading; apply updates silently in-place (no installer wizard)
    autoUpdater.autoDownload = false;
    autoUpdater.autoInstallOnAppQuit = true;
    autoUpdater.autoRunAppAfterInstall = true;
    autoUpdater.allowPrerelease = false;
    autoUpdater.disableDifferentialDownload = false;

    autoUpdater.on('checking-for-update', () => {
      this.emit({
        status: 'checking',
        manual: this.manualCheck,
      });
    });

    autoUpdater.on('update-available', (info: UpdateInfo) => {
      this.emit({
        status: 'available',
        availableVersion: info.version,
        releaseNotes: stripHtmlNotes(info.releaseNotes),
        releaseUrl: `https://github.com/${GITHUB_OWNER}/${GITHUB_REPO}/releases/tag/v${info.version}`,
        manual: this.manualCheck,
      });
    });

    autoUpdater.on('update-not-available', () => {
      this.emit({
        status: 'not-available',
        manual: this.manualCheck,
      });
    });

    autoUpdater.on('download-progress', (p) => {
      this.emit({
        status: 'downloading',
        availableVersion: this.state.availableVersion,
        releaseNotes: this.state.releaseNotes,
        releaseUrl: this.state.releaseUrl,
        progress: Math.round(p.percent),
        bytesPerSecond: p.bytesPerSecond,
        transferred: p.transferred,
        total: p.total,
        manual: this.manualCheck,
      });
    });

    autoUpdater.on('update-downloaded', (info: UpdateInfo) => {
      this.emit({
        status: 'downloaded',
        availableVersion: info.version,
        releaseNotes: stripHtmlNotes(info.releaseNotes) || this.state.releaseNotes,
        releaseUrl: this.state.releaseUrl,
        progress: 100,
        manual: this.manualCheck,
      });

      try {
        if (Notification.isSupported()) {
          const n = new Notification({
            title: `Sanctuary Codex v${info.version} listo`,
            body: 'Actualización completada en segundo plano. Se aplicará al cerrar la app o pulsa Reiniciar cuando quieras.',
          });
          n.show();
        }
      } catch {
        // Ignore OS notification errors
      }
    });

    autoUpdater.on('error', (err) => {
      this.emit({
        status: 'error',
        error: err?.message || 'Error al comprobar actualizaciones en GitHub Releases',
        manual: this.manualCheck,
      });
    });
  }

  private emit(patch: Partial<AppUpdateState>): void {
    this.state = {
      ...this.state,
      ...patch,
      currentVersion: app.getVersion(),
      isPackaged: app.isPackaged,
    };
    const win = this.getWindow();
    if (win && !win.isDestroyed()) {
      win.webContents.send('d4:update-state', this.state);
    }
  }

  getState(): AppUpdateState {
    return this.state;
  }

  async checkForUpdates(manual = false): Promise<AppUpdateState> {
    // Periodic background checks must never interrupt an ongoing check, active download, or ready-to-install update
    if (
      !manual &&
      (this.state.status === 'checking' ||
        this.state.status === 'downloading' ||
        this.state.status === 'downloaded')
    ) {
      return this.state;
    }

    this.manualCheck = manual;

    if (app.isPackaged) {
      try {
        await autoUpdater.checkForUpdates();
      } catch (err: any) {
        this.emit({
          status: 'error',
          error: err?.message || 'No se pudo comprobar actualizaciones en GitHub Releases',
          manual,
        });
      }
      return this.state;
    }

    // Unpackaged dev fallback: query GitHub Releases API directly so update detection works everywhere
    this.emit({ status: 'checking', manual });
    try {
      const res = await fetch(RELEASES_API, {
        headers: {
          'User-Agent': 'Sanctuary-Codex-Updater',
          Accept: 'application/vnd.github+json',
        },
        signal: AbortSignal.timeout(10_000),
      });
      if (res.status === 404) {
        this.emit({ status: 'not-available', manual });
        return this.state;
      }
      if (!res.ok) throw new Error(`GitHub API HTTP ${res.status}`);
      const rel = (await res.json()) as any;
      const latestTag = String(rel.tag_name || '').replace(/^v/i, '');
      if (latestTag && compareSemver(latestTag, app.getVersion()) > 0) {
        this.emit({
          status: 'available',
          availableVersion: latestTag,
          releaseNotes: stripHtmlNotes(rel.body || ''),
          releaseUrl: rel.html_url || RELEASES_PAGE,
          manual,
        });
      } else {
        this.emit({ status: 'not-available', manual });
      }
    } catch (err: any) {
      this.emit({
        status: 'error',
        error: err?.message || 'Sin conexión con GitHub Releases',
        manual,
      });
    }
    return this.state;
  }

  async downloadUpdate(): Promise<void> {
    if (!app.isPackaged) {
      const target = this.state.releaseUrl || RELEASES_PAGE;
      try {
        const u = new URL(target);
        if (
          u.protocol === 'https:' &&
          !u.username &&
          !u.password &&
          u.hostname === 'github.com' &&
          u.pathname.startsWith(`/${GITHUB_OWNER}/${GITHUB_REPO}/`)
        ) {
          await shell.openExternal(u.toString());
        }
      } catch {
        // Ignore malformed release URL
      }
      return;
    }

    this.emit({
      status: 'downloading',
      progress: 0,
      manual: true,
    });
    try {
      await autoUpdater.downloadUpdate();
    } catch (err: any) {
      this.emit({
        status: 'error',
        error: err?.message || 'Error al descargar la actualización',
        manual: true,
      });
    }
  }

  quitAndInstall(): void {
    if (app.isPackaged && this.state.status === 'downloaded') {
      // isSilent = true -> applies update silently in-place without re-running the NSIS wizard
      // isForceRunAfter = true -> automatically relaunches Sanctuary Codex right after patching
      autoUpdater.quitAndInstall(true, true);
    }
  }
}
