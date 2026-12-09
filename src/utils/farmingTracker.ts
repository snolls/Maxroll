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

export function makeGearKey(slug: string, variantIdx: number, slotId: string): string {
  return `${slug}::${variantIdx}::${slotId}`;
}

export function makeBuildVariantKey(slug: string, variantIdx: number): string {
  return `${slug}::${variantIdx}`;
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
  slotIds?: string[]
): { obtained: number; maxed: number; total: number } {
  const prefix = `${slug}::${variantIdx}::`;
  let obtained = 0;
  let maxed = 0;

  if (slotIds && slotIds.length > 0) {
    for (const slotId of slotIds) {
      const st = state.gearStatuses[makeGearKey(slug, variantIdx, slotId)] || 'pending';
      if (st === 'maxed') {
        maxed += 1;
        obtained += 1;
      } else if (st === 'obtained') {
        obtained += 1;
      }
    }
    return { obtained, maxed, total: slotIds.length };
  }

  for (const [k, st] of Object.entries(state.gearStatuses)) {
    if (!k.startsWith(prefix)) continue;
    if (st === 'maxed') {
      maxed += 1;
      obtained += 1;
    } else if (st === 'obtained') {
      obtained += 1;
    }
  }
  const meta = state.trackedBuilds[makeBuildVariantKey(slug, variantIdx)];
  return { obtained, maxed, total: meta?.totalSlots || 0 };
}

export function setGearItemStatus(
  state: FarmingTrackerState,
  gearKey: string,
  status: FarmItemStatus,
  buildMeta?: Omit<TrackedBuildVariantMeta, 'updatedAt'>
): FarmingTrackerState {
  const now = Date.now();
  const nextGearStatuses = { ...state.gearStatuses };
  if (status === 'pending') {
    delete nextGearStatuses[gearKey];
  } else {
    nextGearStatuses[gearKey] = status;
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
    if (task.buildRef?.gearKey === gearKey) {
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

export function setTaskStatus(
  state: FarmingTrackerState,
  taskId: string,
  status: FarmItemStatus
): FarmingTrackerState {
  const now = Date.now();
  let linkedGearKey: string | null = null;
  let linkedBuildRef: FarmingTask['buildRef'] | undefined;

  const nextTasks = state.tasks.map((task) => {
    if (task.id === taskId) {
      linkedGearKey = task.buildRef?.gearKey || null;
      linkedBuildRef = task.buildRef;
      return { ...task, status, updatedAt: now };
    }
    return task;
  });

  if (!linkedGearKey) {
    return { ...state, tasks: nextTasks };
  }

  const nextGearStatuses = { ...state.gearStatuses };
  if (status === 'pending') {
    delete nextGearStatuses[linkedGearKey];
  } else {
    nextGearStatuses[linkedGearKey] = status;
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

  // Also sync any other tasks pointing to the exact same build gearKey
  const syncedTasks = nextTasks.map((t) =>
    t.buildRef?.gearKey === linkedGearKey ? { ...t, status, updatedAt: now } : t
  );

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
  totalSlots: number,
  item: ResolvedGearItem,
  lang: GameLanguage = 'eses'
): { next: FarmingTrackerState; added: boolean } {
  const gearKey = makeGearKey(build.slug, variantIdx, item.slotId);
  const taskId = `gear::${gearKey}`;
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
  const currentStatus = state.gearStatuses[gearKey] || 'pending';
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
      gearKey,
    },
    createdAt: now,
    updatedAt: now,
  };

  const vKey = makeBuildVariantKey(build.slug, variantIdx);
  const nextTrackedBuilds = {
    ...state.trackedBuilds,
    [vKey]: {
      slug: build.slug,
      url: build.url,
      title: build.title,
      classSlug: build.classSlug,
      variantIdx,
      variantName,
      totalSlots,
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
  const existingIds = new Set(state.tasks.map((t) => t.id));
  const now = Date.now();
  const additions: FarmingTask[] = [];

  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    const gearKey = makeGearKey(build.slug, variantIdx, item.slotId);
    const taskId = `gear::${gearKey}`;
    const currentStatus = state.gearStatuses[gearKey] || 'pending';
    if (currentStatus !== 'pending' || existingIds.has(taskId)) continue;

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
        gearKey,
      },
      createdAt: now - i,
      updatedAt: now,
    });
  }

  if (additions.length === 0) {
    return { next: state, addedCount: 0 };
  }

  const vKey = makeBuildVariantKey(build.slug, variantIdx);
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

  const newTask: FarmingTask = {
    id: taskId,
    title: item.name,
    category: 'boss',
    status: 'pending',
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
  const nextGearStatuses: Record<string, FarmItemStatus> = {};
  for (const [k, v] of Object.entries(state.gearStatuses)) {
    if (!k.startsWith(prefix)) nextGearStatuses[k] = v;
  }
  const nextTrackedBuilds = { ...state.trackedBuilds };
  delete nextTrackedBuilds[vKey];

  const now = Date.now();
  const nextTasks = state.tasks.map((t) =>
    t.buildRef?.gearKey.startsWith(prefix) ? { ...t, status: 'pending' as FarmItemStatus, updatedAt: now } : t
  );

  return {
    tasks: nextTasks,
    gearStatuses: nextGearStatuses,
    trackedBuilds: nextTrackedBuilds,
  };
}
