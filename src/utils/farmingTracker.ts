import {
  BossLootEntry,
  BossLootItem,
  BuildDetailData,
  FarmItemStatus,
  FarmTaskCategory,
  FarmingTask,
  FarmingTrackerState,
  GameLanguage,
  ResolvedGearItem,
  TrackedBuildVariantMeta,
} from '../types/maxroll';

const STORAGE_KEY = 'sc_farming_tracker_v1';

const VALID_STATUSES = new Set<FarmItemStatus>(['pending', 'obtained', 'maxed']);
const VALID_CATEGORIES = new Set<FarmTaskCategory>([
  'gear',
  'boss',
  'glyph',
  'crafting',
  'materials',
  'custom',
]);

const STATUS_RANK: Record<FarmItemStatus, number> = {
  pending: 0,
  obtained: 1,
  maxed: 2,
};

function higherStatus(a: FarmItemStatus, b: FarmItemStatus): FarmItemStatus {
  return STATUS_RANK[b] > STATUS_RANK[a] ? b : a;
}

/** Legacy per-variant slot key kept for migration/backwards compatibility */
export function makeGearKey(slug: string, variantIdx: number, slotId: string): string {
  return `${slug}::${variantIdx}::${slotId}`;
}

/**
 * Stable item identity key shared across ALL progression variants (Starter, Midgame, Endgame, Push)
 * of the same build:
 * - Uniques / Mythics / Sets: identified by official itemNid or itemId (same item in any variant/slot).
 * - Legendaries / Rares: identified by slotId + official aspect nid/key (or base itemId if no aspect).
 */
export function makeBuildItemKey(slug: string, item: ResolvedGearItem): string {
  if (item.rarity === 'mythic' || item.rarity === 'unique' || item.rarity === 'set') {
    const idPart =
      item.itemNid !== undefined
        ? `nid:${item.itemNid}`
        : item.itemId
          ? `id:${item.itemId}`
          : `name:${item.name.trim().toLowerCase()}`;
    return `bitem::${slug}::${idPart}`;
  }
  const aspPart =
    item.aspect?.nid !== undefined
      ? `asp:${item.aspect.nid}`
      : item.aspect?.key
        ? `aspk:${item.aspect.key}`
        : item.itemId
          ? `id:${item.itemId}`
          : `name:${item.name.trim().toLowerCase()}`;
  return `bitem::${slug}::slot:${item.slotId}::${aspPart}`;
}

/** Global unique/mythic status key by Blizzard itemNid (syncs Boss Loot, Farming Checklist & builds) */
export function makeUniqueNidKey(itemNid: number): string {
  return `unid::${itemNid}`;
}

export function extractNidFromKey(key: string): number | null {
  const m = /(?:^unid::|::nid:)(\d+)$/.exec(key);
  return m ? Number(m[1]) : null;
}

export function makeBuildVariantKey(slug: string, variantIdx: number): string {
  return `${slug}::${variantIdx}`;
}

export function getUniqueStatusByNid(
  state: FarmingTrackerState,
  itemNid: number
): FarmItemStatus {
  let best: FarmItemStatus = state.gearStatuses[makeUniqueNidKey(itemNid)] || 'pending';
  const suffix = `::nid:${itemNid}`;
  for (const [k, st] of Object.entries(state.gearStatuses)) {
    if (k.endsWith(suffix)) {
      best = higherStatus(best, st);
    }
  }
  for (const t of state.tasks) {
    if (t.itemNid === itemNid) {
      best = higherStatus(best, t.status);
    }
  }
  return best;
}

export function getGearItemStatus(
  state: FarmingTrackerState,
  slug: string,
  variantIdx: number,
  item: ResolvedGearItem
): FarmItemStatus {
  const itemKey = makeBuildItemKey(slug, item);
  const direct = state.gearStatuses[itemKey];
  if (direct) return direct;

  // Check if this unique/mythic was already marked in Boss Loot / Farming List by itemNid
  if (
    item.itemNid !== undefined &&
    (item.rarity === 'mythic' || item.rarity === 'unique' || item.rarity === 'set')
  ) {
    const byNid = state.gearStatuses[makeUniqueNidKey(item.itemNid)];
    if (byNid) return byNid;
  }

  // Fallback for legacy per-variant key before migration completes
  const legacyKey = makeGearKey(slug, variantIdx, item.slotId);
  return state.gearStatuses[legacyKey] || 'pending';
}

