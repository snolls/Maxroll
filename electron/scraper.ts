import { DiskCache } from './cache';
import {
  D4GameDatabase,
  GameLanguage,
  BuildVariantData,
  ResolvedCatalogItem,
  extractLexicalText,
} from './d4Resolver';
import { D4Translator } from './translator';

export type TierCategoryKey = 'endgame' | 'leveling' | 'push' | 'speedfarming' | 'bossing';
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
  language?: GameLanguage;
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

export interface BossLootItem extends ResolvedCatalogItem {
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
  language?: GameLanguage;
  fetchedAt: number;
  lastCheckedAt: number;
  contentHash: string;
}

export const TIER_CATEGORIES: TierCategoryMeta[] = [
  {
    key: 'endgame',
    label: 'Endgame General',
    shortLabel: 'Endgame',
    slug: 'endgame-tier-list',
    url: 'https://maxroll.gg/d4/tierlists/endgame-tier-list',
    description: 'Ranking global de builds para contenido endgame equilibrando velocidad, daño y supervivencia.',
  },
  {
    key: 'leveling',
    label: 'Leveling 1–60',
    shortLabel: 'Leveling',
    slug: 'leveling-tier-list',
    url: 'https://maxroll.gg/d4/tierlists/leveling-tier-list',
    description: 'Mejores builds para subir de nivel rápido al inicio de temporada sin equipo único.',
  },
  {
    key: 'push',
    label: 'Pit & Tower Push',
    shortLabel: 'Push',
    slug: 'push-tier-list',
    url: 'https://maxroll.gg/d4/tierlists/push-tier-list',
    description: 'Builds optimizadas para empujar niveles máximos de Foso (Pit) y Torre.',
  },
  {
    key: 'speedfarming',
    label: 'Speedfarming',
    shortLabel: 'Speedfarm',
    slug: 'speedfarming-tier-list',
    url: 'https://maxroll.gg/d4/tierlists/speedfarming-tier-list',
    description: 'Máxima velocidad de limpieza para farmear materiales, experiencia y Mareas Infernales.',
  },
  {
    key: 'bossing',
    label: 'Bossing',
    shortLabel: 'Bossing',
    slug: 'bossing-builds-tier-list',
    url: 'https://maxroll.gg/d4/tierlists/bossing-builds-tier-list',
    description: 'Especialistas en daño a un solo objetivo y supervivencia frente a Jefes de Guarida.',
  },
];

const CLASS_DISPLAY_NAMES_ES: Record<string, string> = {
  barbarian: 'Bárbaro',
  druid: 'Druida',
  necromancer: 'Nigromante',
  paladin: 'Paladín',
  rogue: 'Pícaro',
  sorcerer: 'Hechicero',
  spiritborn: 'Espiritualista',
  warlock: 'Brujo',
};

const CLASS_DISPLAY_NAMES_EN: Record<string, string> = {
  barbarian: 'Barbarian',
  druid: 'Druid',
  necromancer: 'Necromancer',
  paladin: 'Paladin',
  rogue: 'Rogue',
  sorcerer: 'Sorcerer',
  spiritborn: 'Spiritborn',
  warlock: 'Warlock',
};

const TIER_CACHE_VERSION = 'v3';
const BUILD_CACHE_VERSION = 'v10';
const BOSS_CACHE_VERSION = 'v3';
const HUB_CACHE_VERSION = 'v3';

const BOSS_LOOT_URL = 'https://maxroll.gg/d4/resources/boss-loot-table-cheat-sheet';
const BOSSES_HUB_URL = 'https://maxroll.gg/d4/bosses';
const D4_HOME_URL = 'https://maxroll.gg/d4';

const USER_AGENT =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

