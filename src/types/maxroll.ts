export type TierCategoryKey =
  | 'endgame'
  | 'leveling'
  | 'push'
  | 'speedfarming'
  | 'bossing';

export type GameLanguage = 'eses' | 'enus';

export type TrendIndicator = 'isUp2' | 'isUp1' | 'isDown1' | 'isDown2' | 'isNew' | 'none';

export interface TierCategoryMeta {
  key: TierCategoryKey;
  label: string;
  shortLabel: string;
  slug: string;
  url: string;
  description: string;
}

export interface TierDefinition {
  name: string;
  subtitle: string;
}

export interface TierBuildItem {
  id: string;
  name: string;
  enName?: string;
  tier: string;
  classSlug: string;
  className: string;
  iconUrl: string;
  link: string;
  slug: string;
  trend: TrendIndicator;
  isNew: boolean;
  isBoss: boolean;
  isGift: boolean;
}

export interface ChangelogEntry {
  date: string;
  title?: string;
  text: string;
}

export interface TierListData {
  category: TierCategoryKey;
  title: string;
  url: string;
  modifiedIso: string;
  introText: string;
  tiers: TierDefinition[];
  items: TierBuildItem[];
  changelog: ChangelogEntry[];
  contentHash: string;
  fetchedAt: number;
  lastCheckedAt: number;
}

export interface TierDiffChange {
  buildName: string;
  classSlug: string;
  type: 'added' | 'removed' | 'tier_changed' | 'trend_changed';
  from?: string;
  to?: string;
}

export interface SyncCheckResult<T> {
  data: T;
  updated: boolean;
  fromCache: boolean;
  checkedAt: number;
  changes: TierDiffChange[];
  error?: string;
}

export interface ResolvedSkill {
  id: string;
  name: string;
  iconUrl: string | null;
  category: string;
  description: string;
  ranks?: number;
}

export interface ResolvedAffix {
  nid: number;
  key: string;
  name: string;
  text: string;
  isGreater?: boolean;
  masterworkCrits?: number;
  priority?: number;
}

export interface ResolvedAspect {
  nid: number;
  key: string;
  name: string;
  description: string;
  iconUrl: string | null;
}

export interface ResolvedSocketItem {
  id: string;
  name: string;
  kind: 'rune' | 'gem' | 'other';
  description: string;
  iconUrl: string | null;
}

export interface ResolvedGearItem {
  slotId: string;
  slotName: string;
  itemId: string;
  itemNid?: number;
  name: string;
  baseType: string;
  setName?: string;
  rarity: 'mythic' | 'unique' | 'set' | 'legendary' | 'rare';
  power: number;
  quality?: number;
  iconUrl: string | null;
  aspect: ResolvedAspect | null;
  explicits: ResolvedAffix[];
  backupExplicits?: ResolvedAffix[];
  tempered: ResolvedAffix[];
  horadricAffix?: ResolvedAffix;
  seasonalAffixes?: { label: string; affix: ResolvedAffix }[];
  sockets: ResolvedSocketItem[];
  farmSources?: string[];
}

export interface ResolvedStatPriority {
  name: string;
  count: number;
  slots: string[];
}

export interface ResolvedSkillUpgrade {
  id: string;
  name: string;
  description: string;
  ranks: number;
}

export interface ResolvedSkillTreeNode {
  id: string;
  name: string;
  kind: 'active' | 'passive';
  ranks: number;
  maxRanks?: number;
  category?: string;
  description: string;
  iconUrl: string | null;
  upgrades?: ResolvedSkillUpgrade[];
}

export interface ResolvedTreeGraphNode {
  key: string;
  id: number;
  x: number;
  y: number;
  kind: 'root' | 'active' | 'upgrade' | 'passive';
  nodeStyle?:
    | 'root'
    | 'root-v2'
    | 'joint'
    | 'skill-v2'
    | 'mod'
    | 'mod-minor'
    | 'passive'
    | 'keystone'
    | 'merc-root'
    | 'merc-skill'
    | 'merc-passive'
    | 'war'
    | 'war-choice';
  name: string;
  description: string;
  category?: string;
  ranks: number;
  maxRanks?: number;
  iconUrl: string | null;
}

export interface ResolvedTreeGraphEdge {
  from: string;
  to: string;
  corners?: { x: number; y: number }[];
  active: boolean;
}

export interface ResolvedTreeGraph {
  id: string;
  title: string;
  subtitle?: string;
  iconUrl?: string | null;
  theme?: 'skill' | 'mercenary' | 'warplan';
  classSlug?: string;
  totalPoints: number;
  nodes: ResolvedTreeGraphNode[];
  edges: ResolvedTreeGraphEdge[];
}