export function isGearItemInFarmList(
  state: FarmingTrackerState,
  slug: string,
  variantIdx: number,
  item: ResolvedGearItem
): boolean {
  const itemKey = makeBuildItemKey(slug, item);
  const legacyKey = makeGearKey(slug, variantIdx, item.slotId);
  return state.tasks.some(
    (t) =>
      t.id === `gear::${itemKey}` ||
      t.id === `gear::${legacyKey}` ||
      t.buildRef?.itemKey === itemKey ||
      t.buildRef?.gearKey === legacyKey ||
      (item.itemNid !== undefined && t.id === `boss::${item.itemNid}`)
  );
}

/**
 * Automatically migrates any legacy per-variant gear keys (`slug::variantIdx::slotId`)
 * and legacy build tasks into shared `bitem::slug::...` keys so previously marked items
 * immediately show up across Starter, Midgame, Endgame, Push, Boss Loot & Farming Checklist.
 * Returns the exact same state reference when nothing needs migration.
 */
export function migrateBuildLegacyStatuses(
  state: FarmingTrackerState,
  build: BuildDetailData
): FarmingTrackerState {
  if (!build?.slug || !Array.isArray(build.variants) || build.variants.length === 0) {
    return state;
  }

  let changed = false;
  const nextGearStatuses = { ...state.gearStatuses };
  const nextTrackedBuilds = { ...state.trackedBuilds };
  const legacyToItemKey = new Map<string, { itemKey: string; itemNid?: number; isUniqueLike: boolean }>();

  for (let vIdx = 0; vIdx < build.variants.length; vIdx++) {
    const variant = build.variants[vIdx];
    const allItems = [...variant.gear, ...variant.talisman];
    const vItemKeys: string[] = [];

    for (const item of allItems) {
      const itemKey = makeBuildItemKey(build.slug, item);
      vItemKeys.push(itemKey);
      const legacyKey = makeGearKey(build.slug, vIdx, item.slotId);
      const isUniqueLike =
        item.rarity === 'mythic' || item.rarity === 'unique' || item.rarity === 'set';

      legacyToItemKey.set(legacyKey, { itemKey, itemNid: item.itemNid, isUniqueLike });

      const legacyStatus = nextGearStatuses[legacyKey];
      if (legacyStatus) {
        const merged = higherStatus(nextGearStatuses[itemKey] || 'pending', legacyStatus);
        nextGearStatuses[itemKey] = merged;
        if (isUniqueLike && item.itemNid !== undefined) {
          const nidKey = makeUniqueNidKey(item.itemNid);
          nextGearStatuses[nidKey] = higherStatus(nextGearStatuses[nidKey] || 'pending', merged);
        }
        delete nextGearStatuses[legacyKey];
        changed = true;
      } else if (isUniqueLike && item.itemNid !== undefined) {
        // Also mirror existing build unique status into unid::<nid> so Boss Loot shows it immediately
        const curBuildSt = nextGearStatuses[itemKey];
        const nidKey = makeUniqueNidKey(item.itemNid);
        const curNidSt = nextGearStatuses[nidKey];
        if (curBuildSt && !curNidSt) {
          nextGearStatuses[nidKey] = curBuildSt;
          changed = true;
        }
      }
    }

    // Ensure trackedBuilds metadata has up-to-date itemKeys for accurate cross-variant progress bars
    const vKey = makeBuildVariantKey(build.slug, vIdx);
    const existingMeta = nextTrackedBuilds[vKey];
    if (existingMeta) {
      const prevLen = existingMeta.itemKeys?.length || 0;
      const sameKeys =
        prevLen === vItemKeys.length &&
        vItemKeys.every((k, idx) => existingMeta.itemKeys![idx] === k);
      if (!sameKeys || existingMeta.totalSlots !== allItems.length) {
        nextTrackedBuilds[vKey] = {
          ...existingMeta,
          totalSlots: allItems.length,
          itemKeys: vItemKeys,
        };
        changed = true;
      }
    }
  }

  // Upgrade any existing tasks for this build that still lack itemKey or hold stale status
  const seenItemTaskIds = new Set<string>();
  const nextTasks: FarmingTask[] = [];
  for (const task of state.tasks) {
    let t = task;
    if (t.buildRef && t.buildRef.slug === build.slug) {
      const mapped = legacyToItemKey.get(t.buildRef.gearKey);
      if (mapped && !t.buildRef.itemKey) {
        const syncedStatus = higherStatus(t.status, nextGearStatuses[mapped.itemKey] || 'pending');
        if (syncedStatus !== 'pending' && nextGearStatuses[mapped.itemKey] !== syncedStatus) {
          nextGearStatuses[mapped.itemKey] = syncedStatus;
        }
        t = {
          ...t,
          id: `gear::${mapped.itemKey}`,
          status: syncedStatus,
          itemNid: t.itemNid ?? mapped.itemNid,
          buildRef: {
            ...t.buildRef,
            itemKey: mapped.itemKey,
          },
        };
        changed = true;
      } else if (t.buildRef.itemKey) {
        const liveStatus = nextGearStatuses[t.buildRef.itemKey];
        if (liveStatus && liveStatus !== t.status) {
          t = { ...t, status: liveStatus };
          changed = true;
        }
      }

      if (seenItemTaskIds.has(t.id)) {
        changed = true;
        continue; // Deduplicate tasks that pointed to the same item across two variants
      }
      seenItemTaskIds.add(t.id);
    }
    nextTasks.push(t);
  }

  if (!changed) return state;

  return {
    tasks: nextTasks,
    gearStatuses: nextGearStatuses,
    trackedBuilds: nextTrackedBuilds,
  };
}

