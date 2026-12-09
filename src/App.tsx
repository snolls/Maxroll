import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { RefreshCw, X, Radio, Trash2, Skull, Newspaper, Download, ClipboardList } from 'lucide-react';
import appLogo from './assets/logo.png';
import {
  AppPreferences,
  AppUpdateState,
  BossLootEntry,
  BossLootItem,
  BossLootTableData,
  BuildDetailData,
  D4HubData,
  FarmItemStatus,
  FarmTaskCategory,
  FarmingTrackerState,
  GameLanguage,
  ResolvedGearItem,
  TierBuildItem,
  TierCategoryKey,
  TierCategoryMeta,
  TierDiffChange,
  TierListData,
  TrackedBuildVariantMeta,
} from './types/maxroll';
import { SyncStatusPill, SyncToast } from './components/SyncBanner';
import { TierListView } from './components/TierListView';
import { BuildDetailView } from './components/BuildDetailView';
import { BossLootView } from './components/BossLootView';
import { HubResourcesView } from './components/HubResourcesView';
import { FarmingChecklistView } from './components/FarmingChecklistView';
import { UpdateModal } from './components/UpdateModal';
import { TIER_CATEGORY_LABELS_BY_LANG, tr } from './i18n/ui';
import {
  addCustomFarmingTask,
  addPendingBuildGearToTasks,
  clearCompletedFarmingTasks,
  loadFarmingTrackerState,
  migrateBuildLegacyStatuses,
  removeFarmingTask,
  resetBuildVariantTracking,
  saveFarmingTrackerState,
  setBossItemStatusByNid,
  setGearItemStatus,
  setTaskStatus,
  toggleBossLootTask,
  toggleBuildGearTask,
} from './utils/farmingTracker';

interface OpenBuildTab {
  id: string;
  name: string;
  url: string;
  slug: string;
  classSlug: string;
}

type ActiveTab =
  | { kind: 'tier'; category: TierCategoryKey }
  | { kind: 'bossloot' }
  | { kind: 'farming' }
  | { kind: 'hub' }
  | { kind: 'build'; tabId: string };

const SESSION_STORAGE_KEY = 'sc_session_v1';
const VALID_TIER_CATEGORIES = new Set<TierCategoryKey>([
  'endgame',
  'leveling',
  'push',
  'speedfarming',
  'bossing',
]);

