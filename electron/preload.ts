import { contextBridge, ipcRenderer } from 'electron';

contextBridge.exposeInMainWorld('d4Api', {
  getCategories: () => ipcRenderer.invoke('d4:get-categories'),
  getTierListCached: (category: string, lang = 'eses') =>
    ipcRenderer.invoke('d4:get-tierlist-cached', category, lang),
  syncTierList: (category: string, lang = 'eses', force = false) =>
    ipcRenderer.invoke('d4:sync-tierlist', category, lang, force),
  getBuildCached: (url: string, lang: string) => ipcRenderer.invoke('d4:get-build-cached', url, lang),
  syncBuildDetail: (url: string, lang: string, force = false) =>
    ipcRenderer.invoke('d4:sync-build-detail', url, lang, force),
  getBossLootCached: (lang: string) => ipcRenderer.invoke('d4:get-boss-loot-cached', lang),
  syncBossLoot: (lang: string, force = false) => ipcRenderer.invoke('d4:sync-boss-loot', lang, force),
  getD4HubCached: (lang = 'eses') => ipcRenderer.invoke('d4:get-d4-hub-cached', lang),
  syncD4Hub: (lang = 'eses', force = false) => ipcRenderer.invoke('d4:sync-d4-hub', lang, force),
  getPreferences: () => ipcRenderer.invoke('d4:get-preferences'),
  savePreferences: (patch: Record<string, unknown>) => ipcRenderer.invoke('d4:save-preferences', patch),
  openExternal: (url: string) => ipcRenderer.invoke('d4:open-external', url),
  clearCache: () => ipcRenderer.invoke('d4:clear-cache'),
  getUpdateState: () => ipcRenderer.invoke('d4:get-update-state'),
  checkForUpdates: (manual = true) => ipcRenderer.invoke('d4:check-for-updates', manual),
  downloadUpdate: () => ipcRenderer.invoke('d4:download-update'),
  installUpdate: () => ipcRenderer.invoke('d4:install-update'),
  onUpdateState: (cb: (state: any) => void) => {
    const listener = (_ev: unknown, state: any) => cb(state);
    ipcRenderer.on('d4:update-state', listener);
    return () => ipcRenderer.removeListener('d4:update-state', listener);
  },
  onBuildUpdated: (cb: (build: any) => void) => {
    const listener = (_ev: unknown, build: any) => cb(build);
    ipcRenderer.on('d4:build-updated', listener);
    return () => ipcRenderer.removeListener('d4:build-updated', listener);
  },
  getScannerStatus: () => ipcRenderer.invoke('d4:get-scanner-status'),
  captureScreenForItem: (lang?: string) => ipcRenderer.invoke('d4:scanner-capture-screen', lang),
  analyzeItemImage: (dataUrl: string, lang?: string, cropNorm?: any, captureId?: string) =>
    ipcRenderer.invoke('d4:scanner-analyze-image', dataUrl, lang, cropNorm, captureId),
  onScannerCapture: (cb: (ev: any) => void) => {
    const listener = (_ev: unknown, payload: any) => cb(payload);
    ipcRenderer.on('d4:scanner-capture', listener);
    return () => ipcRenderer.removeListener('d4:scanner-capture', listener);
  },
});