export function loadFarmingTrackerState(): FarmingTrackerState {
  const empty: FarmingTrackerState = {
    tasks: [],
    gearStatuses: {},
    trackedBuilds: {},
  };
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return empty;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return empty;

    const tasks: FarmingTask[] = Array.isArray(parsed.tasks)
      ? parsed.tasks
          .filter(
            (t: any) =>
              t &&
              typeof t.id === 'string' &&
              typeof t.title === 'string' &&
              VALID_STATUSES.has(t.status) &&
              VALID_CATEGORIES.has(t.category)
          )
          .slice(0, 400)
      : [];

    const gearStatuses: Record<string, FarmItemStatus> = {};
    if (parsed.gearStatuses && typeof parsed.gearStatuses === 'object') {
      for (const [k, v] of Object.entries(parsed.gearStatuses)) {
        if (typeof k === 'string' && VALID_STATUSES.has(v as FarmItemStatus) && v !== 'pending') {
          gearStatuses[k] = v as FarmItemStatus;
        }
      }
    }

    const trackedBuilds: Record<string, TrackedBuildVariantMeta> = {};
    if (parsed.trackedBuilds && typeof parsed.trackedBuilds === 'object') {
      for (const [k, v] of Object.entries(parsed.trackedBuilds)) {
        const meta = v as any;
        if (
          typeof k === 'string' &&
          meta &&
          typeof meta.slug === 'string' &&
          typeof meta.url === 'string' &&
          typeof meta.title === 'string' &&
          typeof meta.variantIdx === 'number'
        ) {
          trackedBuilds[k] = {
            slug: meta.slug,
            url: meta.url,
            title: meta.title,
            classSlug: typeof meta.classSlug === 'string' ? meta.classSlug : '',
            variantIdx: meta.variantIdx,
            variantName: typeof meta.variantName === 'string' ? meta.variantName : '',
            totalSlots: typeof meta.totalSlots === 'number' ? meta.totalSlots : 0,
            itemKeys: Array.isArray(meta.itemKeys)
              ? meta.itemKeys.filter((x: unknown): x is string => typeof x === 'string')
              : undefined,
            updatedAt: typeof meta.updatedAt === 'number' ? meta.updatedAt : Date.now(),
          };
        }
      }
    }

    return { tasks, gearStatuses, trackedBuilds };
  } catch {
    return empty;
  }
}

export function saveFarmingTrackerState(state: FarmingTrackerState): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors
  }
}