function loadSavedSession(): { activeTab: ActiveTab; openBuilds: OpenBuildTab[] } {
  const fallback: { activeTab: ActiveTab; openBuilds: OpenBuildTab[] } = {
    activeTab: { kind: 'tier', category: 'endgame' },
    openBuilds: [],
  };
  try {
    const raw = window.localStorage.getItem(SESSION_STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    const openBuilds: OpenBuildTab[] = Array.isArray(parsed?.openBuilds)
      ? parsed.openBuilds
          .filter(
            (b: any) =>
              b &&
              typeof b.id === 'string' &&
              typeof b.name === 'string' &&
              typeof b.url === 'string' &&
              typeof b.slug === 'string' &&
              typeof b.classSlug === 'string'
          )
          .slice(0, 6)
      : [];

    const tab = parsed?.activeTab;
    let activeTab: ActiveTab = fallback.activeTab;
    if (tab && typeof tab === 'object') {
      if (tab.kind === 'tier' && VALID_TIER_CATEGORIES.has(tab.category)) {
        activeTab = { kind: 'tier', category: tab.category };
      } else if (tab.kind === 'bossloot') {
        activeTab = { kind: 'bossloot' };
      } else if (tab.kind === 'farming') {
        activeTab = { kind: 'farming' };
      } else if (tab.kind === 'hub') {
        activeTab = { kind: 'hub' };
      } else if (tab.kind === 'build' && typeof tab.tabId === 'string' && openBuilds.some((b) => b.id === tab.tabId)) {
        activeTab = { kind: 'build', tabId: tab.tabId };
      }
    }
    return { activeTab, openBuilds };
  } catch {
    return fallback;
  }
}

export const App: React.FC = () => {
  const initialSessionRef = useRef<{ activeTab: ActiveTab; openBuilds: OpenBuildTab[] } | null>(null);
  if (!initialSessionRef.current) {
    initialSessionRef.current = loadSavedSession();
  }

  const [categories, setCategories] = useState<TierCategoryMeta[]>([]);
  const [prefs, setPrefs] = useState<AppPreferences>({
    language: 'eses',
    favorites: [],
    autoCheckOnTabChange: true,
  });

  const [activeTab, setActiveTab] = useState<ActiveTab>(() => initialSessionRef.current!.activeTab);
  const [openBuilds, setOpenBuilds] = useState<OpenBuildTab[]>(() => initialSessionRef.current!.openBuilds);

  const [tierDataMap, setTierDataMap] = useState<Record<string, TierListData>>({});
  const [buildDataMap, setBuildDataMap] = useState<Record<string, BuildDetailData>>({});
  const [bossLootMap, setBossLootMap] = useState<Partial<Record<GameLanguage, BossLootTableData>>>({});
  const [hubDataMap, setHubDataMap] = useState<Partial<Record<GameLanguage, D4HubData>>>({});
  const [bossLootSearchQuery, setBossLootSearchQuery] = useState<string>('');
  const [tabVisitSeq, setTabVisitSeq] = useState(0);
  const [farmingTracker, setFarmingTracker] = useState<FarmingTrackerState>(() =>
    loadFarmingTrackerState()
  );
  const [updateState, setUpdateState] = useState<AppUpdateState>({
    status: 'idle',
    currentVersion: '1.0.0',
    isPackaged: false,
  });
  const [updateDismissed, setUpdateDismissed] = useState(false);
  const dismissedVersionRef = useRef<string | null>(null);

  useEffect(() => {
    saveFarmingTrackerState(farmingTracker);
  }, [farmingTracker]);

  const pendingFarmCount = useMemo(
    () => farmingTracker.tasks.filter((t) => t.status === 'pending').length,
    [farmingTracker.tasks]
  );

  // Persist open build tabs & active view so updates/restarts return to the exact same screen
  useEffect(() => {
    try {
      window.localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify({ activeTab, openBuilds }));
    } catch {
      // Ignore storage quota errors
    }
  }, [activeTab, openBuilds]);

  const [syncing, setSyncing] = useState(false);
  const [lastCheckedAt, setLastCheckedAt] = useState<number | null>(null);
  const [offlineError, setOfflineError] = useState<string | null>(null);
  const [toast, setToast] = useState<{
    message: string;
    changes: TierDiffChange[];
    isError?: boolean;
  } | null>(null);

  // Subscribe to background Phase-2 build note translations
  useEffect(() => {
    const unsub = window.d4Api.onBuildUpdated((updated) => {
      if (!updated?.slug) return;
      const key = `${updated.slug}_${updated.language}`;
      setBuildDataMap((prev) => ({ ...prev, [key]: updated }));
      setFarmingTracker((prev) => migrateBuildLegacyStatuses(prev, updated));
    });
    return () => unsub();
  }, []);

  // Subscribe to GitHub Releases auto-updater events
  useEffect(() => {
    let mounted = true;
    window.d4Api
      .getUpdateState()
      .then((st) => {
        if (!mounted || !st) return;
        setUpdateState(st);
        if (st.justUpdatedFrom) {
          const curLang = prefsRef.current.language;
          setToast({
            message: tr(
              curLang,
              `¡Actualización completada! Sanctuary Codex se ha actualizado a v${st.currentVersion} correctamente.`,
              `Update complete! Sanctuary Codex has been updated to v${st.currentVersion}.`
            ),
            changes: [],
          });
        }
      })
      .catch(() => {});

    const unsub = window.d4Api.onUpdateState((st) => {
      if (!mounted) return;
      setUpdateState(st);
      if (st.status === 'downloaded') {
        setUpdateDismissed(false);
      } else if (st.status === 'available') {
        if (st.manual || !st.availableVersion || dismissedVersionRef.current !== st.availableVersion) {
          setUpdateDismissed(false);
        }
      } else if (st.status === 'not-available' && st.manual) {
        const curLang = prefsRef.current.language;
        setToast({
          message: tr(
            curLang,
            `Sanctuary Codex v${st.currentVersion} está actualizado (última versión en GitHub Releases).`,
            `Sanctuary Codex v${st.currentVersion} is up to date (latest GitHub Release).`
          ),
          changes: [],
        });
      }
    });

    return () => {
      mounted = false;
      unsub();
    };
  }, []);

  const syncSeqRef = useRef(0);
  const prefsRef = useRef(prefs);
  prefsRef.current = prefs;
  const openBuildsRef = useRef(openBuilds);
  openBuildsRef.current = openBuilds;

  const loadAndCheckTierTab = useCallback(
    async (category: TierCategoryKey, lang: GameLanguage, force = false, autoCheck = true) => {
      const seq = ++syncSeqRef.current;
      const mapKey = `${category}_${lang}`;

      const cached = await window.d4Api.getTierListCached(category, lang);
      if (cached && seq === syncSeqRef.current) {
        setTierDataMap((prev) => ({ ...prev, [mapKey]: cached }));
        setLastCheckedAt(cached.lastCheckedAt || cached.fetchedAt);
      }

      if (!autoCheck && cached && !force) {
        return;
      }

      setSyncing(true);
      setOfflineError(null);
      try {
        const res = await window.d4Api.syncTierList(category, lang, force);
        if (seq !== syncSeqRef.current) return;

        setTierDataMap((prev) => ({ ...prev, [mapKey]: res.data }));
        setLastCheckedAt(res.checkedAt);

        if (res.error) {
          setOfflineError(res.error);
          setToast({ message: res.error, changes: [], isError: true });
        } else if (res.updated) {
          const count = res.changes.length;
          setToast({
            message:
              count > 0
                ? tr(
                    lang,
                    `Estado actualizado en ${res.data.title}: ${count} cambio${count === 1 ? '' : 's'} detectado${count === 1 ? '' : 's'}`,
                    `Updated ${res.data.title}: ${count} change${count === 1 ? '' : 's'} detected`
                  )
                : tr(
                    lang,
                    `Nueva versión detectada en ${res.data.title} (${res.data.modifiedIso})`,
                    `New version detected in ${res.data.title} (${res.data.modifiedIso})`
                  ),
            changes: res.changes,
          });
        } else if (force) {
          setToast({
            message: tr(
              lang,
              `${res.data.title} verificada con Maxroll.gg — sin cambios pendientes.`,
              `${res.data.title} verified with Maxroll.gg — up to date.`
            ),
            changes: [],
          });
        }
      } catch (err: any) {
        if (seq !== syncSeqRef.current) return;
        const msg = err?.message || tr(lang, 'Error al conectar con Maxroll.gg', 'Error connecting to Maxroll.gg');
        setOfflineError(msg);
        setToast({ message: msg, changes: [], isError: true });
      } finally {
        if (seq === syncSeqRef.current) setSyncing(false);
      }
    },
    []
  );

  const loadAndCheckBuildTab = useCallback(
    async (buildTab: OpenBuildTab, lang: GameLanguage, force = false, autoCheck = true) => {
      const seq = ++syncSeqRef.current;
      const cacheMapKey = `${buildTab.slug}_${lang}`;

      const cached = await window.d4Api.getBuildCached(buildTab.url, lang);
      if (cached && seq === syncSeqRef.current) {
        setBuildDataMap((prev) => ({ ...prev, [cacheMapKey]: cached }));
        setFarmingTracker((prev) => migrateBuildLegacyStatuses(prev, cached));
        setLastCheckedAt(cached.lastCheckedAt || cached.fetchedAt);
      }

      if (!autoCheck && cached && !force) {
        return;
      }

      setSyncing(true);
      setOfflineError(null);
      try {
        const res = await window.d4Api.syncBuildDetail(buildTab.url, lang, force);
        if (seq !== syncSeqRef.current) return;

        setBuildDataMap((prev) => ({ ...prev, [cacheMapKey]: res.data }));
        setFarmingTracker((prev) => migrateBuildLegacyStatuses(prev, res.data));
        setLastCheckedAt(res.checkedAt);

        if (res.error) {
          setOfflineError(res.error);
          setToast({ message: res.error, changes: [], isError: true });
        } else if (res.updated) {
          setToast({
            message: tr(
              lang,
              `Build "${res.data.title}" actualizada automáticamente desde Maxroll (${res.data.modifiedIso}).`,
              `Build "${res.data.title}" automatically updated from Maxroll (${res.data.modifiedIso}).`
            ),
            changes: [],
          });
        } else if (force) {
          setToast({
            message: tr(
              lang,
              `Guía "${res.data.title}" al día con Maxroll.gg.`,
              `Guide "${res.data.title}" is up to date with Maxroll.gg.`
            ),
            changes: [],
          });
        }
      } catch (err: any) {
        if (seq !== syncSeqRef.current) return;
        const msg = err?.message || tr(lang, 'Error al cargar guía desde Maxroll.gg', 'Error loading guide from Maxroll.gg');
        setOfflineError(msg);
        setToast({ message: msg, changes: [], isError: true });
      } finally {
        if (seq === syncSeqRef.current) setSyncing(false);
      }
    },
    []
  );

  const loadAndCheckBossLootTab = useCallback(
    async (lang: GameLanguage, force = false, autoCheck = true) => {
      const seq = ++syncSeqRef.current;

      const cached = await window.d4Api.getBossLootCached(lang);
      if (cached && seq === syncSeqRef.current) {
        setBossLootMap((prev) => ({ ...prev, [lang]: cached }));
        setLastCheckedAt(cached.lastCheckedAt || cached.fetchedAt);
      }

      if (!autoCheck && cached && !force) {
        return;
      }

      setSyncing(true);
      setOfflineError(null);
      try {
        const res = await window.d4Api.syncBossLoot(lang, force);
        if (seq !== syncSeqRef.current) return;

        setBossLootMap((prev) => ({ ...prev, [lang]: res.data }));
        setLastCheckedAt(res.checkedAt);

        if (res.error) {
          setOfflineError(res.error);
          setToast({ message: res.error, changes: [], isError: true });
        } else if (res.updated) {
          setToast({
            message: tr(
              lang,
              `Tabla de Jefes y Target Farming actualizada desde Maxroll (${res.data.modifiedIso}).`,
              `Bosses & Target Farming table updated from Maxroll (${res.data.modifiedIso}).`
            ),
            changes: [],
          });
        } else if (force) {
          setToast({
            message: tr(
              lang,
              'Tabla de Jefes y Target Farming al día con Maxroll.gg.',
              'Bosses & Target Farming table is up to date with Maxroll.gg.'
            ),
            changes: [],
          });
        }
      } catch (err: any) {
        if (seq !== syncSeqRef.current) return;
        const msg = err?.message || tr(lang, 'Error al cargar tabla de Jefes desde Maxroll.gg', 'Error loading Boss Loot table from Maxroll.gg');
        setOfflineError(msg);
        setToast({ message: msg, changes: [], isError: true });
      } finally {
        if (seq === syncSeqRef.current) setSyncing(false);
      }
    },
    []
  );

  const loadAndCheckHubTab = useCallback(async (lang: GameLanguage, force = false, autoCheck = true) => {
    const seq = ++syncSeqRef.current;

    const cached = await window.d4Api.getD4HubCached(lang);
    if (cached && seq === syncSeqRef.current) {
      setHubDataMap((prev) => ({ ...prev, [lang]: cached }));
      setLastCheckedAt(cached.lastCheckedAt || cached.fetchedAt);
    }

    if (!autoCheck && cached && !force) {
      return;
    }

    setSyncing(true);
    setOfflineError(null);
    try {
      const res = await window.d4Api.syncD4Hub(lang, force);
      if (seq !== syncSeqRef.current) return;

      setHubDataMap((prev) => ({ ...prev, [lang]: res.data }));
      setLastCheckedAt(res.checkedAt);

      if (res.error) {
        setOfflineError(res.error);
        setToast({ message: res.error, changes: [], isError: true });
      } else if (force) {
        setToast({
          message: tr(
            lang,
            'Noticias y recursos de Maxroll D4 actualizados.',
            'Maxroll D4 news & resources updated.'
          ),
          changes: [],
        });
      }
    } catch (err: any) {
      if (seq !== syncSeqRef.current) return;
      const msg = err?.message || tr(lang, 'Error al cargar Maxroll D4', 'Error loading Maxroll D4');
      setOfflineError(msg);
      setToast({ message: msg, changes: [], isError: true });
    } finally {
      if (seq === syncSeqRef.current) setSyncing(false);
    }
  }, []);

  // Bootstrap categories & user preferences
  useEffect(() => {
    let mounted = true;
    let prewarmTimer: ReturnType<typeof setTimeout> | null = null;
    (async () => {
      const [cats, savedPrefs] = await Promise.all([
        window.d4Api.getCategories(),
        window.d4Api.getPreferences(),
      ]);
      if (!mounted) return;
      setCategories(cats);
      setPrefs(savedPrefs);
      const restored = initialSessionRef.current!;
      if (restored.activeTab.kind === 'bossloot') {
        loadAndCheckBossLootTab(savedPrefs.language, false, true);
      } else if (restored.activeTab.kind === 'farming') {
        // Local checklist tab: no remote fetch needed immediately
      } else if (restored.activeTab.kind === 'hub') {
        loadAndCheckHubTab(savedPrefs.language, false, true);
      } else if (restored.activeTab.kind === 'build') {
        const targetTabId = restored.activeTab.tabId;
        const bTab = restored.openBuilds.find((b) => b.id === targetTabId);
        if (bTab) {
          loadAndCheckBuildTab(bTab, savedPrefs.language, false, true);
        } else {
          loadAndCheckTierTab('endgame', savedPrefs.language, false, true);
        }
      } else {
        loadAndCheckTierTab(restored.activeTab.category, savedPrefs.language, false, true);
      }
      // Defer background boss loot prewarm so initial render and slow CPUs have zero contention
      prewarmTimer = setTimeout(() => {
        if (!mounted || restored.activeTab.kind === 'bossloot') return;
        window.d4Api.syncBossLoot(savedPrefs.language, false).then((res) => {
          if (mounted && res?.data) {
            setBossLootMap((prev) => ({ ...prev, [savedPrefs.language]: res.data }));
          }
        }).catch(() => {});
      }, 2500);
    })();
    return () => {
      mounted = false;
      if (prewarmTimer) clearTimeout(prewarmTimer);
    };
  }, [loadAndCheckTierTab, loadAndCheckBuildTab, loadAndCheckBossLootTab, loadAndCheckHubTab]);

  const handleSelectTierTab = (category: TierCategoryKey) => {
    setTabVisitSeq((n) => n + 1);
    setBossLootSearchQuery('');
    setActiveTab({ kind: 'tier', category });
    loadAndCheckTierTab(category, prefs.language, false, prefs.autoCheckOnTabChange);
  };

  const handleSelectBossLootTab = (prefillSearch?: string) => {
    setTabVisitSeq((n) => n + 1);
    setBossLootSearchQuery(prefillSearch ?? '');
    setActiveTab({ kind: 'bossloot' });
    loadAndCheckBossLootTab(prefs.language, false, prefs.autoCheckOnTabChange);
  };

  const handleSelectFarmingTab = () => {
    setTabVisitSeq((n) => n + 1);
    setBossLootSearchQuery('');
    setActiveTab({ kind: 'farming' });
  };

  const handleSetGearStatus = useCallback(
    (
      itemKey: string,
      legacyGearKey: string,
      status: FarmItemStatus,
      buildMeta: Omit<TrackedBuildVariantMeta, 'updatedAt'>
    ) => {
      setFarmingTracker((prev) => setGearItemStatus(prev, itemKey, legacyGearKey, status, buildMeta));
    },
    []
  );

  const handleToggleBuildGearTask = useCallback(
    (
      build: BuildDetailData,
      variantIdx: number,
      variantName: string,
      allVariantItems: ResolvedGearItem[],
      item: ResolvedGearItem
    ) => {
      setFarmingTracker((prev) => {
        const res = toggleBuildGearTask(
          prev,
          build,
          variantIdx,
          variantName,
          allVariantItems,
          item,
          prefsRef.current.language
        );
        return res.next;
      });
    },
    []
  );

  const handleAddPendingBuildGear = useCallback(
    (
      build: BuildDetailData,
      variantIdx: number,
      variantName: string,
      items: ResolvedGearItem[]
    ) => {
      let addedCount = 0;
      setFarmingTracker((prev) => {
        const res = addPendingBuildGearToTasks(
          prev,
          build,
          variantIdx,
          variantName,
          items,
          prefsRef.current.language
        );
        addedCount = res.addedCount;
        return res.next;
      });
      setTimeout(() => {
        const curLang = prefsRef.current.language;
        setToast({
          message:
            addedCount > 0
              ? tr(
                  curLang,
                  `Añadidas ${addedCount} piezas pendientes de ${variantName} a tu Lista de Farmeo.`,
                  `Added ${addedCount} pending items from ${variantName} to your Farming Checklist.`
                )
              : tr(
                  curLang,
                  `Todas las piezas pendientes de ${variantName} ya estaban en tu Lista de Farmeo.`,
                  `All pending items from ${variantName} were already in your Farming Checklist.`
                ),
          changes: [],
        });
      }, 0);
    },
    []
  );

  const handleToggleBossLootTask = useCallback((boss: BossLootEntry, item: BossLootItem) => {
    setFarmingTracker((prev) => toggleBossLootTask(prev, boss, item, prefsRef.current.language).next);
  }, []);

  const handleSetBossItemStatus = useCallback((itemNid: number, status: FarmItemStatus) => {
    setFarmingTracker((prev) => setBossItemStatusByNid(prev, itemNid, status));
  }, []);

  const handleSetTaskStatus = useCallback((taskId: string, status: FarmItemStatus) => {
    setFarmingTracker((prev) => setTaskStatus(prev, taskId, status));
  }, []);

  const handleAddCustomTask = useCallback(
    (input: { title: string; category: FarmTaskCategory; source?: string; notes?: string }) => {
      setFarmingTracker((prev) => addCustomFarmingTask(prev, input));
    },
    []
  );

  const handleRemoveTask = useCallback((taskId: string) => {
    setFarmingTracker((prev) => removeFarmingTask(prev, taskId));
  }, []);

  const handleClearCompletedTasks = useCallback((onlyMaxed = false) => {
    setFarmingTracker((prev) => clearCompletedFarmingTasks(prev, onlyMaxed));
  }, []);

  const handleResetBuildVariant = useCallback((slug: string, variantIdx: number) => {
    setFarmingTracker((prev) => resetBuildVariantTracking(prev, slug, variantIdx));
  }, []);

  const handleOpenBuildFromRef = useCallback(
    (ref: { slug: string; url: string; title: string; classSlug: string }) => {
      if (!ref.url) return;
      const existing = openBuildsRef.current.find((b) => b.url === ref.url || b.slug === ref.slug);
      const tab: OpenBuildTab = existing || {
        id: ref.slug,
        name: ref.title,
        url: ref.url,
        slug: ref.slug,
        classSlug: ref.classSlug,
      };
      if (!existing) {
        setOpenBuilds((prev) => [...prev.slice(-5), tab]);
      }
      setActiveTab({ kind: 'build', tabId: tab.id });
      const curPrefs = prefsRef.current;
      loadAndCheckBuildTab(tab, curPrefs.language, false, curPrefs.autoCheckOnTabChange);
    },
    [loadAndCheckBuildTab]
  );

  const handleSelectHubTab = () => {
    setTabVisitSeq((n) => n + 1);
    setBossLootSearchQuery('');
    setActiveTab({ kind: 'hub' });
    loadAndCheckHubTab(prefs.language, false, prefs.autoCheckOnTabChange);
  };

  const handleSelectBuildTab = (tab: OpenBuildTab) => {
    setActiveTab({ kind: 'build', tabId: tab.id });
    loadAndCheckBuildTab(tab, prefs.language, false, prefs.autoCheckOnTabChange);
  };

  const handleOpenBuildFromTier = useCallback(
    (item: TierBuildItem) => {
      if (!item.link) return;
      const existing = openBuildsRef.current.find((b) => b.url === item.link);
      const tab: OpenBuildTab = existing || {
        id: item.slug || item.id,
        name: item.name,
        url: item.link,
        slug: item.slug || item.id,
        classSlug: item.classSlug,
      };
      if (!existing) {
        setOpenBuilds((prev) => [...prev.slice(-5), tab]);
      }
      setActiveTab({ kind: 'build', tabId: tab.id });
      const curPrefs = prefsRef.current;
      loadAndCheckBuildTab(tab, curPrefs.language, false, curPrefs.autoCheckOnTabChange);
    },
    [loadAndCheckBuildTab]
  );

  const handleCloseBuildTab = (tabId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setOpenBuilds((prev) => prev.filter((b) => b.id !== tabId));
    if (activeTab.kind === 'build' && activeTab.tabId === tabId) {
      handleSelectTierTab('endgame');
    }
  };

  const handleManualRefresh = () => {
    if (activeTab.kind === 'tier') {
      loadAndCheckTierTab(activeTab.category, prefs.language, true, true);
    } else if (activeTab.kind === 'bossloot') {
      loadAndCheckBossLootTab(prefs.language, true, true);
    } else if (activeTab.kind === 'farming') {
      setToast({
        message: tr(
          prefs.language,
          'Lista de Farmeo guardada localmente al instante.',
          'Farming Checklist is saved locally in real time.'
        ),
        changes: [],
      });
    } else if (activeTab.kind === 'hub') {
      loadAndCheckHubTab(prefs.language, true, true);
    } else {
      const tab = openBuilds.find((b) => b.id === activeTab.tabId);
      if (tab) loadAndCheckBuildTab(tab, prefs.language, true, true);
    }
  };

  const handleToggleFavorite = useCallback(async (slug: string) => {
    const curFavs = prefsRef.current.favorites;
    const exists = curFavs.includes(slug);
    const nextFavs = exists ? curFavs.filter((f) => f !== slug) : [...curFavs, slug];
    const updated = await window.d4Api.savePreferences({ favorites: nextFavs });
    setPrefs(updated);
  }, []);

  const handleToggleAutoCheck = async () => {
    const updated = await window.d4Api.savePreferences({
      autoCheckOnTabChange: !prefs.autoCheckOnTabChange,
    });
    setPrefs(updated);
  };

  const handleChangeLanguage = async (lang: GameLanguage) => {
    if (lang === prefs.language) return;
    const updated = await window.d4Api.savePreferences({ language: lang });
    setPrefs(updated);
    if (activeTab.kind === 'tier') {
      loadAndCheckTierTab(activeTab.category, lang, false, true);
    } else if (activeTab.kind === 'build') {
      const tab = openBuilds.find((b) => b.id === activeTab.tabId);
      if (tab) loadAndCheckBuildTab(tab, lang, false, true);
    } else if (activeTab.kind === 'bossloot') {
      loadAndCheckBossLootTab(lang, false, true);
    } else if (activeTab.kind === 'hub') {
      loadAndCheckHubTab(lang, false, true);
    }
  };

  const handleClearCache = async () => {
    await window.d4Api.clearCache();
    setTierDataMap({});
    setBuildDataMap({});
    setBossLootMap({});
    setHubDataMap({});
    setToast({
      message: tr(
        prefs.language,
        'Caché local borrada. Recargando pestaña actual...',
        'Local cache cleared. Reloading current tab...'
      ),
      changes: [],
    });
    handleManualRefresh();
  };

  const handleCheckForUpdates = async () => {
    setUpdateDismissed(false);
    if (updateState.status === 'downloading' || updateState.status === 'downloaded') {
      return;
    }
    await window.d4Api.checkForUpdates(true);
  };

  const activeCategoryMeta =
    activeTab.kind === 'tier'
      ? categories.find((c) => c.key === activeTab.category) || categories[0]
      : null;

  const activeBuildTab =
    activeTab.kind === 'build'
      ? openBuilds.find((b) => b.id === activeTab.tabId) || null
      : null;

  const activeBuildData = activeBuildTab
    ? buildDataMap[`${activeBuildTab.slug}_${prefs.language}`] || null
    : null;

  const lang = prefs.language;

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="brand">
          <div className="brand-emblem">
            <img src={appLogo} alt="Sanctuary Codex" className="brand-logo-img" />
          </div>
          <div>
            <div className="brand-title">SANCTUARY CODEX</div>
            <div className="brand-subtitle">
              {tr(
                lang,
                'Diablo 4 Builds, Tierlists & Target Farming · Mirror vivo de Maxroll.gg',
                'Diablo 4 Builds, Tierlists & Target Farming · Live Maxroll.gg Mirror'
              )}
            </div>
          </div>
        </div>

        <div className="topbar-controls">
          <SyncStatusPill
            syncing={syncing}
            lastCheckedAt={lastCheckedAt}
            offlineError={offlineError}
            lang={lang}
          />

          <button
            className={`toggle-chip ${prefs.autoCheckOnTabChange ? 'active' : ''}`}
            onClick={handleToggleAutoCheck}
            title={tr(
              lang,
              'Revisa automáticamente si hay cambios en Maxroll cada vez que cambias de pestaña',
              'Automatically check Maxroll for updates whenever you switch tabs'
            )}
          >
            <Radio size={13} />
            <span>
              {tr(lang, 'Auto-sync pestañas:', 'Auto-sync tabs:')} {prefs.autoCheckOnTabChange ? 'ON' : 'OFF'}
            </span>
          </button>

          <div
            className="lang-switch"
            title={tr(
              lang,
              'Idioma de interfaz, objetos, aspectos y habilidades de Diablo 4',
              'UI, items, aspects, and skills language for Diablo 4'
            )}
          >
            <button
              className={prefs.language === 'eses' ? 'active' : ''}
              onClick={() => handleChangeLanguage('eses')}
            >
              ES
            </button>
            <button
              className={prefs.language === 'enus' ? 'active' : ''}
              onClick={() => handleChangeLanguage('enus')}
            >
              EN
            </button>
          </div>

          <button className="btn btn-gold" onClick={handleManualRefresh} disabled={syncing}>
            <RefreshCw size={14} className={syncing ? 'spin' : ''} />
            {tr(lang, 'Actualizar', 'Refresh')}
          </button>

          <button
            className={`btn ${
              updateState.status === 'available' ||
              updateState.status === 'downloaded' ||
              updateState.status === 'downloading'
                ? 'btn-gold'
                : 'btn-ghost'
            }`}
            onClick={handleCheckForUpdates}
            disabled={updateState.status === 'checking'}
            title={tr(
              lang,
              'Comprobar o ver progreso de actualización en GitHub Releases',
              'Check or view update progress on GitHub Releases'
            )}
          >
            <Download size={13} />
            <span>
              {updateState.status === 'checking'
                ? tr(lang, 'Buscando...', 'Checking...')
                : updateState.status === 'downloading'
                  ? `${tr(lang, 'Actualizando', 'Updating')} ${updateState.progress ?? 0}%`
                  : updateState.status === 'downloaded'
                    ? `✓ v${updateState.availableVersion} ${tr(lang, 'lista', 'ready')}`
                    : updateState.status === 'available'
                      ? `v${updateState.availableVersion}`
                      : `v${updateState.currentVersion}`}
            </span>
          </button>

          <button
            className="btn btn-ghost"
            onClick={handleClearCache}
            disabled={syncing}
            title={tr(lang, 'Vaciar caché local y volver a descargar', 'Clear local cache and re-download')}
          >
            <Trash2 size={14} />
          </button>
        </div>
      </header>

      <nav className="tabs-bar">
        {categories.map((cat) => {
          const isActive = activeTab.kind === 'tier' && activeTab.category === cat.key;
          const catLabel = TIER_CATEGORY_LABELS_BY_LANG[lang]?.[cat.key]?.label || cat.label;
          return (
            <button
              key={cat.key}
              className={`tab-btn ${isActive ? 'active' : ''}`}
              onClick={() => handleSelectTierTab(cat.key)}
            >
              {catLabel}
            </button>
          );
        })}

        <div className="tab-divider" />

        <button
          className={`tab-btn ${activeTab.kind === 'bossloot' ? 'active' : ''}`}
          onClick={() => handleSelectBossLootTab()}
        >
          <Skull size={14} />
          {tr(lang, 'Jefes & Target Farming', 'Bosses & Target Farming')}
        </button>

        <button
          className={`tab-btn ${activeTab.kind === 'farming' ? 'active' : ''}`}
          onClick={handleSelectFarmingTab}
        >
          <ClipboardList size={14} />
          {tr(lang, 'Lista de Farmeo', 'Farming Checklist')}
          {pendingFarmCount > 0 && <span className="tab-count-badge">{pendingFarmCount}</span>}
        </button>

        <button
          className={`tab-btn ${activeTab.kind === 'hub' ? 'active' : ''}`}
          onClick={handleSelectHubTab}
        >
          <Newspaper size={14} />
          {tr(lang, 'Noticias & Recursos', 'News & Resources')}
        </button>

        {openBuilds.length > 0 && <div className="tab-divider" />}

        {openBuilds.map((tab) => {
          const isActive = activeTab.kind === 'build' && activeTab.tabId === tab.id;
          const loadedTitle = buildDataMap[`${tab.slug}_${lang}`]?.title;
          const tabLabel = loadedTitle ? loadedTitle.replace(/^(Guía\s+(?:Endgame|Leveling)\s*·\s*)/i, '') : tab.name;
          return (
            <div
              key={tab.id}
              role="button"
              tabIndex={0}
              className={`tab-btn build-tab ${isActive ? 'active' : ''}`}
              onClick={() => handleSelectBuildTab(tab)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  handleSelectBuildTab(tab);
                }
              }}
              title={tabLabel}
            >
              <span className="build-tab-name">{tabLabel}</span>
              <button
                className="tab-close"
                onClick={(e) => handleCloseBuildTab(tab.id, e)}
                aria-label={tr(lang, 'Cerrar pestaña', 'Close tab')}
              >
                <X size={13} />
              </button>
            </div>
          );
        })}
      </nav>

      <main className="main-content">
        {toast && (
          <SyncToast
            message={toast.message}
            changes={toast.changes}
            isError={toast.isError}
            lang={lang}
            onDismiss={() => setToast(null)}
          />
        )}

        {activeTab.kind === 'tier' && activeCategoryMeta && (
          <TierListView
            key={`${activeTab.category}-${tabVisitSeq}`}
            meta={activeCategoryMeta}
            data={tierDataMap[`${activeTab.category}_${prefs.language}`] || null}
            loading={syncing}
            favorites={prefs.favorites}
            lang={lang}
            onSelectBuild={handleOpenBuildFromTier}
            onToggleFavorite={handleToggleFavorite}
            onOpenExternal={(url) => window.d4Api.openExternal(url)}
          />
        )}

        {activeTab.kind === 'bossloot' && (
          <BossLootView
            key={`bossloot-${tabVisitSeq}`}
            data={bossLootMap[prefs.language] || null}
            loading={syncing}
            initialSearch={bossLootSearchQuery}
            farmingTracker={farmingTracker}
            lang={lang}
            onToggleBossTask={handleToggleBossLootTask}
            onSetBossItemStatus={handleSetBossItemStatus}
            onOpenExternal={(url) => window.d4Api.openExternal(url)}
          />
        )}

        {activeTab.kind === 'farming' && (
          <FarmingChecklistView
            tracker={farmingTracker}
            lang={lang}
            onSetTaskStatus={handleSetTaskStatus}
            onAddCustomTask={handleAddCustomTask}
            onRemoveTask={handleRemoveTask}
            onClearCompleted={handleClearCompletedTasks}
            onResetBuildVariant={handleResetBuildVariant}
            onOpenBuildRef={handleOpenBuildFromRef}
            onFindFarmSource={(q) => handleSelectBossLootTab(q)}
          />
        )}

        {activeTab.kind === 'hub' && (
          <HubResourcesView
            data={hubDataMap[prefs.language] || null}
            loading={syncing}
            lang={lang}
            onOpenExternal={(url) => window.d4Api.openExternal(url)}
            onGoToBossLoot={() => handleSelectBossLootTab('')}
          />
        )}

        {activeTab.kind === 'build' && activeBuildTab && (
          <BuildDetailView
            key={activeBuildTab.id}
            buildNameFallback={activeBuildTab.name}
            data={activeBuildData}
            loading={syncing}
            isFavorite={prefs.favorites.includes(activeBuildTab.slug)}
            farmingTracker={farmingTracker}
            lang={lang}
            onBack={() => handleSelectTierTab('endgame')}
            onToggleFavorite={handleToggleFavorite}
            onOpenExternal={(url) => window.d4Api.openExternal(url)}
            onFindFarmSource={(itemName) => handleSelectBossLootTab(itemName)}
            onSetGearStatus={handleSetGearStatus}
            onToggleBuildGearTask={handleToggleBuildGearTask}
            onAddPendingBuildGear={handleAddPendingBuildGear}
            onGoToFarmingList={handleSelectFarmingTab}
          />
        )}
      </main>
      <UpdateModal
        state={updateState}
        dismissed={updateDismissed}
        lang={lang}
        onDownload={() => void window.d4Api.downloadUpdate()}
        onInstall={() => void window.d4Api.installUpdate()}
        onDismiss={() => {
          if (updateState.availableVersion) {
            dismissedVersionRef.current = updateState.availableVersion;
          }
          setUpdateDismissed(true);
        }}
        onOpenRelease={(url) => void window.d4Api.openExternal(url)}
      />
    </div>
  );
};

export default App;