export interface ResolvedSkillTreeStep {
  name: string;
  totalPoints: number;
  actives: ResolvedSkillTreeNode[];
  passives: ResolvedSkillTreeNode[];
  graph?: ResolvedTreeGraph;
}

export interface ResolvedParagonBoardCell {
  x: number;
  y: number;
  kind: 'start' | 'normal' | 'magic' | 'rare' | 'legendary' | 'socket' | 'gate';
  active: boolean;
  iconIdx?: number;
  name?: string;
  stats?: string[];
}

export interface ResolvedParagonBoard {
  id: string;
  order: number;
  name: string;
  posX: number;
  posY: number;
  rotation: number;
  pointsSpent: number;
  glyph?: {
    id: string;
    name: string;
    level: number;
    iconUrl: string | null;
    effects: string[];
  };
  legendaryNode?: {
    name: string;
    description: string;
    allocated: boolean;
  };
  rareNodes: string[];
  gridWidth: number;
  cells: ResolvedParagonBoardCell[];
}

export interface ResolvedParagonStep {
  name: string;
  totalPoints: number;
  boards: ResolvedParagonBoard[];
}

export interface ResolvedMechanicEntry {
  name: string;
  description: string;
  ranks?: number;
  iconUrl?: string | null;
}

export interface ResolvedMechanicGroup {
  id: string;
  title: string;
  subtitle?: string;
  entries: ResolvedMechanicEntry[];
}

export interface BuildVariantData {
  name: string;
  level: number;
  skillBar: ResolvedSkill[];
  enchants: ResolvedSkill[];
  skillTreeSteps?: ResolvedSkillTreeStep[];
  paragonSteps?: ResolvedParagonStep[];
  gear: ResolvedGearItem[];
  talisman: ResolvedGearItem[];
  aspectsSummary: { slotName: string; aspect: ResolvedAspect }[];
  statPriorities: ResolvedStatPriority[];
  mercenary: {
    primary?: string;
    primaryId?: string;
    primaryTree?: ResolvedSkill[];
    primaryGraph?: ResolvedTreeGraph;
    reinforcement?: string;
    reinforcementId?: string;
    reinforcementSkill?: ResolvedSkill;
    reinforcementTrigger?: string;
  };
  warPlans?: ResolvedTreeGraph[];
  classMechanics?: ResolvedMechanicGroup[];
  seasonalMechanics?: ResolvedMechanicGroup[];
  notes: {
    equipment: string;
    skills: string;
    paragon: string;
    general: string;
  };
  faqs: { title: string; answer: string }[];
}

export interface BuildDetailData {
  slug: string;
  url: string;
  title: string;
  author: string;
  classSlug: string;
  className: string;
  season: string;
  modifiedIso: string;
  plannerUrl: string | null;
  introText: string;
  summaryText: string;
  variants: BuildVariantData[];
  extraGuideSections?: { heading: string; text: string }[];
  fallbackSections: { heading: string; text: string }[];
  changelog: ChangelogEntry[];
  contentHash: string;
  fetchedAt: number;
  lastCheckedAt: number;
  language: GameLanguage;
  translatingNotes?: boolean;
}

export interface BossLootItem {
  nid: number;
  key: string;
  name: string;
  enName: string;
  baseType: string;
  rarity: 'mythic' | 'unique' | 'set' | 'legendary' | 'rare';
  iconUrl: string | null;
  classes: string[];
  uniquePower: string;
  classGroup: string;
}

export interface BossLootEntry {
  id: string;
  name: string;
  enName?: string;
  category: 'lair_boss' | 'mythics' | 'non_boss' | 'seasonal';
  summonKey: string;
  elementType: string;
  locationText: string;
  mapImageUrl: string | null;
  guideUrl: string | null;
  items: BossLootItem[];
}

export interface BossGuideCard {
  id: string;
  groupTitle: string;
  title: string;
  url: string;
  imageUrl: string | null;
  excerpt: string;
  lastEditDate: string;
}

export interface BossLootTableData {
  title: string;
  url: string;
  modifiedIso: string;
  bosses: BossLootEntry[];
  guides: BossGuideCard[];
  language: GameLanguage;
  contentHash: string;
  fetchedAt: number;
  lastCheckedAt: number;
}

export interface D4NewsArticle {
  id: string;
  title: string;
  excerpt: string;
  author: string;
  dateFormatted: string;
  imageUrl: string | null;
  url: string;
  tags: string[];
}

export interface D4HubData {
  featuredNews: D4NewsArticle[];
  seasonalNews: D4NewsArticle[];
  fetchedAt: number;
  lastCheckedAt: number;
  contentHash: string;
}