export function getBuildVariantCounts(
  state: FarmingTrackerState,
  slug: string,
  variantIdx: number,
  explicitItemKeys?: string[]
): { obtained: number; maxed: number; total: number } {
  const meta = state.trackedBuilds[makeBuildVariantKey(slug, variantIdx)];
  const itemKeys = explicitItemKeys && explicitItemKeys.length > 0 ? explicitItemKeys : meta?.itemKeys;

  let obtained = 0;
  let maxed = 0;

  if (itemKeys && itemKeys.length > 0) {
    for (const k of itemKeys) {
      const nid = extractNidFromKey(k);
      const st =
        state.gearStatuses[k] ||
        (nid !== null ? state.gearStatuses[makeUniqueNidKey(nid)] : undefined) ||
        'pending';
      if (st === 'maxed') {
        maxed += 1;
        obtained += 1;
      } else if (st === 'obtained') {
        obtained += 1;
      }
    }
    return { obtained, maxed, total: itemKeys.length };
  }

  // Fallback for legacy entries saved before itemKeys existed
  const prefix = `${slug}::${variantIdx}::`;
  for (const [k, st] of Object.entries(state.gearStatuses)) {
    if (!k.startsWith(prefix)) continue;
    if (st === 'maxed') {
      maxed += 1;
      obtained += 1;
    } else if (st === 'obtained') {
      obtained += 1;
    }
  }
  return { obtained, maxed, total: meta?.totalSlots || 0 };
}

export function setGearItemStatus(
  state: FarmingTrackerState,
  itemKey: string,
  legacyGearKey: string,
  status: FarmItemStatus,
  buildMeta?: Omit<TrackedBuildVariantMeta, 'updatedAt'>
): FarmingTrackerState {
  const now = Date.now();
  const nextGearStatuses = { ...state.gearStatuses };
  if (legacyGearKey && legacyGearKey !== itemKey) {
    delete nextGearStatuses[legacyGearKey];
  }
  if (status === 'pending') {
    delete nextGearStatuses[itemKey];
  } else {
    nextGearStatuses[itemKey] = status;
  }

  // Sync unique/mythic itemNid status across Boss Loot & Farming Checklist tasks
  const nid = extractNidFromKey(itemKey);
  if (nid !== null) {
    const nidKey = makeUniqueNidKey(nid);
    if (status === 'pending') {
      delete nextGearStatuses[nidKey];
    } else {
      nextGearStatuses[nidKey] = status;
    }
  }

  const nextTrackedBuilds = { ...state.trackedBuilds };
  if (buildMeta) {
    const vKey = makeBuildVariantKey(buildMeta.slug, buildMeta.variantIdx);
    nextTrackedBuilds[vKey] = {
      ...buildMeta,
      updatedAt: now,
    };
  }

  const nextTasks = state.tasks.map((task) => {
    const matchesBuildItem =
      task.buildRef?.itemKey === itemKey ||
      task.buildRef?.gearKey === legacyGearKey ||
      task.buildRef?.gearKey === itemKey;
    const matchesBossNid = nid !== null && task.id === `boss::${nid}`;
    if (matchesBuildItem || matchesBossNid) {
      return { ...task, status, updatedAt: now };
    }
    return task;
  });

  return {
    tasks: nextTasks,
    gearStatuses: nextGearStatuses,
    trackedBuilds: nextTrackedBuilds,
  };
}

export function setBossItemStatusByNid(
  state: FarmingTrackerState,
  itemNid: number,
  status: FarmItemStatus
): FarmingTrackerState {
  const now = Date.now();
  const nextGearStatuses = { ...state.gearStatuses };
  const nidKey = makeUniqueNidKey(itemNid);
  const suffix = `::nid:${itemNid}`;

  if (status === 'pending') {
    delete nextGearStatuses[nidKey];
    for (const k of Object.keys(nextGearStatuses)) {
      if (k.endsWith(suffix)) delete nextGearStatuses[k];
    }
  } else {
    nextGearStatuses[nidKey] = status;
    for (const k of Object.keys(nextGearStatuses)) {
      if (k.endsWith(suffix)) nextGearStatuses[k] = status;
    }
  }

  const nextTasks = state.tasks.map((task) =>
    task.itemNid === itemNid ? { ...task, status, updatedAt: now } : task
  );

  return {
    ...state,
    tasks: nextTasks,
    gearStatuses: nextGearStatuses,
  };
}