function stripHtml(html: string): string {
  if (!html) return '';
  return html
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/p>/gi, '\n\n')
    .replace(/<\/li>/gi, '\n')
    .replace(/<li[^>]*>/gi, '• ')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#039;|&#39;/g, "'")
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function normalizeClassSlug(rawIcon?: string): string {
  if (!rawIcon) return 'unknown';
  const cleaned = rawIcon.replace(/^d4\//i, '').replace(/^d4-/i, '').toLowerCase().trim();
  return cleaned || 'unknown';
}

function normalizeSlugFromUrl(url: string): string {
  try {
    const u = new URL(url);
    return u.pathname.replace(/^\/+|\/+$/g, '').split('/').pop() || url;
  } catch {
    return url.replace(/[^a-zA-Z0-9-]/g, '-');
  }
}

function extractRemixContext(html: string): any {
  const marker = 'window.__remixContext';
  const idx = html.indexOf(marker);
  if (idx < 0) {
    throw new Error('No se encontró window.__remixContext en la página de Maxroll');
  }
  const eqIdx = html.indexOf('=', idx);
  const startIdx = html.indexOf('{', eqIdx);
  const scriptEndIdx = html.indexOf('</script>', startIdx);
  if (startIdx < 0 || scriptEndIdx < 0) {
    throw new Error('Bloque __remixContext incompleto');
  }
  let rawJson = html.slice(startIdx, scriptEndIdx).trim();
  if (rawJson.endsWith(';')) {
    rawJson = rawJson.slice(0, -1).trim();
  }
  return JSON.parse(rawJson);
}

function computeTierDiff(prev: TierListData | null, next: TierListData): TierDiffChange[] {
  if (!prev) return [];
  const changes: TierDiffChange[] = [];
  const prevMap = new Map(prev.items.map((i) => [i.link || i.name, i]));
  const nextMap = new Map(next.items.map((i) => [i.link || i.name, i]));

  for (const [k, item] of nextMap) {
    const old = prevMap.get(k);
    if (!old) {
      changes.push({
        buildName: item.name,
        classSlug: item.classSlug,
        type: 'added',
        to: item.tier,
      });
    } else if (old.tier !== item.tier) {
      changes.push({
        buildName: item.name,
        classSlug: item.classSlug,
        type: 'tier_changed',
        from: old.tier,
        to: item.tier,
      });
    } else if (old.trend !== item.trend) {
      changes.push({
        buildName: item.name,
        classSlug: item.classSlug,
        type: 'trend_changed',
        from: old.trend,
        to: item.trend,
      });
    }
  }

  for (const [k, old] of prevMap) {
    if (!nextMap.has(k)) {
      changes.push({
        buildName: old.name,
        classSlug: old.classSlug,
        type: 'removed',
        from: old.tier,
      });
    }
  }

  return changes;
}

function slugifyBossName(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function parseClassLabelFromHeading(text: string): string {
  const clean = text.replace(/[:\s]+$/g, '').trim().toLowerCase();
  if (clean.includes('barbarian')) return 'barbarian';
  if (clean.includes('druid')) return 'druid';
  if (clean.includes('necromancer')) return 'necromancer';
  if (clean.includes('paladin')) return 'paladin';
  if (clean.includes('rogue')) return 'rogue';
  if (clean.includes('sorcerer')) return 'sorcerer';
  if (clean.includes('spiritborn')) return 'spiritborn';
  if (clean.includes('warlock')) return 'warlock';
  if (clean.includes('general') || clean.includes('all class') || clean.includes('common') || clean.includes('mythic')) {
    return 'general';
  }
  return '';
}

function translateVariantNameEs(raw: string): string {
  const s = raw.trim();
  if (!s) return 'Estándar';
  return s
    .replace(/\bStarter\b/gi, 'Inicial')
    .replace(/\bMidgame\b/gi, 'Juego medio')
    .replace(/\bEndgame\s+Copy\b/gi, 'Endgame (Alt)')
    .replace(/\bMythic\b/gi, 'Mítico')
    .replace(/\bPit\s+Push\b/gi, 'Empuje de Foso')
    .replace(/\bLeveling\b/gi, 'Leveling')
    .replace(/\bNo\s+Mythics?\b/gi, 'Sin Míticos')
    .replace(/\bBudget\b/gi, 'Económica');
}

export class MaxrollScraper {
  private cache: DiskCache;
  private db: D4GameDatabase;
  private translator: D4Translator;
  private onBuildUpdated?: (data: BuildDetailData) => void;
  private inFlightTier = new Map<string, Promise<SyncCheckResult<TierListData>>>();
  private inFlightBuild = new Map<string, Promise<SyncCheckResult<BuildDetailData>>>();
  private inFlightBossLoot = new Map<string, Promise<SyncCheckResult<BossLootTableData>>>();
  private inFlightHub = new Map<string, Promise<SyncCheckResult<D4HubData>>>();

  constructor(
    cache: DiskCache,
    db: D4GameDatabase,
    translator?: D4Translator,
    onBuildUpdated?: (data: BuildDetailData) => void
  ) {
    this.cache = cache;
    this.db = db;
    this.translator = translator || new D4Translator(cache);
    this.onBuildUpdated = onBuildUpdated;
  }

  private async ensureTranslatorGlossary(): Promise<void> {
    const glossary = await this.db.buildOfficialGlossaryEnToEs();
    const versionKey = `blizz_${Object.keys(glossary).length}`;
    this.translator.setGlossary(glossary, versionKey);
  }

  getCachedTierList(category: TierCategoryKey, lang: GameLanguage = 'eses'): TierListData | null {
    return this.cache.readJson<TierListData>('tierlists', `${TIER_CACHE_VERSION}_${category}_${lang}`);
  }

  getCachedBuild(url: string, lang: GameLanguage): BuildDetailData | null {
    const key = `${BUILD_CACHE_VERSION}_${normalizeSlugFromUrl(url)}_${lang}`;
    return this.cache.readJson<BuildDetailData>('builds', key);
  }

  getCachedBossLoot(lang: GameLanguage): BossLootTableData | null {
    return this.cache.readJson<BossLootTableData>('bossloot', `${BOSS_CACHE_VERSION}_bossloot_${lang}`);
  }

  getCachedD4Hub(lang: GameLanguage = 'eses'): D4HubData | null {
    return this.cache.readJson<D4HubData>('hub', `${HUB_CACHE_VERSION}_d4_home_${lang}`);
  }

  private buildBossSourceIndex(bossData: BossLootTableData | null, lang: GameLanguage): Map<number, string[]> {
    const map = new Map<number, string[]>();
    if (!bossData) return map;

    for (const boss of bossData.bosses) {
      if (boss.category !== 'lair_boss' && boss.category !== 'non_boss') continue;
      const label =
        boss.category === 'non_boss'
          ? lang === 'eses'
            ? 'Drop mundial / Marea Infernal / Óbolos'
            : 'World Drop / Helltide / Obols'
          : boss.name;
      for (const item of boss.items) {
        const list = map.get(item.nid) || [];
        if (!list.includes(label)) {
          list.push(label);
          map.set(item.nid, list);
        }
      }
    }
    return map;
  }

  async syncTierList(
    category: TierCategoryKey,
    lang: GameLanguage = 'eses',
    force = false
  ): Promise<SyncCheckResult<TierListData>> {
    const flightKey = `${category}_${lang}_${force ? 'force' : 'auto'}`;
    const existingFlight = this.inFlightTier.get(flightKey);
    if (existingFlight) return existingFlight;

    const task = this.doSyncTierList(category, lang, force);
    this.inFlightTier.set(flightKey, task);
    try {
      return await task;
    } finally {
      this.inFlightTier.delete(flightKey);
    }
  }

  private async doSyncTierList(
    category: TierCategoryKey,
    lang: GameLanguage,
    force: boolean
  ): Promise<SyncCheckResult<TierListData>> {
    const meta = TIER_CATEGORIES.find((c) => c.key === category);
    if (!meta) throw new Error(`Categoría desconocida: ${category}`);

    const cacheKey = `${TIER_CACHE_VERSION}_${category}_${lang}`;
    const cached = this.getCachedTierList(category, lang);
    const now = Date.now();

    try {
      const [res] = await Promise.all([
        fetch(meta.url, {
          headers: {
            'User-Agent': USER_AGENT,
            Accept: 'text/html,application/xhtml+xml',
            'Cache-Control': force ? 'no-cache' : 'max-age=0',
          },
          signal: AbortSignal.timeout(15_000),
        }),
        lang === 'eses' ? this.ensureTranslatorGlossary() : Promise.resolve(),
      ]);

      if (!res.ok) throw new Error(`HTTP ${res.status} al consultar Maxroll`);
      const html = await res.text();
      const remix = extractRemixContext(html);
      const bp = remix?.state?.loaderData?.['branch-posts'];
      const post = bp?.post;
      if (!post) throw new Error('Estructura post no encontrada en Maxroll');

      const blocks: any[] = Array.isArray(post.gutenbergBlock) ? post.gutenbergBlock : [];
      const tlBlock = blocks.find((b) => b?.blockName === 'maxroll/tierlist');
      if (!tlBlock?.attributes) {
        throw new Error('Bloque maxroll/tierlist no encontrado');
      }

      const rawTiers: any[] = Array.isArray(tlBlock.attributes.tiers) ? tlBlock.attributes.tiers : [];
      const tiers: TierDefinition[] = rawTiers.map((t) => ({
        name: String(t.name || '').trim(),
        subtitle: String(t.subtitle || '').trim(),
      }));

      const classDict = lang === 'eses' ? CLASS_DISPLAY_NAMES_ES : CLASS_DISPLAY_NAMES_EN;

      const rawItems: any[] = Array.isArray(tlBlock.attributes.items) ? tlBlock.attributes.items : [];
      const items: TierBuildItem[] = rawItems
        .filter((it) => it && (it.name || it.content))
        .map((it) => {
          const classSlug = normalizeClassSlug(it.icon);
          const link = typeof it.link === 'string' && it.link.startsWith('http')
            ? it.link
            : it.link
              ? `https://maxroll.gg${it.link.startsWith('/') ? '' : '/'}${it.link}`
              : '';
          const iconPath = it.iconImageUrl || '';
          const iconUrl = iconPath
            ? iconPath.startsWith('http')
              ? iconPath
              : `https://assets-ng.maxroll.gg/${iconPath.replace(/^\/+/, '')}`
            : '';

          const rawTrend = it.tierIndicator?.value || (it.isNew ? 'isNew' : 'none');
          const trend: TrendIndicator = ['isUp2', 'isUp1', 'isDown1', 'isDown2', 'isNew', 'none'].includes(rawTrend)
            ? rawTrend
            : 'none';

          const rawName = String(it.name || stripHtml(it.content || '')).trim();
          const localizedName = lang === 'eses' ? this.translator.translateBuildName(rawName) : rawName;

          return {
            id: String(it.id || `${classSlug}-${rawName}`),
            name: localizedName,
            enName: rawName,
            tier: String(it.tier || 'C').trim(),
            classSlug,
            className: classDict[classSlug] || classSlug,
            iconUrl,
            link,
            slug: link ? normalizeSlugFromUrl(link) : '',
            trend,
            isNew: Boolean(it.isNew || trend === 'isNew'),
            isBoss: Boolean(it.isBoss),
            isGift: Boolean(it.isGift),
          };
        });

      const introParagraphs = blocks
        .filter((b) => b?.blockName === 'core/paragraph' || b?.blockName === 'core/quote')
        .map((b) => stripHtml(b.innerHTML || ''))
        .filter(Boolean)
        .slice(0, 3);

      const changelogBlock = blocks.find((b) => b?.blockName === 'cgb/block-changelog-block');
      const changelog: ChangelogEntry[] = [];
      if (changelogBlock?.attributes?.changelog && Array.isArray(changelogBlock.attributes.changelog)) {
        for (const entry of changelogBlock.attributes.changelog) {
          changelog.push({
            date: String(entry.date || ''),
            title: String(entry.title || ''),
            text: stripHtml(entry.content || entry.text || ''),
          });
        }
      } else if (changelogBlock?.innerHTML) {
        const cleaned = stripHtml(changelogBlock.innerHTML);
        if (cleaned) changelog.push({ date: post.modifiedIso || '', text: cleaned });
      }

      let title = String(post.title || meta.label);
      let introText = introParagraphs.join('\n\n');

      if (lang === 'eses') {
        title = this.translator.translateTermExact(title) || this.translator.translateBuildName(title);
        const batch: string[] = [introText, ...changelog.slice(0, 10).map((c) => c.text)];
        const translated = await this.translator.translateBatch(batch);
        introText = translated[0] || introText;
        for (let i = 0; i < Math.min(10, changelog.length); i++) {
          changelog[i].text = translated[i + 1] || changelog[i].text;
        }
      }

      const modifiedIso = String(post.modifiedIso || post.modified || '');
      const hashPayload = {
        v: TIER_CACHE_VERSION,
        lang,
        modifiedIso,
        tiers,
        items: items.map((i) => ({ n: i.enName || i.name, t: i.tier, tr: i.trend, l: i.link })),
      };
      const contentHash = DiskCache.hashObject(hashPayload);

      const fresh: TierListData = {
        category,
        title,
        url: meta.url,
        modifiedIso,
        introText,
        tiers,
        items,
        changelog,
        language: lang,
        contentHash,
        fetchedAt: cached && cached.contentHash === contentHash ? cached.fetchedAt : now,
        lastCheckedAt: now,
      };

      const changed = !cached || cached.contentHash !== contentHash;
      const changes = computeTierDiff(cached, fresh);

      if (lang !== 'eses' || !this.translator.lastBatchHadFailures) {
        this.cache.writeJson('tierlists', cacheKey, fresh);
      }

      return {
        data: fresh,
        updated: changed && Boolean(cached),
        fromCache: false,
        checkedAt: now,
        changes,
      };
    } catch (err: any) {
      if (cached) {
        return {
          data: cached,
          updated: false,
          fromCache: true,
          checkedAt: now,
          changes: [],
          error: err?.message || 'Sin conexión con Maxroll (mostrando caché local)',
        };
      }
      throw err;
    }
  }

  async syncBuildDetail(
    url: string,
    lang: GameLanguage,
    force = false
  ): Promise<SyncCheckResult<BuildDetailData>> {
    const slug = normalizeSlugFromUrl(url);
    const flightKey = `${slug}_${lang}_${force ? 'force' : 'auto'}`;
    const existing = this.inFlightBuild.get(flightKey);
    if (existing) return existing;

    const task = this.doSyncBuildDetail(url, slug, lang, force);
    this.inFlightBuild.set(flightKey, task);
    try {
      return await task;
    } finally {
      this.inFlightBuild.delete(flightKey);
    }
  }

  private async doSyncBuildDetail(
    url: string,
    slug: string,
    lang: GameLanguage,
    force: boolean
  ): Promise<SyncCheckResult<BuildDetailData>> {
    const cacheKey = `${BUILD_CACHE_VERSION}_${slug}_${lang}`;
    const cached = this.cache.readJson<BuildDetailData>('builds', cacheKey);
    const now = Date.now();

    try {
      const cachedBossLoot = this.getCachedBossLoot(lang);
      // Warm up boss loot table asynchronously in background if not cached yet — never block build load!
      if (!cachedBossLoot) {
        void this.syncBossLoot(lang, false).catch(() => {});
      }

      const [res] = await Promise.all([
        fetch(url, {
          headers: {
            'User-Agent': USER_AGENT,
            Accept: 'text/html,application/xhtml+xml',
            'Cache-Control': force ? 'no-cache' : 'max-age=0',
          },
          signal: AbortSignal.timeout(15_000),
        }),
        this.db.ensureLoaded(lang, force),
        lang === 'eses' ? this.ensureTranslatorGlossary() : Promise.resolve(),
      ]);

      if (!res.ok) throw new Error(`HTTP ${res.status} al cargar guía en Maxroll`);
      const html = await res.text();
      const remix = extractRemixContext(html);
      const bp = remix?.state?.loaderData?.['branch-posts'];
      const post = bp?.post;
      if (!post) throw new Error('No se encontró información de la build en Maxroll');

      const bossSourcesByItemNid = this.buildBossSourceIndex(this.getCachedBossLoot(lang) || cachedBossLoot, lang);

      const blocks: any[] = Array.isArray(post.gutenbergBlock) ? post.gutenbergBlock : [];
      const plannerBlock = blocks.find((b) => b?.blockName === 'maxroll/planner-page' && b.plannerProfile);
      const plannerProfile = plannerBlock?.plannerProfile || null;
      const plannerUrl: string | null = plannerBlock?.attributes?.link || null;

      let classSlug = 'unknown';
      const taxClasses: any[] = post.taxonomies?.classes || [];
      if (plannerProfile?.class) {
        classSlug = normalizeClassSlug(plannerProfile.class);
      } else if (taxClasses.length > 0) {
        const first = typeof taxClasses[0] === 'string' ? taxClasses[0] : taxClasses[0]?.slug || '';
        classSlug = normalizeClassSlug(first);
      }

      const season =
        plannerProfile?.season
          ? lang === 'eses'
            ? `Temporada ${plannerProfile.season}`
            : `Season ${plannerProfile.season}`
          : Array.isArray(post.taxonomies?.game_version) && post.taxonomies.game_version[0]
            ? String(post.taxonomies.game_version[0]?.name || post.taxonomies.game_version[0])
            : '';

      let introText = '';
      let summaryText = '';
      const variants: BuildVariantData[] = [];
      const changelog: ChangelogEntry[] = [];
      const extraGuideSections: { heading: string; text: string }[] = [];
      const fallbackSections: { heading: string; text: string }[] = [];

      if (plannerProfile?.data) {
        const pData = plannerProfile.data;
        introText = extractLexicalText(pData.globalNotes?.intro);
        summaryText = extractLexicalText(pData.globalNotes?.summary);

        // Automatically capture any extra globalNotes keys (e.g. seasonal mechanics, warPlans, gameplay, tips)
        if (pData.globalNotes && typeof pData.globalNotes === 'object') {
          for (const [gk, gv] of Object.entries(pData.globalNotes)) {
            if (gk === 'intro' || gk === 'summary') continue;
            const txt = extractLexicalText(gv);
            if (txt && txt.length >= 25) {
              const heading = gk
                .replace(/([a-z])([A-Z])/g, '$1 $2')
                .replace(/_/g, ' ')
                .replace(/^./, (c) => c.toUpperCase());
              extraGuideSections.push({ heading, text: txt });
            }
          }
        }

        // Automatically capture any non-standard prose sections in the Maxroll article
        // so brand-new future seasonal sections (War Plans, Chaos, Boss Powers, etc.) appear automatically!
        if (Array.isArray(blocks) && blocks.length > 0) {
          let curHead = '';
          let curBuf: string[] = [];
          const skipHeadings = /^(?:introduction|equipment|skills|paragon|mercenary|summary|changelog|faq|faqs|loot filter|gear)$/i;
          const flushSec = () => {
            const joined = curBuf.join('\n\n').trim();
            if (curHead && !skipHeadings.test(curHead.trim()) && joined.length >= 40) {
              if (!extraGuideSections.some((s) => s.heading.toLowerCase() === curHead.toLowerCase())) {
                extraGuideSections.push({ heading: curHead, text: joined });
              }
            }
            curBuf = [];
          };
          for (const b of blocks) {
            if (b?.blockName === 'core/heading') {
              flushSec();
              curHead = stripHtml(b.innerHTML || '').replace(/^\d+\.\s*/, '').trim();
            } else if (b?.innerHTML && curHead && !skipHeadings.test(curHead)) {
              const txt = stripHtml(b.innerHTML);
              if (txt && txt.length >= 15) curBuf.push(txt);
            }
          }
          flushSec();
        }

        const rawProfiles: any[] = Array.isArray(pData.profiles) ? pData.profiles : [];
        const allItemsMap = pData.items || {};
        for (const prof of rawProfiles) {
          variants.push(this.db.resolveProfileVariant(prof, allItemsMap, lang, bossSourcesByItemNid));
        }

        const rawChangelog: any[] = Array.isArray(pData.noteLists?.changelog)
          ? pData.noteLists.changelog
          : [];
        for (const entry of rawChangelog) {
          const text = extractLexicalText(entry.text);
          changelog.push({
            date: String(entry.title || ''),
            text: text || (lang === 'eses' ? 'Actualización registrada en Maxroll' : 'Update logged on Maxroll'),
          });
        }
      } else {
        let currentHeading = lang === 'eses' ? 'Resumen de la Guía' : 'Guide Overview';
        let buffer: string[] = [];
        for (const b of blocks) {
          if (b?.blockName === 'core/heading') {
            if (buffer.length > 0) {
              fallbackSections.push({ heading: currentHeading, text: buffer.join('\n\n') });
              buffer = [];
            }
            currentHeading = stripHtml(b.innerHTML || '') || currentHeading;
          } else if (b?.innerHTML) {
            const txt = stripHtml(b.innerHTML);
            if (txt) buffer.push(txt);
          }
        }
        if (buffer.length > 0) {
          fallbackSections.push({ heading: currentHeading, text: buffer.join('\n\n') });
        }
        introText = fallbackSections[0]?.text || '';
      }

      let title = String(post.title || slug);
      let translatingNotes = false;
      const deferredTasks: { setter: (v: string) => void; text: string }[] = [];

      // Progressive 2-phase Spanish translation:
      // Phase 1 (instant, <1s): title, variant names, intro & summary -> UI renders immediately!
      // Phase 2 (background): heavy variant notes, FAQs & changelog -> pushed live via IPC when done.
      if (lang === 'eses') {
        title = this.translator.translateBuildName(title);

        const immediateTexts: string[] = [];
        if (introText.trim()) immediateTexts.push(introText);
        if (summaryText.trim()) immediateTexts.push(summaryText);

        if (immediateTexts.length > 0) {
          const translatedImmediate = await this.translator.translateBatch(immediateTexts);
          let cursor = 0;
          if (introText.trim()) introText = translatedImmediate[cursor++] || introText;
          if (summaryText.trim()) summaryText = translatedImmediate[cursor++] || summaryText;
        }

        const queueDeferred = (text: string, setter: (v: string) => void) => {
          if (text && text.trim()) deferredTasks.push({ text, setter });
        };

        // Prioritize Endgame/Ancestral variant first so the default opened variant finishes fastest
        const orderedVariants = [...variants].sort((a, b) => {
          const aPri = /endgame|ancestral/i.test(a.name) ? 0 : 1;
          const bPri = /endgame|ancestral/i.test(b.name) ? 0 : 1;
          return aPri - bPri;
        });

        for (const v of variants) {
          v.name = translateVariantNameEs(v.name);
        }

        for (const v of orderedVariants) {
          queueDeferred(v.notes.equipment, (resStr) => {
            v.notes.equipment = resStr;
          });
          queueDeferred(v.notes.skills, (resStr) => {
            v.notes.skills = resStr;
          });
          queueDeferred(v.notes.paragon, (resStr) => {
            v.notes.paragon = resStr;
          });
          queueDeferred(v.notes.general, (resStr) => {
            v.notes.general = resStr;
          });
          for (const faq of v.faqs) {
            queueDeferred(faq.title, (resStr) => {
              faq.title = resStr;
            });
            queueDeferred(faq.answer, (resStr) => {
              faq.answer = resStr;
            });
          }
          for (const ps of v.paragonSteps || []) {
            queueDeferred(ps.name, (resStr) => {
              ps.name = resStr;
            });
          }
          for (const ss of v.skillTreeSteps || []) {
            queueDeferred(ss.name, (resStr) => {
              ss.name = resStr;
            });
          }
        }

        for (const sec of extraGuideSections) {
          queueDeferred(sec.heading, (resStr) => {
            sec.heading = resStr;
          });
          queueDeferred(sec.text, (resStr) => {
            sec.text = resStr;
          });
        }

        for (const ch of changelog.slice(0, 6)) {
          queueDeferred(ch.text, (resStr) => {
            ch.text = resStr;
          });
        }

        for (const sec of fallbackSections) {
          queueDeferred(sec.heading, (resStr) => {
            sec.heading = resStr;
          });
          queueDeferred(sec.text, (resStr) => {
            sec.text = resStr;
          });
        }

        if (deferredTasks.length > 0) {
          const needsNetwork = this.translator.hasPendingUncached(deferredTasks.map((x) => x.text));
          if (!needsNetwork) {
            // Already cached on disk/memory -> apply instantly in <5ms
            const translatedList = await this.translator.translateBatch(deferredTasks.map((x) => x.text));
            for (let i = 0; i < deferredTasks.length; i++) {
              deferredTasks[i].setter(translatedList[i]);
            }
          } else {
            translatingNotes = true;
          }
        }
      }

      const modifiedIso = String(post.modifiedIso || post.modified || '');
      const author = String(post.author?.name || post.wpAuthor?.name || plannerProfile?.user?.name || 'Maxroll');
      const classDict = lang === 'eses' ? CLASS_DISPLAY_NAMES_ES : CLASS_DISPLAY_NAMES_EN;

      const hashPayload = {
        v: BUILD_CACHE_VERSION,
        lang,
        modifiedIso,
        title: post.title,
        variantNames: variants.map((v) => v.name),
        gearIds: variants.map((v) => v.gear.map((g) => `${g.slotId}:${g.itemId}:${g.aspect?.nid || 0}`)),
        skills: variants.map((v) => v.skillBar.map((s) => s.id)),
      };
      const contentHash = DiskCache.hashObject(hashPayload);

      const fresh: BuildDetailData = {
        slug,
        url,
        title,
        author,
        classSlug,
        className: classDict[classSlug] || classSlug,
        season,
        modifiedIso,
        plannerUrl,
        introText,
        summaryText,
        variants,
        extraGuideSections: extraGuideSections.length > 0 ? extraGuideSections : undefined,
        fallbackSections,
        changelog,
        contentHash,
        fetchedAt: cached && cached.contentHash === contentHash ? cached.fetchedAt : now,
        lastCheckedAt: now,
        language: lang,
        translatingNotes,
      };

      const changed = !cached || cached.contentHash !== contentHash;

      if (translatingNotes && deferredTasks.length > 0) {
        // Phase 2: translate notes/FAQs in background without blocking initial build display
        void (async () => {
          try {
            const translatedList = await this.translator.translateBatch(deferredTasks.map((x) => x.text));
            for (let i = 0; i < deferredTasks.length; i++) {
              deferredTasks[i].setter(translatedList[i]);
            }
            fresh.translatingNotes = false;
            if (!this.translator.lastBatchHadFailures) {
              void this.cache.writeJsonAsync('builds', cacheKey, fresh);
            }
            this.onBuildUpdated?.(fresh);
          } catch {
            fresh.translatingNotes = false;
            this.onBuildUpdated?.(fresh);
          }
        })();
      } else if (lang !== 'eses' || !this.translator.lastBatchHadFailures) {
        void this.cache.writeJsonAsync('builds', cacheKey, fresh);
      }

      return {
        data: fresh,
        updated: changed && Boolean(cached),
        fromCache: false,
        checkedAt: now,
        changes: [],
      };
    } catch (err: any) {
      if (cached) {
        return {
          data: cached,
          updated: false,
          fromCache: true,
          checkedAt: now,
          changes: [],
          error: err?.message || 'Sin conexión con Maxroll (mostrando caché local)',
        };
      }
      throw err;
    }
  }

  async syncBossLoot(lang: GameLanguage, force = false): Promise<SyncCheckResult<BossLootTableData>> {
    const flightKey = `${lang}_${force ? 'force' : 'auto'}`;
    const existing = this.inFlightBossLoot.get(flightKey);
    if (existing) return existing;

    const task = this.doSyncBossLoot(lang, force);
    this.inFlightBossLoot.set(flightKey, task);
    try {
      return await task;
    } finally {
      this.inFlightBossLoot.delete(flightKey);
    }
  }

  private async doSyncBossLoot(lang: GameLanguage, force: boolean): Promise<SyncCheckResult<BossLootTableData>> {
    const cacheKey = `${BOSS_CACHE_VERSION}_bossloot_${lang}`;
    const cached = this.getCachedBossLoot(lang);
    const now = Date.now();

    try {
      const [lootRes, bossesRes] = await Promise.all([
        fetch(BOSS_LOOT_URL, {
          headers: {
            'User-Agent': USER_AGENT,
            Accept: 'text/html,application/xhtml+xml',
            'Cache-Control': force ? 'no-cache' : 'max-age=0',
          },
          signal: AbortSignal.timeout(15_000),
        }),
        fetch(BOSSES_HUB_URL, {
          headers: {
            'User-Agent': USER_AGENT,
            Accept: 'text/html,application/xhtml+xml',
            'Cache-Control': force ? 'no-cache' : 'max-age=0',
          },
          signal: AbortSignal.timeout(15_000),
        }).catch(() => null),
        this.db.ensureLoaded(lang, force),
        lang === 'eses' ? this.ensureTranslatorGlossary() : Promise.resolve(),
      ]);

      if (!lootRes.ok) throw new Error(`HTTP ${lootRes.status} al cargar tabla de Jefes`);
      const lootHtml = await lootRes.text();
      const remix = extractRemixContext(lootHtml);
      const post = remix?.state?.loaderData?.['branch-posts']?.post;
      if (!post) throw new Error('No se encontró tabla de Jefes en Maxroll');

      const guides: BossGuideCard[] = [];
      const guideUrlByToken = new Map<string, string>();
      if (bossesRes && bossesRes.ok) {
        try {
          const bHtml = await bossesRes.text();
          const bRemix = extractRemixContext(bHtml);
          const groups: any[] = bRemix?.state?.loaderData?.['routes/d4.bosses']?.groups || [];
          for (const g of groups) {
            const gTitle = String(g.title || (lang === 'eses' ? 'Destacados' : 'Featured'));
            for (const it of [...(g.featured || []), ...(g.items || [])]) {
              if (!it?.href || !it?.title) continue;
              const fullUrl = it.href.startsWith('http') ? it.href : `https://maxroll.gg${it.href}`;
              guides.push({
                id: String(it.id || fullUrl),
                groupTitle: gTitle,
                title: String(it.title),
                url: fullUrl,
                imageUrl: it.image || null,
                excerpt: String(it.excerpt || '').trim(),
                lastEditDate: String(it.lastEditDate || ''),
              });
              const norm = String(it.title).toLowerCase().replace(/\bboss\s+guide\b/gi, '').trim();
              guideUrlByToken.set(norm, fullUrl);
            }
          }
        } catch {
          // Non-fatal
        }
      }

      const blocks: any[] = Array.isArray(post.gutenbergBlock) ? post.gutenbergBlock : [];
      const bosses: BossLootEntry[] = [];
      let current: BossLootEntry | null = null;

      const findGuideForBoss = (bossName: string): string | null => {
        const lower = bossName.toLowerCase();
        for (const [token, gUrl] of guideUrlByToken.entries()) {
          if (lower.includes(token) || token.includes(lower.split(',')[0].trim())) {
            return gUrl;
          }
        }
        return null;
      };

      const processColumnBlock = (col: any, boss: BossLootEntry) => {
        const innerBlocks: any[] = Array.isArray(col?.innerBlocks) ? col.innerBlocks : [];
        let activeClassGroup = '';

        for (const cb of innerBlocks) {
          const rawHtml = cb?.innerHTML || '';
          const plain = stripHtml(rawHtml);

          if (cb?.blockName === 'core/image' && !boss.mapImageUrl) {
            const imgM = rawHtml.match(/<img[^>]+src="([^"]+)"/i);
            if (imgM) boss.mapImageUrl = imgM[1];
            const capM = rawHtml.match(/<figcaption[^>]*>([\s\S]*?)<\/figcaption>/i);
            if (capM) boss.locationText = stripHtml(capM[1]);
            continue;
          }

          if (/Element Type/i.test(plain) && !boss.elementType) {
            const em = plain.match(/Element Type\s*:\s*([^\n]+)/i);
            if (em) boss.elementType = em[1].trim();
          }

          if (cb?.blockName === 'core/paragraph' && plain.length < 60) {
            const parsedClass = parseClassLabelFromHeading(plain);
            if (parsedClass) {
              activeClassGroup = parsedClass;
            }
          }

          for (const m of rawHtml.matchAll(/class="d4-item"[^>]*data-d4-id="(\d+)"[^>]*>([^<]+)</g)) {
            const nid = parseInt(m[1], 10);
            const enName = stripHtml(m[2]);
            const resolved = this.db.resolveCatalogItem(nid, enName, lang);
            if (!resolved) continue;

            if (
              /BossSummoning|LairKey|DungeonKey|DungeonSigil/i.test(resolved.key) ||
              /Key|Sigil|Compass/i.test(resolved.baseType)
            ) {
              if (!boss.summonKey) boss.summonKey = resolved.name;
              continue;
            }

            if (
              (resolved.rarity !== 'unique' && resolved.rarity !== 'mythic') ||
              /^(Rune_|mnt_|Collection_|.*Cosmetic)/i.test(resolved.key)
            ) {
              continue;
            }

            if (boss.items.some((x) => x.nid === resolved.nid)) continue;
            const classGroup =
              activeClassGroup ||
              (resolved.classes.length === 1 ? resolved.classes[0] : 'general');

            boss.items.push({
              ...resolved,
              classGroup,
            });
          }

          if (Array.isArray(cb?.innerBlocks) && cb.innerBlocks.length > 0) {
            processColumnBlock(cb, boss);
          }
        }
      };

      for (const b of blocks) {
        if (b?.blockName === 'maxroll/title-separator') {
          const rawTitle = stripHtml(b.attributes?.title || b.attributes?.content || b.innerHTML || '');
          if (!rawTitle || /Boss Trophies/i.test(rawTitle)) {
            current = null;
            continue;
          }
          let category: BossLootEntry['category'] = 'lair_boss';
          if (/^Mythics?$/i.test(rawTitle)) category = 'mythics';
          else if (/Non-Boss/i.test(rawTitle)) category = 'non_boss';
          else if (/New Season/i.test(rawTitle)) category = 'seasonal';

          const localizedName =
            lang === 'eses' ? this.translator.translateTermExact(rawTitle) || rawTitle : rawTitle;

          current = {
            id: slugifyBossName(rawTitle),
            name: localizedName,
            enName: rawTitle,
            category,
            summonKey: '',
            elementType: '',
            locationText: '',
            mapImageUrl: null,
            guideUrl: findGuideForBoss(rawTitle),
            items: [],
          };
          bosses.push(current);
        } else if (current && (b?.blockName === 'advgb/columns' || b?.blockName === 'core/list')) {
          if (b.blockName === 'advgb/columns') {
            for (const col of b.innerBlocks || []) {
              processColumnBlock(col, current);
            }
          } else {
            processColumnBlock({ innerBlocks: [b] }, current);
          }
        }
      }

      const filteredBosses = bosses.filter((b) => b.items.length > 0 || b.summonKey);

      if (lang === 'eses') {
        const toTranslate: { setter: (v: string) => void; text: string }[] = [];
        const queue = (text: string, setter: (v: string) => void) => {
          if (text && text.trim()) toTranslate.push({ text, setter });
        };

        for (const boss of filteredBosses) {
          if (boss.elementType) {
            boss.elementType = this.translator.translateTermExact(boss.elementType) || boss.elementType;
          }
          queue(boss.locationText, (v) => {
            boss.locationText = v;
          });
        }

        for (const g of guides) {
          g.groupTitle = this.translator.translateTermExact(g.groupTitle) || g.groupTitle;
          g.title = this.translator.translateBuildName(g.title);
          queue(g.excerpt, (v) => {
            g.excerpt = v;
          });
        }

        if (toTranslate.length > 0) {
          const translatedList = await this.translator.translateBatch(toTranslate.map((x) => x.text));
          for (let i = 0; i < toTranslate.length; i++) {
            toTranslate[i].setter(translatedList[i]);
          }
        }
      }

      const modifiedIso = String(post.modifiedIso || post.modified || '');
      const contentHash = DiskCache.hashObject({
        v: BOSS_CACHE_VERSION,
        modifiedIso,
        lang,
        counts: filteredBosses.map((b) => `${b.id}:${b.items.length}`),
      });

      const fresh: BossLootTableData = {
        title:
          lang === 'eses'
            ? 'Jefes de Guarida & Target Farming'
            : String(post.title || 'Boss Loot Table & Target Farming'),
        url: BOSS_LOOT_URL,
        modifiedIso,
        bosses: filteredBosses,
        guides,
        language: lang,
        contentHash,
        fetchedAt: cached && cached.contentHash === contentHash ? cached.fetchedAt : now,
        lastCheckedAt: now,
      };

      const changed = !cached || cached.contentHash !== contentHash;
      if (lang !== 'eses' || !this.translator.lastBatchHadFailures) {
        this.cache.writeJson('bossloot', cacheKey, fresh);
      }

      return {
        data: fresh,
        updated: changed && Boolean(cached),
        fromCache: false,
        checkedAt: now,
        changes: [],
      };
    } catch (err: any) {
      if (cached) {
        return {
          data: cached,
          updated: false,
          fromCache: true,
          checkedAt: now,
          changes: [],
          error: err?.message || 'Sin conexión con Maxroll (mostrando caché local)',
        };
      }
      throw err;
    }
  }

  async syncD4Hub(lang: GameLanguage = 'eses', force = false): Promise<SyncCheckResult<D4HubData>> {
    const flightKey = `${lang}_${force ? 'force' : 'auto'}`;
    const existing = this.inFlightHub.get(flightKey);
    if (existing) return existing;

    const task = this.doSyncD4Hub(lang, force);
    this.inFlightHub.set(flightKey, task);
    try {
      return await task;
    } finally {
      this.inFlightHub.delete(flightKey);
    }
  }

  private async doSyncD4Hub(lang: GameLanguage, force: boolean): Promise<SyncCheckResult<D4HubData>> {
    const cacheKey = `${HUB_CACHE_VERSION}_d4_home_${lang}`;
    const cached = this.getCachedD4Hub(lang);
    const now = Date.now();

    try {
      const [res] = await Promise.all([
        fetch(D4_HOME_URL, {
          headers: {
            'User-Agent': USER_AGENT,
            Accept: 'text/html,application/xhtml+xml',
            'Cache-Control': force ? 'no-cache' : 'max-age=0',
          },
          signal: AbortSignal.timeout(15_000),
        }),
        lang === 'eses' ? this.ensureTranslatorGlossary() : Promise.resolve(),
      ]);

      if (!res.ok) throw new Error(`HTTP ${res.status} al cargar Maxroll D4`);
      const html = await res.text();
      const remix = extractRemixContext(html);
      const home = remix?.state?.loaderData?.['home-d4'];
      if (!home) throw new Error('No se encontró home-d4 en Maxroll');

      const mapArticle = (raw: any): D4NewsArticle | null => {
        if (!raw?.post_title) return null;
        const rawUrl = raw.permalink || raw.url || raw.slug || '';
        const url = rawUrl.startsWith('http')
          ? rawUrl
          : rawUrl.startsWith('/')
            ? `https://maxroll.gg${rawUrl}`
            : rawUrl
              ? `https://maxroll.gg/d4/news/${rawUrl}`
              : D4_HOME_URL;
        const img = raw.images?.large?.source_url || raw.images?.full?.source_url || raw.image || null;
        const tags: string[] = [];
        if (Array.isArray(raw.taxonomies?.category)) tags.push(...raw.taxonomies.category);
        if (Array.isArray(raw.taxonomies?.post_tag)) tags.push(...raw.taxonomies.post_tag);

        return {
          id: String(raw.id || raw.post_title),
          title: stripHtml(String(raw.post_title)),
          excerpt: stripHtml(String(raw.excerpt || '')),
          author: String(raw.post_author?.display_name || 'Maxroll'),
          dateFormatted: String(raw.post_modified_formatted || raw.post_date_formatted || ''),
          imageUrl: img,
          url,
          tags: tags.slice(0, 3),
        };
      };

      const featuredNews = (Array.isArray(home.featuredNews) ? home.featuredNews : [])
        .map(mapArticle)
        .filter(Boolean) as D4NewsArticle[];
      const seasonalNews = (Array.isArray(home.seasonalNews) ? home.seasonalNews : [])
        .map(mapArticle)
        .filter(Boolean) as D4NewsArticle[];

      if (lang === 'eses') {
        const all = [...featuredNews, ...seasonalNews];
        const texts: string[] = [];
        for (const a of all) {
          texts.push(a.title, a.excerpt);
        }
        const translated = await this.translator.translateBatch(texts);
        for (let i = 0; i < all.length; i++) {
          all[i].title = translated[i * 2] || all[i].title;
          all[i].excerpt = translated[i * 2 + 1] || all[i].excerpt;
        }
      }

      const contentHash = DiskCache.hashObject({
        v: HUB_CACHE_VERSION,
        lang,
        f: featuredNews.map((n) => `${n.id}:${n.dateFormatted}`),
        s: seasonalNews.map((n) => `${n.id}:${n.dateFormatted}`),
      });

      const fresh: D4HubData = {
        featuredNews,
        seasonalNews,
        language: lang,
        fetchedAt: cached && cached.contentHash === contentHash ? cached.fetchedAt : now,
        lastCheckedAt: now,
        contentHash,
      };

      const changed = !cached || cached.contentHash !== contentHash;
      if (lang !== 'eses' || !this.translator.lastBatchHadFailures) {
        this.cache.writeJson('hub', cacheKey, fresh);
      }

      return {
        data: fresh,
        updated: changed && Boolean(cached),
        fromCache: false,
        checkedAt: now,
        changes: [],
      };
    } catch (err: any) {
      if (cached) {
        return {
          data: cached,
          updated: false,
          fromCache: true,
          checkedAt: now,
          changes: [],
          error: err?.message || 'Sin conexión con Maxroll (mostrando caché local)',
        };
      }
      throw err;
    }
  }
}