export interface AppPreferences {
  language: GameLanguage;
  favorites: string[];
  autoCheckOnTabChange: boolean;
  scannerHotkey?: string;
  scannerHotkeyEnabled?: boolean;
}

export interface ScannerCropRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface ScannerSubCapture {
  lines: string[];
  rawText: string;
  croppedPreviewDataUrl: string;
  ocrMs: number;
  cropBox?: { x: number; y: number; width: number; height: number };
}

export interface ScannerCaptureResult {
  ok: boolean;
  captureId?: string;
  lines: string[];
  rawText: string;
  croppedPreviewDataUrl: string;
  fullPreviewDataUrl?: string;
  secondaryCapture?: ScannerSubCapture;
  ocrMs: number;
  ocrLang: string;
  error?: string;
  cropBox?: { x: number; y: number; width: number; height: number };
  fullSize?: { width: number; height: number };
}

export interface ScannerStatusInfo {
  ocrAvailable: boolean;
  ocrLanguages: string[];
  defaultLang: string;
  hotkey: string;
  activeHotkey: string | null;
  hotkeyEnabled: boolean;
  hotkeyError: string | null;
}

export interface ScannerCaptureEvent {
  status: 'capturing' | 'done';
  result?: ScannerCaptureResult;
}

export type FarmItemStatus = 'pending' | 'obtained' | 'maxed';

export type FarmTaskCategory = 'gear' | 'boss' | 'glyph' | 'crafting' | 'materials' | 'custom';

export interface FarmTaskBuildRef {
  slug: string;
  url: string;
  title: string;
  classSlug: string;
  variantIdx: number;
  variantName: string;
  slotId: string;
  gearKey: string;
  itemKey?: string;
}

export interface FarmingTask {
  id: string;
  title: string;
  category: FarmTaskCategory;
  status: FarmItemStatus;
  source?: string;
  notes?: string;
  iconUrl?: string | null;
  rarity?: ResolvedGearItem['rarity'];
  slotName?: string;
  itemNid?: number;
  buildRef?: FarmTaskBuildRef;
  createdAt: number;
  updatedAt: number;
}

export interface TrackedBuildVariantMeta {
  slug: string;
  url: string;
  title: string;
  classSlug: string;
  variantIdx: number;
  variantName: string;
  totalSlots: number;
  itemKeys?: string[];
  updatedAt: number;
}

export interface FarmingTrackerState {
  tasks: FarmingTask[];
  gearStatuses: Record<string, FarmItemStatus>;
  trackedBuilds: Record<string, TrackedBuildVariantMeta>;
}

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

export interface D4DesktopApi {
  getCategories: () => Promise<TierCategoryMeta[]>;
  getTierListCached: (category: TierCategoryKey, lang?: GameLanguage) => Promise<TierListData | null>;
  syncTierList: (category: TierCategoryKey, lang?: GameLanguage, force?: boolean) => Promise<SyncCheckResult<TierListData>>;
  getBuildCached: (url: string, lang: GameLanguage) => Promise<BuildDetailData | null>;
  syncBuildDetail: (url: string, lang: GameLanguage, force?: boolean) => Promise<SyncCheckResult<BuildDetailData>>;
  getBossLootCached: (lang: GameLanguage) => Promise<BossLootTableData | null>;
  syncBossLoot: (lang: GameLanguage, force?: boolean) => Promise<SyncCheckResult<BossLootTableData>>;
  getD4HubCached: (lang?: GameLanguage) => Promise<D4HubData | null>;
  syncD4Hub: (lang?: GameLanguage, force?: boolean) => Promise<SyncCheckResult<D4HubData>>;
  getPreferences: () => Promise<AppPreferences>;
  savePreferences: (patch: Partial<AppPreferences>) => Promise<AppPreferences>;
  openExternal: (url: string) => Promise<void>;
  clearCache: () => Promise<void>;
  getUpdateState: () => Promise<AppUpdateState>;
  checkForUpdates: (manual?: boolean) => Promise<AppUpdateState>;
  downloadUpdate: () => Promise<void>;
  installUpdate: () => Promise<void>;
  onUpdateState: (cb: (state: AppUpdateState) => void) => () => void;
  onBuildUpdated: (cb: (build: BuildDetailData) => void) => () => void;
  getScannerStatus: () => Promise<ScannerStatusInfo>;
  captureScreenForItem: (lang?: GameLanguage) => Promise<ScannerCaptureResult>;
  analyzeItemImage: (
    dataUrl: string,
    lang?: GameLanguage,
    cropNorm?: ScannerCropRect,
    captureId?: string
  ) => Promise<ScannerCaptureResult>;
  onScannerCapture: (cb: (ev: ScannerCaptureEvent) => void) => () => void;
}

declare global {
  interface Window {
    d4Api: D4DesktopApi;
  }
}