export function setTaskStatus(
  state: FarmingTrackerState,
  taskId: string,
  status: FarmItemStatus
): FarmingTrackerState {
  const now = Date.now();
  let linkedItemKey: string | null = null;
  let linkedGearKey: string | null = null;
  let linkedItemNid: number | null = null;
  let linkedBuildRef: FarmingTask['buildRef'] | undefined;

  const nextTasks = state.tasks.map((task) => {
    if (task.id === taskId) {
      linkedItemKey = task.buildRef?.itemKey || null;
      linkedGearKey = task.buildRef?.gearKey || null;
      linkedItemNid = task.itemNid ?? (linkedItemKey ? extractNidFromKey(linkedItemKey) : null);
      linkedBuildRef = task.buildRef;
      return { ...task, status, updatedAt: now };
    }
    return task;
  });

  const primaryKey = linkedItemKey || linkedGearKey;
  if (!primaryKey && linkedItemNid === null) {
    return { ...state, tasks: nextTasks };
  }

  const nextGearStatuses = { ...state.gearStatuses };
  if (primaryKey) {
    if (linkedItemKey && linkedGearKey && linkedGearKey !== linkedItemKey) {
      delete nextGearStatuses[linkedGearKey];
    }
    if (status === 'pending') {
      delete nextGearStatuses[primaryKey];
    } else {
      nextGearStatuses[primaryKey] = status;
    }
  }

  if (linkedItemNid !== null) {
    const nidKey = makeUniqueNidKey(linkedItemNid);
    const suffix = `::nid:${linkedItemNid}`;
    if (status === 'pending') {
      delete nextGearStatuses[nidKey];
      for (const k of Object.keys(nextGearStatuses)) {
        if (k.endsWith(suffix)) delete nextGearStatuses[k];
      }
    } else {
      nextGearStatuses[nidKey] = status;
      for (const k of Object.keys(nextGearStatuses)) {
        if (k.endsWith(suffix)) nextGearStatuses[k] = status;
      }
    }
  }

  const nextTrackedBuilds = { ...state.trackedBuilds };
  if (linkedBuildRef) {
    const vKey = makeBuildVariantKey(linkedBuildRef.slug, linkedBuildRef.variantIdx);
    const existingMeta = nextTrackedBuilds[vKey];
    if (existingMeta) {
      nextTrackedBuilds[vKey] = { ...existingMeta, updatedAt: now };
    } else {
      nextTrackedBuilds[vKey] = {
        slug: linkedBuildRef.slug,
        url: linkedBuildRef.url,
        title: linkedBuildRef.title,
        classSlug: linkedBuildRef.classSlug,
        variantIdx: linkedBuildRef.variantIdx,
        variantName: linkedBuildRef.variantName,
        totalSlots: 0,
        updatedAt: now,
      };
    }
  }

  // Sync any other tasks referencing the same itemKey, gearKey, or itemNid
  const syncedTasks = nextTasks.map((t) => {
    const sameItem = linkedItemKey && t.buildRef?.itemKey === linkedItemKey;
    const sameGear = linkedGearKey && t.buildRef?.gearKey === linkedGearKey;
    const sameNid = linkedItemNid !== null && t.itemNid === linkedItemNid;
    return sameItem || sameGear || sameNid ? { ...t, status, updatedAt: now } : t;
  });

  return {
    tasks: syncedTasks,
    gearStatuses: nextGearStatuses,
    trackedBuilds: nextTrackedBuilds,
  };
}

export function toggleBuildGearTask(
  state: FarmingTrackerState,
  build: BuildDetailData,
  variantIdx: number,
  variantName: string,
  allVariantItems: ResolvedGearItem[],
  item: ResolvedGearItem,
  lang: GameLanguage = 'eses'
): { next: FarmingTrackerState; added: boolean } {
  const itemKey = makeBuildItemKey(build.slug, item);
  const legacyGearKey = makeGearKey(build.slug, variantIdx, item.slotId);
  const taskId = `gear::${itemKey}`;

  const existingTask = state.tasks.find(
    (t) =>
      t.id === taskId ||
      t.id === `gear::${legacyGearKey}` ||
      t.buildRef?.itemKey === itemKey
  );

  if (existingTask) {
    return {
      next: {
        ...state,
        tasks: state.tasks.filter((t) => t.id !== existingTask.id),
      },
      added: false,
    };
  }

  const now = Date.now();
  const currentStatus = getGearItemStatus(state, build.slug, variantIdx, item);
  const mwAffixes = [...item.explicits, ...item.tempered]
    .filter((a) => (a.masterworkCrits || 0) > 0)
    .map((a) => a.name || a.text);

  const newTask: FarmingTask = {
    id: taskId,
    title: item.name,
    category: 'gear',
    status: currentStatus,
    source: item.farmSources && item.farmSources.length > 0 ? item.farmSources.join(' · ') : undefined,
    notes:
      mwAffixes.length > 0
        ? `${lang === 'enus' ? 'Masterwork' : 'Maximizar'}: ${mwAffixes.slice(0, 2).join(', ')}`
        : undefined,
    iconUrl: item.iconUrl,
    rarity: item.rarity,
    slotName: item.slotName,
    itemNid: item.itemNid,
    buildRef: {
      slug: build.slug,
      url: build.url,
      title: build.title,
      classSlug: build.classSlug,
      variantIdx,
      variantName,
      slotId: item.slotId,
      gearKey: legacyGearKey,
      itemKey,
    },
    createdAt: now,
    updatedAt: now,
  };

  const vKey = makeBuildVariantKey(build.slug, variantIdx);
  const itemKeys = allVariantItems.map((g) => makeBuildItemKey(build.slug, g));
  const nextTrackedBuilds = {
    ...state.trackedBuilds,
    [vKey]: {
      slug: build.slug,
      url: build.url,
      title: build.title,
      classSlug: build.classSlug,
      variantIdx,
      variantName,
      totalSlots: allVariantItems.length,
      itemKeys,
      updatedAt: now,
    },
  };

  return {
    next: {
      ...state,
      tasks: [newTask, ...state.tasks],
      trackedBuilds: nextTrackedBuilds,
    },
    added: true,
  };
}

export function addPendingBuildGearToTasks(
  state: FarmingTrackerState,
  build: BuildDetailData,
  variantIdx: number,
  variantName: string,
  items: ResolvedGearItem[],
  lang: GameLanguage = 'eses'
): { next: FarmingTrackerState; addedCount: number } {
  const existingTaskKeys = new Set<string>();
  for (const t of state.tasks) {
    existingTaskKeys.add(t.id);
    if (t.buildRef?.itemKey) existingTaskKeys.add(`gear::${t.buildRef.itemKey}`);
    if (t.buildRef?.gearKey) existingTaskKeys.add(`gear::${t.buildRef.gearKey}`);
  }

  const now = Date.now();
  const additions: FarmingTask[] = [];
  const addedItemKeys = new Set<string>();

  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    const itemKey = makeBuildItemKey(build.slug, item);
    const legacyGearKey = makeGearKey(build.slug, variantIdx, item.slotId);
    const taskId = `gear::${itemKey}`;
    const currentStatus = getGearItemStatus(state, build.slug, variantIdx, item);
    if (
      currentStatus !== 'pending' ||
      existingTaskKeys.has(taskId) ||
      existingTaskKeys.has(`gear::${legacyGearKey}`) ||
      addedItemKeys.has(itemKey)
    ) {
      continue;
    }
    addedItemKeys.add(itemKey);

    const mwAffixes = [...item.explicits, ...item.tempered]
      .filter((a) => (a.masterworkCrits || 0) > 0)
      .map((a) => a.name || a.text);

    additions.push({
      id: taskId,
      title: item.name,
      category: 'gear',
      status: 'pending',
      source: item.farmSources && item.farmSources.length > 0 ? item.farmSources.join(' · ') : undefined,
      notes:
        mwAffixes.length > 0
          ? `${lang === 'enus' ? 'Masterwork' : 'Maximizar'}: ${mwAffixes.slice(0, 2).join(', ')}`
          : undefined,
      iconUrl: item.iconUrl,
      rarity: item.rarity,
      slotName: item.slotName,
      itemNid: item.itemNid,
      buildRef: {
        slug: build.slug,
        url: build.url,
        title: build.title,
        classSlug: build.classSlug,
        variantIdx,
        variantName,
        slotId: item.slotId,
        gearKey: legacyGearKey,
        itemKey,
      },
      createdAt: now - i,
      updatedAt: now,
    });
  }

  if (additions.length === 0) {
    return { next: state, addedCount: 0 };
  }

  const vKey = makeBuildVariantKey(build.slug, variantIdx);
  const itemKeys = items.map((g) => makeBuildItemKey(build.slug, g));
  return {
    next: {
      ...state,
      tasks: [...additions, ...state.tasks],
      trackedBuilds: {
        ...state.trackedBuilds,
        [vKey]: {
          slug: build.slug,
          url: build.url,
          title: build.title,
          classSlug: build.classSlug,
          variantIdx,
          variantName,
          totalSlots: items.length,
          itemKeys,
          updatedAt: now,
        },
      },
    },
    addedCount: additions.length,
  };
}

export function toggleBossLootTask(
  state: FarmingTrackerState,
  boss: BossLootEntry,
  item: BossLootItem,
  lang: GameLanguage = 'eses'
): { next: FarmingTrackerState; added: boolean } {
  const taskId = `boss::${item.nid}`;
  const exists = state.tasks.some((t) => t.id === taskId);
  if (exists) {
    return {
      next: {
        ...state,
        tasks: state.tasks.filter((t) => t.id !== taskId),
      },
      added: false,
    };
  }

  const now = Date.now();
  const sourceParts = [boss.name];
  if (boss.summonKey) sourceParts.push(`${lang === 'enus' ? 'Key' : 'Llave'}: ${boss.summonKey}`);

  const currentStatus = getUniqueStatusByNid(state, item.nid);

  const newTask: FarmingTask = {
    id: taskId,
    title: item.name,
    category: 'boss',
    status: currentStatus,
    source: sourceParts.join(' · '),
    notes: item.baseType || undefined,
    iconUrl: item.iconUrl,
    rarity: item.rarity,
    slotName:
      item.baseType ||
      (item.rarity === 'mythic'
        ? lang === 'enus'
          ? 'Mythic Unique'
          : 'Mítico Único'
        : lang === 'enus'
          ? 'Unique'
          : 'Único'),
    itemNid: item.nid,
    createdAt: now,
    updatedAt: now,
  };

  return {
    next: {
      ...state,
      tasks: [newTask, ...state.tasks],
    },
    added: true,
  };
}

export function addCustomFarmingTask(
  state: FarmingTrackerState,
  input: {
    title: string;
    category: FarmTaskCategory;
    source?: string;
    notes?: string;
  }
): FarmingTrackerState {
  const title = input.title.trim();
  if (!title) return state;
  const now = Date.now();
  const id = `custom::${now}::${Math.random().toString(36).slice(2, 7)}`;
  const newTask: FarmingTask = {
    id,
    title,
    category: input.category,
    status: 'pending',
    source: input.source?.trim() || undefined,
    notes: input.notes?.trim() || undefined,
    createdAt: now,
    updatedAt: now,
  };
  return {
    ...state,
    tasks: [newTask, ...state.tasks],
  };
}

export function removeFarmingTask(state: FarmingTrackerState, taskId: string): FarmingTrackerState {
  return {
    ...state,
    tasks: state.tasks.filter((t) => t.id !== taskId),
  };
}

export function clearCompletedFarmingTasks(
  state: FarmingTrackerState,
  onlyMaxed = false
): FarmingTrackerState {
  return {
    ...state,
    tasks: state.tasks.filter((t) =>
      onlyMaxed ? t.status !== 'maxed' : t.status === 'pending'
    ),
  };
}

export function resetBuildVariantTracking(
  state: FarmingTrackerState,
  slug: string,
  variantIdx: number
): FarmingTrackerState {
  const prefix = `${slug}::${variantIdx}::`;
  const vKey = makeBuildVariantKey(slug, variantIdx);
  const meta = state.trackedBuilds[vKey];
  const keysToClear = new Set<string>(meta?.itemKeys || []);

  const nextGearStatuses: Record<string, FarmItemStatus> = {};
  for (const [k, v] of Object.entries(state.gearStatuses)) {
    if (k.startsWith(prefix) || keysToClear.has(k)) continue;
    nextGearStatuses[k] = v;
  }
  const nextTrackedBuilds = { ...state.trackedBuilds };
  delete nextTrackedBuilds[vKey];

  const now = Date.now();
  const nextTasks = state.tasks.map((t) => {
    const matchLegacy = t.buildRef?.gearKey.startsWith(prefix);
    const matchItem = t.buildRef?.itemKey && keysToClear.has(t.buildRef.itemKey);
    return matchLegacy || matchItem ? { ...t, status: 'pending' as FarmItemStatus, updatedAt: now } : t;
  });

  return {
    tasks: nextTasks,
    gearStatuses: nextGearStatuses,
    trackedBuilds: nextTrackedBuilds,
  };
}
