import { DiskCache } from './cache';

export type GameLanguage = 'eses' | 'enus';

interface RawGameData {
  version?: string;
  affixes?: Record<string, any>;
  oldAffixes?: Record<string, any>;
  items?: Record<string, any>;
  skills?: Record<string, any>;
  attributes?: Record<string, any>;
  classes?: Record<string, any>;
  mercenaries?: Record<string, any>;
  itemTypes?: Record<string, any>;
  skillCategories?: Record<string, any>;
  skillTags?: Record<string, any>;
  itemRequirements?: Record<string, any>;
  itemSets?: Record<string, any>;
}

interface RawStringsData {
  affixes?: Record<string, any>;
  items?: Record<string, any>;
  skills?: Record<string, any>;
  classes?: Record<string, any>;
  mercenaries?: Record<string, any>;
  attributeDescriptions?: Record<string, string>;
  itemTypes?: Record<string, any>;
  skillCategories?: Record<string, string[]>;
  skillTags?: Record<string, { name?: string; desc?: string }>;
  itemRequirements?: Record<string, { name?: string; text?: string }>;
  itemSets?: Record<string, { name?: string }>;
  paragonGlyphs?: Record<string, { name?: string; desc?: string }>;
  paragonBoards?: Record<string, { name?: string }>;
  uiStrings?: Record<string, Record<string, string>>;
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
  iconUrl: string | null;
  aspect: ResolvedAspect | null;
  explicits: ResolvedAffix[];
  tempered: ResolvedAffix[];
  sockets: ResolvedSocketItem[];
  farmSources?: string[];
}

export interface ResolvedStatPriority {
  name: string;
  count: number;
  slots: string[];
}

export interface BuildVariantData {
  name: string;
  level: number;
  skillBar: ResolvedSkill[];
  enchants: ResolvedSkill[];
  gear: ResolvedGearItem[];
  talisman: ResolvedGearItem[];
  aspectsSummary: { slotName: string; aspect: ResolvedAspect }[];
  statPriorities: ResolvedStatPriority[];
  mercenary: {
    primary?: string;
    reinforcement?: string;
  };
  notes: {
    equipment: string;
    skills: string;
    paragon: string;
    general: string;
  };
  faqs: { title: string; answer: string }[];
}

export interface ResolvedCatalogItem {
  nid: number;
  key: string;
  name: string;
  enName: string;
  baseType: string;
  rarity: 'mythic' | 'unique' | 'set' | 'legendary' | 'rare';
  iconUrl: string | null;
  classes: string[];
  uniquePower: string;
}

const CDN_BASE = 'https://assets-ng.maxroll.gg/d4-tools';
const DB_MAX_AGE_MS = 12 * 60 * 60 * 1000; // 12h soft refresh

/**
 * Strip unused heavy sections/fields from raw data.min.json (~9.3 MB -> ~2.0 MB)
 * to drastically cut RAM footprint and JSON parse latency on low-spec PCs.
 */
function slimCoreGameData(raw: RawGameData): RawGameData {
  const slimAffixMap = (src?: Record<string, any>) => {
    if (!src) return undefined;
    const out: Record<string, any> = {};
    for (const [k, v] of Object.entries(src)) {
      if (!v || typeof v !== 'object') continue;
      const attrs = Array.isArray(v.attributes)
        ? v.attributes.map((a: any) => {
            const slimA: Record<string, any> = { id: a.id };
            if (a.param !== undefined) slimA.param = a.param;
            if (a.value !== undefined) slimA.value = a.value;
            return slimA;
          })
        : undefined;
      const entry: Record<string, any> = { id: v.id };
      if (attrs && attrs.length > 0) entry.attributes = attrs;
      if (v.icon) entry.icon = v.icon;
      out[k] = entry;
    }
    return out;
  };

  const slimItems: Record<string, any> = {};
  for (const [k, v] of Object.entries(raw.items || {})) {
    if (!v || typeof v !== 'object') continue;
    const entry: Record<string, any> = { id: v.id };
    if (v.type) entry.type = v.type;
    if (v.magicType !== undefined) entry.magicType = v.magicType;
    if (v.image) entry.image = v.image;
    if (v.affix) entry.affix = v.affix;
    if (v.set) entry.set = v.set;
    if (Array.isArray(v.classFilter)) entry.classFilter = v.classFilter;
    if (Array.isArray(v.explicits) && v.explicits.length > 0) entry.explicits = [v.explicits[0]];
    slimItems[k] = entry;
  }

  const slimSkills: Record<string, any> = {};
  for (const [k, v] of Object.entries(raw.skills || {})) {
    if (!v || typeof v !== 'object') continue;
    const firstIcon = Array.isArray(v.icons) ? v.icons.find((n: number) => n > 0) : undefined;
    const entry: Record<string, any> = { id: v.id };
    if (firstIcon) entry.icons = [firstIcon];
    if (typeof v.category === 'number') entry.category = v.category;
    if (typeof v.class === 'number') entry.class = v.class;
    slimSkills[k] = entry;
  }

  const slimSkillTags: Record<string, any> = {};
  for (const k of Object.keys(raw.skillTags || {})) {
    slimSkillTags[k] = 1;
  }

  return {
    version: raw.version,
    affixes: slimAffixMap(raw.affixes),
    oldAffixes: slimAffixMap(raw.oldAffixes),
    items: slimItems,
    skills: slimSkills,
    attributes: raw.attributes,
    skillTags: slimSkillTags,
  };
}

/**
 * Strip unused sections from data.<lang>.json (~3.8 MB -> ~2.1 MB) for faster load & lower RAM.
 */
function slimStringsData(raw: RawStringsData): RawStringsData {
  const slimSkills: Record<string, any> = {};
  for (const [k, v] of Object.entries(raw.skills || {})) {
    if (!v || typeof v !== 'object') continue;
    const entry: Record<string, any> = {};
    if (v.name) entry.name = v.name;
    if (v.desc) entry.desc = v.desc;
    slimSkills[k] = entry;
  }

  const slimItems: Record<string, any> = {};
  for (const [k, v] of Object.entries(raw.items || {})) {
    if (!v || typeof v !== 'object') continue;
    const entry: Record<string, any> = {};
    if (v.name) entry.name = v.name;
    if (v.rune?.desc) entry.rune = { desc: v.rune.desc };
    if (Array.isArray(v.socketedEffects) && v.socketedEffects.length > 0) {
      entry.socketedEffects = v.socketedEffects.slice(0, 2).map((e: any) => ({ label: e.label }));
    }
    slimItems[k] = entry;
  }

  const slimSkillTags: Record<string, { name?: string }> = {};
  for (const [k, v] of Object.entries(raw.skillTags || {})) {
    if (v?.name) slimSkillTags[k] = { name: v.name };
  }

  return {
    affixes: raw.affixes,
    items: slimItems,
    skills: slimSkills,
    mercenaries: raw.mercenaries,
    attributeDescriptions: raw.attributeDescriptions,
    itemTypes: raw.itemTypes,
    skillCategories: raw.skillCategories,
    skillTags: slimSkillTags,
    itemRequirements: raw.itemRequirements,
    itemSets: raw.itemSets,
    paragonGlyphs: raw.paragonGlyphs,
    paragonBoards: raw.paragonBoards,
    uiStrings: raw.uiStrings,
  };
}

const SLOT_LABELS_ES: Record<string, string> = {
  '4': 'Yelmo',
  '5': 'Pecho',
  '6': 'Mano sec. / Arma',
  '7': 'Arma principal',
  '8': 'Arma 2M Contund.',
  '9': 'Arma 2M Cortante',
  '10': 'Mano Izquierda',
  '11': 'Mano Derecha',
  '12': 'Arma a Distancia',
  '13': 'Guantes',
  '14': 'Pantalones',
  '15': 'Botas',
  '16': 'Anillo 1',
  '17': 'Anillo 2',
  '18': 'Amuleto',
  '20': 'Talismán · Sello',
  '21': 'Talismán · Amuleto 1',
  '22': 'Talismán · Amuleto 2',
  '23': 'Talismán · Amuleto 3',
  '24': 'Talismán · Amuleto 4',
  '25': 'Talismán · Amuleto 5',
  '26': 'Talismán · Amuleto 6',
};

const SLOT_LABELS_EN: Record<string, string> = {
  '4': 'Helm',
  '5': 'Chest',
  '6': 'Offhand / Weapon',
  '7': 'Main Hand',
  '8': '2H Bludgeoning',
  '9': '2H Slashing',
  '10': 'Left Hand',
  '11': 'Right Hand',
  '12': 'Ranged Weapon',
  '13': 'Gloves',
  '14': 'Pants',
  '15': 'Boots',
  '16': 'Ring 1',
  '17': 'Ring 2',
  '18': 'Amulet',
  '20': 'Talisman · Seal',
  '21': 'Talisman · Charm 1',
  '22': 'Talisman · Charm 2',
  '23': 'Talisman · Charm 3',
  '24': 'Talisman · Charm 4',
  '25': 'Talisman · Charm 5',
  '26': 'Talisman · Charm 6',
};

const CLASS_SLUGS_BY_IDX = [
  'sorcerer',
  'druid',
  'barbarian',
  'rogue',
  'necromancer',
  'spiritborn',
  'paladin',
  'warlock',
];

const SLOT_ORDER = ['4', '5', '13', '14', '15', '7', '6', '8', '9', '10', '11', '12', '18', '16', '17'];
const TALISMAN_SLOTS = ['20', '21', '22', '23', '24', '25', '26'];

const ATTR_FALLBACK_NAMES_EN: Record<string, string> = {
  Strength: 'Strength',
  Intelligence: 'Intelligence',
  Willpower: 'Willpower',
  Dexterity: 'Dexterity',
  Plus_All_Stats: 'All Stats',
  Hitpoints_Max_Bonus: 'Maximum Life',
  Hitpoints_Max_Percent_Bonus: 'Maximum Life %',
  Flat_Hitpoints_Max_Bonus_Unscaled_By_Player_Health: 'Maximum Life',
  Flat_Hitpoints_On_Hit_Unscaled_By_Player_Health: 'Life on Hit',
  Cooldown_Reduction: 'Cooldown Reduction',
  Power_Cooldown_Reduction_Percent_All: 'Cooldown Reduction',
  Attack_Speed: 'Attack Speed',
  Attacks_Per_Second_Percent: 'Attack Speed',
  Crit_Percent_Bonus_Capped: 'Critical Strike Chance',
  Crit_Damage_Percent: 'Critical Strike Damage',
  Damage_Type_Percent_Bonus: 'Elemental Damage',
  Damage_Percent_Bonus_Vs_Vulnerable: 'Vulnerable Damage',
  Damage_Percent_Bonus_Vs_Close: 'Damage to Close Enemies',
  Damage_Percent_Bonus_Vs_Distant: 'Damage to Distant Enemies',
  Overpower_Damage_Percent: 'Overpower Damage',
  Movement_Bonus_Total: 'Movement Speed',
  Armor_Item: 'Armor',
  Armor_Bonus: 'Armor',
  Armor_Bonus_Percent: 'Total Armor %',
  Resistance_All: 'Resistance to All Elements',
  Resistance: 'Elemental Resistance',
  Resource_Max_Bonus: 'Maximum Resource',
  Resource_Cost_Reduction_Percent: 'Resource Cost Reduction',
  Lucky_Hit_Chance_Bonus: 'Lucky Hit Chance',
  Dodge_Chance: 'Dodge Chance',
  Thorns_Fixed: 'Thorns',
  Thorns_Flat: 'Thorns',
  Damage_Reduction: 'Damage Reduction',
  Skill_Rank_Bonus: 'Skill Ranks',
  Passive_Rank_Bonus: 'Passive Ranks',
  Healing_Received_Percent: 'Healing Received',
  Barrier_Generation_Percent: 'Barrier Generation',
  Fortify_Generation_Percent: 'Fortify Generation',
};

const ATTR_FALLBACK_NAMES_ES: Record<string, string> = {
  Strength: 'Fuerza',
  Intelligence: 'Inteligencia',
  Willpower: 'Voluntad',
  Dexterity: 'Destreza',
  Plus_All_Stats: 'Todas las estadísticas',
  Hitpoints_Max_Bonus: 'Vida máxima',
  Hitpoints_Max_Percent_Bonus: 'Vida máxima %',
  Flat_Hitpoints_Max_Bonus_Unscaled_By_Player_Health: 'Vida máxima',
  Flat_Hitpoints_On_Hit_Unscaled_By_Player_Health: 'Vida por golpe',
  Cooldown_Reduction: 'Reducción de tiempo de reutilización',
  Power_Cooldown_Reduction_Percent_All: 'Reducción de tiempo de reutilización',
  Attack_Speed: 'Velocidad de ataque',
  Attacks_Per_Second_Percent: 'Velocidad de ataque',
  Crit_Percent_Bonus_Capped: 'Probabilidad de golpe crítico',
  Crit_Damage_Percent: 'Daño de golpe crítico',
  Damage_Type_Percent_Bonus: 'Daño elemental',
  Damage_Percent_Bonus_Vs_Vulnerable: 'Daño por vulnerabilidad',
  Damage_Percent_Bonus_Vs_Close: 'Daño a enemigos cercanos',
  Damage_Percent_Bonus_Vs_Distant: 'Daño a enemigos lejanos',
  Overpower_Damage_Percent: 'Daño de arrollamiento',
  Movement_Bonus_Total: 'Velocidad de movimiento',
  Armor_Item: 'Armadura',
  Armor_Bonus: 'Armadura',
  Armor_Bonus_Percent: 'Armadura total %',
  Resistance_All: 'Resistencia a todos los elementos',
  Resistance: 'Resistencia elemental',
  Resource_Max_Bonus: 'Recurso máximo',
  Resource_Cost_Reduction_Percent: 'Reducción de coste de recursos',
  Lucky_Hit_Chance_Bonus: 'Probabilidad de golpe de suerte',
  Dodge_Chance: 'Probabilidad de esquivar',
  Thorns_Fixed: 'Espinas',
  Thorns_Flat: 'Espinas',
  Damage_Reduction: 'Reducción de daño',
  Skill_Rank_Bonus: 'Rangos de habilidad',
  Passive_Rank_Bonus: 'Rangos de pasiva',
  Healing_Received_Percent: 'Curación recibida',
  Barrier_Generation_Percent: 'Generación de barrera',
  Fortify_Generation_Percent: 'Generación de fortificación',
};

export function iconUrl(iconId?: number | null): string | null {
  if (!iconId || iconId <= 0) return null;
  return `${CDN_BASE}/images/webp/${iconId}.webp`;
}

/**
 * Blizzard D4 lowercase DJB2 hash (seed 0) used for skillTags paramType=33.
 */
export function blizzHash(str: string): number {
  let h = 0;
  const s = str.toLowerCase();
  for (let i = 0; i < s.length; i++) {
    h = ((h << 5) + h + s.charCodeAt(i)) | 0;
  }
  return h;
}

/**
 * Clean Blizzard localization grammar tags like:
 * - "[ms]Peto" -> "Peto"
 * - "[ms]Íntegro[fs]Íntegra" -> "Íntegro"
 * - "[ms]Íntegro|[fs]Íntegra" -> "Íntegro"
 * - "[fs]poderosa[ms]poderoso[fp]poderosas[mp]poderosos" -> "poderoso"
 */
export function cleanGenderTags(raw?: string | null): string {
  if (!raw) return '';
  let text = String(raw).replace(/\u00a0/g, ' ').trim();
  if (!text) return '';

  // Handle pipe-separated gender variants like "[ms]Íntegro|[fs]Íntegra"
  if (text.includes('|') && /\[(?:ms|fs|mp|fp|ns|np|p)\]/i.test(text)) {
    const parts = text.split('|').map((p) => p.trim()).filter(Boolean);
    const msPart = parts.find((p) => /\[ms\]/i.test(p));
    const chosen = msPart || parts[0] || '';
    text = chosen;
  }

  // Handle concatenated gender variants like "[ms]Íntegro[fs]Íntegra" or "[fs]poderosa[ms]poderoso..."
  const tagMatches = [...text.matchAll(/\[(ms|fs|mp|fp|ns|np|p)\]/gi)];
  if (tagMatches.length >= 2) {
    const segments: { tag: string; value: string }[] = [];
    for (let i = 0; i < tagMatches.length; i++) {
      const m = tagMatches[i];
      const tag = m[1].toLowerCase();
      const start = (m.index ?? 0) + m[0].length;
      const end = i + 1 < tagMatches.length ? (tagMatches[i + 1].index ?? text.length) : text.length;
      const val = text.slice(start, end).replace(/\|$/, '').trim();
      if (val) segments.push({ tag, value: val });
    }
    if (segments.length > 0) {
      const prefixBeforeFirst = text.slice(0, tagMatches[0].index ?? 0).trim();
      const preferred =
        segments.find((s) => s.tag === 'ms') ||
        segments.find((s) => s.tag === 'fs') ||
        segments.find((s) => s.tag === 'ns') ||
        segments[0];
      text = prefixBeforeFirst ? `${prefixBeforeFirst} ${preferred.value}` : preferred.value;
    }
  }

  return text
    .replace(/\[(?:ms|fs|mp|fp|ns|np|p)\]/gi, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

interface MarkupContext {
  values?: number[];
  vars?: Record<string, number>;
  paramText?: string;
  isMythic?: boolean;
  lang?: GameLanguage;
}

/**
 * Safe recursive-descent arithmetic evaluator for Blizzard formula expressions:
 * supports numbers, identifiers, +, -, *, /, parentheses.
 */
function evalArithmeticExpr(expr: string, vars: Record<string, number>): number | null {
  const s = expr.replace(/\s+/g, '');
  let pos = 0;

  function parseAddSub(): number | null {
    let left = parseMulDiv();
    if (left === null) return null;
    while (pos < s.length && (s[pos] === '+' || s[pos] === '-')) {
      const op = s[pos++];
      const right = parseMulDiv();
      if (right === null) return null;
      left = op === '+' ? left + right : left - right;
    }
    return left;
  }

  function parseMulDiv(): number | null {
    let left = parseUnary();
    if (left === null) return null;
    while (pos < s.length && (s[pos] === '*' || s[pos] === '/')) {
      const op = s[pos++];
      const right = parseUnary();
      if (right === null) return null;
      if (op === '/') {
        if (right === 0) return 0;
        left = left / right;
      } else {
        left = left * right;
      }
    }
    return left;
  }

  function parseUnary(): number | null {
    if (pos < s.length && s[pos] === '+') {
      pos++;
      return parseUnary();
    }
    if (pos < s.length && s[pos] === '-') {
      pos++;
      const v = parseUnary();
      return v === null ? null : -v;
    }
    return parsePrimary();
  }

  function parsePrimary(): number | null {
    if (pos >= s.length) return null;
    if (s[pos] === '(') {
      pos++;
      const val = parseAddSub();
      if (val === null || s[pos] !== ')') return null;
      pos++;
      return val;
    }

    // Number literal
    const numMatch = s.slice(pos).match(/^\d+(?:\.\d+)?/);
    if (numMatch) {
      pos += numMatch[0].length;
      return parseFloat(numMatch[0]);
    }

    // Identifier (including dotted or quoted Blizzard tokens like Affix."Static Value 0" normalized earlier)
    const idMatch = s.slice(pos).match(/^[A-Za-z_][A-Za-z0-9_.]*/);
    if (idMatch) {
      pos += idMatch[0].length;
      const ident = idMatch[0];
      if (ident in vars && typeof vars[ident] === 'number' && !Number.isNaN(vars[ident])) {
        return vars[ident];
      }
      const lower = ident.toLowerCase();
      for (const [k, v] of Object.entries(vars)) {
        if (k.toLowerCase() === lower && !Number.isNaN(v)) return v;
      }
      return null;
    }

    return null;
  }

  const res = parseAddSub();
  if (res === null || pos !== s.length || Number.isNaN(res) || !Number.isFinite(res)) {
    return null;
  }
  return res;
}

function formatBlizzNumber(num: number, fmt: string): string {
  const isPct = fmt.includes('%');
  const isMult = fmt.includes('x');
  const isAddTag = fmt.includes('+');
  const isSigned = fmt.includes('~');
  const decMatch = fmt.match(/(\d)/);

  let decimals = 0;
  if (decMatch) {
    decimals = parseInt(decMatch[1], 10);
  } else if (Math.abs(num) > 0 && Math.abs(num) < 10 && !Number.isInteger(num)) {
    decimals = 1;
  }

  const factor = Math.pow(10, decimals);
  const rounded = Math.round(num * factor) / factor;

  // Format nicely without trailing ".0"
  let numStr =
    decimals > 0
      ? Number(rounded.toFixed(decimals)).toString()
      : Math.round(rounded).toString();

  if (isSigned && rounded >= 0) {
    numStr = `+${numStr}`;
  }

  if (isPct) {
    if (isMult) return `${numStr}%[x]`;
    if (isAddTag) return `${numStr}%[+]`;
    return `${numStr}%`;
  }

  return numStr;
}

export function cleanBlizzardMarkup(raw: string, valuesOrCtx?: number[] | MarkupContext): string {
  if (!raw) return '';

  const ctx: MarkupContext = Array.isArray(valuesOrCtx)
    ? { values: valuesOrCtx }
    : valuesOrCtx || {};

  const values = ctx.values || [];
  const vars: Record<string, number> = { ...(ctx.vars || {}) };
  const lang: GameLanguage = ctx.lang || 'eses';
  const isMythic = Boolean(ctx.isMythic);

  // Populate fallback Affix_Value_N / Affix_Flat_Value_N / Static_Value_N if not already mapped
  for (let i = 0; i < values.length; i++) {
    const v = values[i];
    if (typeof v !== 'number' || Number.isNaN(v)) continue;
    if (vars[`Affix_Value_${i + 1}`] === undefined) vars[`Affix_Value_${i + 1}`] = v;
    if (vars[`Affix_Flat_Value_${i + 1}`] === undefined) vars[`Affix_Flat_Value_${i + 1}`] = v;
    if (vars[`Static_Value_${i}`] === undefined) vars[`Static_Value_${i}`] = v;
    if (vars[`value${i + 1}`] === undefined) vars[`value${i + 1}`] = v;
  }
  if (values.length > 0 && typeof values[0] === 'number' && !Number.isNaN(values[0])) {
    if (vars.value === undefined) vars.value = values[0];
  }

  let text = raw.replace(/\u00a0/g, ' ');

  // Preserve Blizzard literal escaped brackets ([x\], \[x], \[x\], [+\], \[+], \[+\])
  text = text
    .replace(/\\?\[x\\?\]/g, '@@ESC_X@@')
    .replace(/\\?\[\+\\?\]/g, '@@ESC_PLUS@@');

  // Resolve innermost {if:COND}A{else}B{/if} and {if:COND}A{/if} without crossing sibling/nested {if:} blocks
  for (let pass = 0; pass < 6; pass++) {
    const before = text;
    text = text.replace(
      /\{if:([^}]+)\}((?:(?!\{(?:\/)?if\b|\{else\})[\s\S])*?)\{else\}((?:(?!\{(?:\/)?if\b|\{else\})[\s\S])*?)\{\/if\}/g,
      (_m, cond, branchA, branchB) => {
        if (/^IsMythic$/i.test(cond.trim())) {
          return isMythic ? branchA : branchB;
        }
        if (/ADVANCED_TOOLTIP|AffixIsEquipped/i.test(cond)) {
          return branchB;
        }
        return branchA;
      }
    );
    text = text.replace(
      /\{if:([^}]+)\}((?:(?!\{(?:\/)?if\b|\{else\})[\s\S])*?)\{\/if\}/g,
      (_m, cond, branchA) => {
        if (/^IsMythic$/i.test(cond.trim())) {
          return isMythic ? branchA : '';
        }
        if (/ADVANCED_TOOLTIP|AffixIsEquipped/i.test(cond)) {
          return '';
        }
        return branchA;
      }
    );
    if (text === before) break;
  }
  // Clean any stray unclosed conditional tags
  text = text.replace(/\{if:[^}]+\}|\{else\}|\{\/if\}/g, '');

  // Handle attribute parameter substitution ({value1} is param when paramText is present and {value2} is the numeric value)
  if (ctx.paramText) {
    // If template has {value2}, {value2} is values[0] and {value1} is the text parameter
    if (/\{value2\}/i.test(text)) {
      if (values.length > 0 && typeof values[0] === 'number') {
        vars.value2 = values[0];
        vars.value = values[0];
      }
      text = text.replace(/\{value1\}/gi, ctx.paramText);
    } else if (/\{value1\}/i.test(text) && /\{value\}/i.test(text)) {
      text = text.replace(/\{value1\}/gi, ctx.paramText);
    }
  }

  // Evaluate ALL bracketed Blizzard expressions: [expr|fmt|] or [expr]
  text = text.replace(/\[([^\[\]]+)\]/g, (full, inner: string) => {
    // Leave gender tags alone for now (handled cleanly afterward)
    if (/^(?:ms|fs|mp|fp|ns|np|p)$/i.test(inner.trim())) {
      return full;
    }

    const pipeIdx = inner.indexOf('|');
    let expr = pipeIdx >= 0 ? inner.slice(0, pipeIdx).trim() : inner.trim();
    const fmt = pipeIdx >= 0 ? inner.slice(pipeIdx + 1).replace(/\|$/, '').trim() : '';

    // Normalize Blizzard quoted static value syntax: Affix."Static Value 0" -> Static_Value_0
    expr = expr.replace(/Affix\."Static\s+Value\s+(\d+)"/gi, 'Static_Value_$1');
    // Normalize {value}, {value1}, {value2} inside bracket expressions
    expr = expr.replace(/\{value(\d*)\}/gi, (_m, n) => (n ? `value${n}` : 'value'));

    // Special case: Weapon_Damage expressions with Affix_Value_N multiplier
    if (/Weapon_Damage_Min_Total/i.test(expr)) {
      const mAff = expr.match(/Affix_Value_(\d+)/);
      const multVal = mAff ? vars[`Affix_Value_${mAff[1]}`] : undefined;
      if (typeof multVal === 'number' && !Number.isNaN(multVal)) {
        const pct = Math.round(multVal * 100);
        return lang === 'eses' ? `${pct}% de daño de arma` : `${pct}% weapon damage`;
      }
      const mConst = expr.match(/\)\s*\*\s*(\d+(?:\.\d+)?)/);
      if (mConst) {
        const pct = Math.round(parseFloat(mConst[1]) * 100);
        return lang === 'eses' ? `${pct}% de daño de arma` : `${pct}% weapon damage`;
      }
      return lang === 'eses' ? 'daño de arma' : 'weapon damage';
    }

    const val = evalArithmeticExpr(expr, vars);
    if (val !== null) {
      return formatBlizzNumber(val, fmt);
    }

    // Fallback: if expression contains Affix_Flat_Value_N or Affix_Value_N anywhere, extract it
    const flatM = expr.match(/Affix_Flat_Value_(\d+)/i);
    if (flatM) {
      const fv = vars[`Affix_Flat_Value_${flatM[1]}`] ?? values[0];
      if (typeof fv === 'number') return formatBlizzNumber(fv, fmt);
    }
    const valM = expr.match(/Affix_Value_(\d+)/i);
    if (valM) {
      const av = vars[`Affix_Value_${valM[1]}`] ?? values[0];
      if (typeof av === 'number') return formatBlizzNumber(av, fmt);
    }

    // If it was a complex live-stat formula (e.g. Skill_Rank_Bonus(N) or Power_Duration_Bonus_Pct(N)),
    // avoid dumping ugly internal variable names into the UI.
    if (pipeIdx >= 0 || /[A-Z_]{3,}\(/.test(expr) || /Affix|Static_Value|Power_|Skill_|Resource_|Hitpoints_/i.test(expr)) {
      return fmt.includes('%') ? '#%' : '#';
    }

    return full;
  });

  // Replace standalone bare {value}, {value1}, {value2}, {value%} placeholders
  text = text.replace(/\{value(\d*)(%?)\}/gi, (_m, idxStr, pctSign) => {
    const key = idxStr ? `value${idxStr}` : 'value';
    const v = vars[key];
    if (v === undefined || Number.isNaN(v)) return '#';
    return formatBlizzNumber(v, pctSign ? '%' : '');
  });

  // Clean Blizzard gender tags
  text = text.replace(/\[(?:ms|fs|mp|fp|ns|np|p)\]/gi, '');

  // Strip remaining Blizzard color/style/icon tags
  text = text.replace(/\{icon:[^}]+\}/g, '• ');
  text = text.replace(/\{\/?c(?::[A-Fa-f0-9]+)?\}/g, '');
  text = text.replace(/\{s\d+\}/g, '#');
  text = text.replace(/\{\/?[a-zA-Z0-9_]+\}/g, '');
  text = text.replace(/\{\/c\]/g, '');

  // Restore escaped literal tags
  text = text.replace(/@@ESC_X@@/g, '[x]').replace(/@@ESC_PLUS@@/g, '[+]');

  // Clean whitespace, missing space after %, and unsimulated live-stat "Bonus actual: #%" lines
  text = text
    .replace(/\r\n/g, '\n')
    .replace(/(\d%(?:\[[x+]\])?)([a-zA-ZáéíóúñÁÉÍÓÚÑ])/g, '$1 $2')
    .replace(/\n*(?:Bonus actual|Current Bonus)\s*:\s*#%?\.?/gi, '')
    .replace(/[ \t]{2,}/g, ' ')
    .replace(/ +([,.;:])/g, '$1')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

  return text;
}

function humanizeKey(key: string): string {
  return key
    .replace(/^(S\d+|X\d+|Tempering|Tempered|Affix|INHERENT|Generic|Sorcerer|Barbarian|Druid|Necromancer|Rogue|Spiritborn|Paladin|Warlock)_+/gi, '')
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .replace(/_/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function extractStatLabelFromText(text: string, fallback: string): string {
  if (!text) return fallback;
  let s = text
    .replace(/^[+\-x×]?\d+(?:[.,]\d+)?%?(?:\[[x+]\])?\s*/i, '')
    .replace(/^(?:de\s+|a\s+|a las\s+|a los\s+|al\s+|en\s+)/i, '')
    .replace(/\s+[x×][+\-]?\d+(?:[.,]\d+)?%?$/i, '')
    .replace(/\s+[+\-]?\d+(?:[.,]\d+)?%?$/i, '')
    .trim();
  if (!s || s.length < 2) return fallback;
  return s.charAt(0).toUpperCase() + s.slice(1);
}

export function extractLexicalText(node: any): string {
  if (!node) return '';
  if (typeof node === 'string') return node;
  if (Array.isArray(node)) {
    return node.map(extractLexicalText).filter(Boolean).join('');
  }
  if (typeof node !== 'object') return '';

  if (node.root) {
    return extractLexicalText(node.root).replace(/\n{3,}/g, '\n\n').trim();
  }

  const type = node.type;
  if (type === 'text' || type === 'embed') {
    return typeof node.text === 'string' ? node.text : '';
  }
  if (type === 'linebreak') return '\n';

  const childrenText = Array.isArray(node.children)
    ? node.children.map(extractLexicalText).join('')
    : typeof node.children === 'string'
      ? node.children
      : '';

  if (!childrenText.trim()) return '';

  if (type === 'heading') {
    return `\n## ${childrenText.trim()}\n`;
  }
  if (type === 'listitem') {
    return `• ${childrenText.trim()}\n`;
  }
  if (type === 'paragraph' || type === 'quote') {
    return `${childrenText.trim()}\n\n`;
  }
  if (type === 'list') {
    return `${childrenText}\n`;
  }
  return childrenText;
}

export class D4GameDatabase {
  private cache: DiskCache;
  private rawData: RawGameData | null = null;
  private stringsByLang = new Map<GameLanguage, RawStringsData>();
  private attrDescLowerByLang = new Map<GameLanguage, Map<string, string>>();
  private affixByNid = new Map<number, { key: string; data: any }>();
  private skillByNid = new Map<number, { key: string; data: any }>();
  private itemByNid = new Map<number, { key: string; data: any }>();
  private skillTagByHash = new Map<number, string>();
  private loadingPromise: Promise<void> | null = null;
  private cachedGlossaryEnEs: Record<string, string> | null = null;

  constructor(cache: DiskCache) {
    this.cache = cache;
  }

  /**
   * Build (or load from disk cache) the official Blizzard Diablo IV EN -> ES glossary.
   * Cached to disk (~120 KB) so subsequent launches in ES never need to parse data.enus.json into RAM.
   */
  async buildOfficialGlossaryEnToEs(): Promise<Record<string, string>> {
    if (this.cachedGlossaryEnEs) return this.cachedGlossaryEnEs;

    const cacheKey = 'glossary_en_es_v1';
    const age = Date.now() - this.cache.getMtimeMs('gamedb', cacheKey);
    const diskCached = this.cache.readJson<Record<string, string>>('gamedb', cacheKey);
    if (diskCached && age < DB_MAX_AGE_MS && Object.keys(diskCached).length > 500) {
      this.cachedGlossaryEnEs = diskCached;
      return diskCached;
    }

    await Promise.all([this.ensureLoaded('enus', false), this.ensureLoaded('eses', false)]);
    const en = this.stringsByLang.get('enus');
    const es = this.stringsByLang.get('eses');
    const glossary: Record<string, string> = {};
    if (!en || !es) return glossary;

    const put = (enName?: string | null, esName?: string | null) => {
      const a = cleanGenderTags(enName);
      const b = cleanGenderTags(esName);
      if (!a || !b || a.length < 3) return;
      if (!glossary[a]) glossary[a] = b;
    };

    // 1. Official Aspects (highest specificity — "Aspect of X" / "X Aspect")
    for (const [key, enAff] of Object.entries(en.affixes || {})) {
      const esAff = es.affixes?.[key];
      if (!enAff || !esAff) continue;
      if (!enAff.desc && !esAff.desc) continue; // Only real Aspects / powers with descriptions
      const enTitle = this.formatAspectTitle(enAff, key, 'enus');
      const esTitle = this.formatAspectTitle(esAff, key, 'eses');
      if (/Aspect/i.test(enTitle) && /Aspecto/i.test(esTitle)) {
        put(enTitle, esTitle);
      }
    }

    // 2. Official Skills & Passives
    for (const [key, enSk] of Object.entries(en.skills || {})) {
      const esSk = es.skills?.[key];
      if (enSk?.name && esSk?.name) {
        put(enSk.name, esSk.name);
      }
    }

    // 3. Official Unique / Mythic / Set / Rune / Gem Items
    for (const [key, enIt] of Object.entries(en.items || {})) {
      const esIt = es.items?.[key];
      const raw = this.rawData?.items?.[key];
      if (!enIt?.name || !esIt?.name) continue;
      if (
        raw?.magicType === 2 ||
        raw?.magicType === 3 ||
        raw?.magicType === 4 ||
        /Unique|Rune_|Gem_|Skull_/i.test(key)
      ) {
        put(enIt.name, esIt.name);
      }
    }

    // 4. Paragon Glyphs, Boards, Item Sets, Skill Tags, Mercenaries
    for (const [key, enG] of Object.entries(en.paragonGlyphs || {})) {
      put(enG?.name, es.paragonGlyphs?.[key]?.name);
    }
    for (const [key, enB] of Object.entries(en.paragonBoards || {})) {
      put(enB?.name, es.paragonBoards?.[key]?.name);
    }
    for (const [key, enS] of Object.entries(en.itemSets || {})) {
      put(enS?.name, es.itemSets?.[key]?.name);
    }
    for (const [key, enT] of Object.entries(en.skillTags || {})) {
      put(enT?.name, es.skillTags?.[key]?.name);
    }
    for (const [key, enM] of Object.entries(en.mercenaries || {})) {
      put(enM?.name, es.mercenaries?.[key]?.name);
    }

    this.cachedGlossaryEnEs = glossary;
    void this.cache.writeJsonAsync('gamedb', 'glossary_en_es_v1', glossary);
    return glossary;
  }

  async ensureLoaded(lang: GameLanguage, forceRefresh = false): Promise<void> {
    if (this.rawData && this.stringsByLang.has(lang) && !forceRefresh) {
      return;
    }
    if (this.loadingPromise && !forceRefresh) {
      await this.loadingPromise;
      if (this.rawData && this.stringsByLang.has(lang)) return;
    }

    this.loadingPromise = (async () => {
      await this.loadCoreData(forceRefresh);
      await this.loadStrings(lang, forceRefresh);
    })();

    try {
      await this.loadingPromise;
    } finally {
      this.loadingPromise = null;
    }
  }

  private async loadCoreData(forceRefresh: boolean): Promise<void> {
    const cacheKey = 'data_min_slim_v1';
    const age = Date.now() - this.cache.getMtimeMs('gamedb', cacheKey);
    const cached = this.cache.readJson<RawGameData>('gamedb', cacheKey);

    if (cached && !forceRefresh && age < DB_MAX_AGE_MS) {
      this.setRawData(cached);
      return;
    }

    try {
      const res = await fetch(`${CDN_BASE}/game/data.min.json`, {
        headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36' },
        signal: AbortSignal.timeout(20_000),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = slimCoreGameData((await res.json()) as RawGameData);
      void this.cache.writeJsonAsync('gamedb', cacheKey, json);
      this.setRawData(json);
    } catch (err) {
      if (cached) {
        this.setRawData(cached);
      } else {
        throw err;
      }
    }
  }

  private async loadStrings(lang: GameLanguage, forceRefresh: boolean): Promise<void> {
    const cacheKey = `strings_slim_v1_${lang}`;
    const age = Date.now() - this.cache.getMtimeMs('gamedb', cacheKey);
    const cached = this.cache.readJson<RawStringsData>('gamedb', cacheKey);

    if (cached && !forceRefresh && age < DB_MAX_AGE_MS) {
      this.setStrings(lang, cached);
      return;
    }

    try {
      const res = await fetch(`${CDN_BASE}/game/data.${lang}.json`, {
        headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36' },
        signal: AbortSignal.timeout(20_000),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = slimStringsData((await res.json()) as RawStringsData);
      void this.cache.writeJsonAsync('gamedb', cacheKey, json);
      this.setStrings(lang, json);
    } catch (err) {
      if (cached) {
        this.setStrings(lang, cached);
      } else {
        throw err;
      }
    }
  }

  private setStrings(lang: GameLanguage, data: RawStringsData): void {
    this.stringsByLang.set(lang, data);

    const lowerMap = new Map<string, string>();
    for (const [k, v] of Object.entries(data.attributeDescriptions || {})) {
      if (typeof v === 'string') {
        lowerMap.set(k.toLowerCase(), v);
      }
    }
    this.attrDescLowerByLang.set(lang, lowerMap);

    if (data.skillTags) {
      for (const k of Object.keys(data.skillTags)) {
        this.skillTagByHash.set(blizzHash(k), k);
      }
    }
  }

  private setRawData(data: RawGameData): void {
    this.rawData = data;
    this.affixByNid.clear();
    this.skillByNid.clear();
    this.itemByNid.clear();

    for (const src of [data.oldAffixes, data.affixes]) {
      if (!src) continue;
      for (const [key, val] of Object.entries(src)) {
        if (val && typeof val.id === 'number') {
          this.affixByNid.set(val.id, { key, data: val });
        }
      }
    }

    if (data.skills) {
      for (const [key, val] of Object.entries(data.skills)) {
        if (val && typeof val.id === 'number') {
          this.skillByNid.set(val.id, { key, data: val });
        }
      }
    }

    if (data.items) {
      for (const [key, val] of Object.entries(data.items)) {
        if (val && typeof val.id === 'number') {
          this.itemByNid.set(val.id, { key, data: val });
        }
      }
    }

    if (data.skillTags) {
      for (const k of Object.keys(data.skillTags)) {
        this.skillTagByHash.set(blizzHash(k), k);
      }
    }
  }

  private extractFallbackAttrValue(formula: unknown): number | null {
    if (typeof formula === 'number' && !Number.isNaN(formula)) return formula;
    if (typeof formula !== 'string' || !formula.trim()) return null;
    const s = formula.trim();

    if (/^-?\d+(?:\.\d+)?$/.test(s)) return parseFloat(s);

    // FloatRandomRangeWithInterval(step, min, max) or FloatRangeWithInterval(rng, step, min, max)
    const range3 = s.match(/Float(?:Random)?RangeWithInterval\([^,]+,\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)\s*(?:,\s*(-?\d+(?:\.\d+)?))?\)/i);
    if (range3) {
      const hi = range3[3] !== undefined ? parseFloat(range3[3]) : parseFloat(range3[2]);
      if (!Number.isNaN(hi)) return hi;
    }

    // FloatRandomRange(min, max) or RandomRange(min, max)
    const range2 = s.match(/(?:Float)?RandomRange\(\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)\s*\)/i);
    if (range2) {
      const hi = parseFloat(range2[2]);
      if (!Number.isNaN(hi)) return hi;
    }

    // Legendary rank scaling: "base+(CurrentLegendaryRank()-1)*step"
    const rankM = s.match(/^(-?\d+(?:\.\d+)?)\s*\+/);
    if (rankM) {
      const base = parseFloat(rankM[1]);
      if (!Number.isNaN(base)) return base;
    }

    return null;
  }

  private buildAffixVars(rawAffixData: any, values: number[]): Record<string, number> {
    const vars: Record<string, number> = {};
    const attrs: any[] = Array.isArray(rawAffixData?.attributes) ? rawAffixData.attributes : [];

    for (let i = 0; i < attrs.length; i++) {
      const attr = attrs[i];
      const attrMeta = attr?.id !== undefined ? this.rawData?.attributes?.[String(attr.id)] : null;
      const val = values[i];
      if (attrMeta?.name && typeof val === 'number' && !Number.isNaN(val)) {
        vars[attrMeta.name] = val;
      } else if (attrMeta?.name) {
        const fallback = this.extractFallbackAttrValue(attr?.value);
        if (fallback !== null) {
          vars[attrMeta.name] = fallback;
        }
      }
    }

    // Fallback numeric mapping for Static Value / Affix_Value_N when values array is shorter or static
    for (let i = 0; i < values.length; i++) {
      const v = values[i];
      if (typeof v !== 'number' || Number.isNaN(v)) continue;
      if (vars[`Affix_Value_${i + 1}`] === undefined) vars[`Affix_Value_${i + 1}`] = v;
      if (vars[`Affix_Flat_Value_${i + 1}`] === undefined) vars[`Affix_Flat_Value_${i + 1}`] = v;
      if (vars[`Static_Value_${i}`] === undefined) vars[`Static_Value_${i}`] = v;
    }

    return vars;
  }

  private resolveAttributeParam(paramType: number | undefined, param: number | undefined, lang: GameLanguage): string {
    if (paramType === undefined || param === undefined) return '';
    const strings = this.stringsByLang.get(lang);
    const ui = strings?.uiStrings || {};
    const pKey = String(param);

    switch (paramType) {
      case 0: // Damage type
        return cleanGenderTags(ui.damageType?.[pKey] || '');
      case 1: // DOT damage type
        return cleanGenderTags(ui.dotDamage?.[pKey] || '');
      case 5: { // Skill / passive / buff by numeric ID
        const sk = this.skillByNid.get(param);
        if (sk) {
          return cleanGenderTags(strings?.skills?.[sk.key]?.name || humanizeKey(sk.key));
        }
        return '';
      }
      case 7: // Resource type
        return cleanGenderTags(ui.resourceType?.[pKey] || '');
      case 19: // CC type
        return cleanGenderTags(ui.ccType?.[pKey] || '');
      case 20: // CC target state
        return cleanGenderTags(ui.ccTarget?.[pKey] || ui.ccType?.[pKey] || '');
      case 24: // Item requirement (weapon type)
        return cleanGenderTags(strings?.itemRequirements?.[pKey]?.name || '');
      case 30: // Shapeshift form
        return cleanGenderTags(ui.shapeshiftForm?.[pKey] || '');
      case 33: { // Skill tag (hashed string ID)
        const tagKey = this.skillTagByHash.get(param);
        if (tagKey) {
          return cleanGenderTags(strings?.skillTags?.[tagKey]?.name || humanizeKey(tagKey));
        }
        return '';
      }
      case 38: // Pet type
        return cleanGenderTags(ui.petType?.[pKey] || '');
      default:
        return '';
    }
  }

  private formatAspectTitle(strAffix: any, fallbackKey: string, lang: GameLanguage): string {
    const prefix = cleanGenderTags(strAffix?.prefix || '');
    const suffix = cleanGenderTags(strAffix?.suffix || '');

    if (lang === 'eses') {
      if (suffix) {
        return /^aspecto\b/i.test(suffix) ? suffix : `Aspecto ${suffix}`;
      }
      if (prefix) {
        if (/^aspecto\b/i.test(prefix)) return prefix;
        if (/^(?:de|del|de la|de los|de las)\s+/i.test(prefix)) {
          return `Aspecto ${prefix}`;
        }
        const lowered = prefix.charAt(0).toLowerCase() + prefix.slice(1);
        return `Aspecto ${lowered}`;
      }
      return humanizeKey(fallbackKey);
    }

    // English formatting
    if (suffix) {
      return /^aspect\b/i.test(suffix) ? suffix : `Aspect ${suffix}`;
    }
    if (prefix) {
      if (/^aspect\b/i.test(prefix)) return prefix;
      if (/^of\s+/i.test(prefix)) return `Aspect ${prefix}`;
      return `${prefix} Aspect`;
    }
    return humanizeKey(fallbackKey);
  }

  resolveSkill(skillRef: string | number, lang: GameLanguage, ranks?: number): ResolvedSkill {
    const strings = this.stringsByLang.get(lang);
    let key = String(skillRef);
    let rawSkill = this.rawData?.skills?.[key];

    if (!rawSkill && /^\d+$/.test(key)) {
      const found = this.skillByNid.get(parseInt(key, 10));
      if (found) {
        key = found.key;
        rawSkill = found.data;
      }
    }

    const strSkill = strings?.skills?.[key];
    const iconId = Array.isArray(rawSkill?.icons) ? rawSkill.icons.find((n: number) => n > 0) : null;
    const catIdx = typeof rawSkill?.category === 'number' ? rawSkill.category : -1;
    const classIdx = typeof rawSkill?.class === 'number' ? String(rawSkill.class) : '0';
    const catList = strings?.skillCategories?.[classIdx];
    const category = catIdx >= 0 && Array.isArray(catList) && catList[catIdx] ? cleanGenderTags(catList[catIdx]) : '';

    return {
      id: key,
      name: cleanGenderTags(strSkill?.name) || humanizeKey(key),
      iconUrl: iconUrl(iconId),
      category,
      description: cleanBlizzardMarkup(strSkill?.desc || '', { lang }),
      ranks,
    };
  }

  resolveAffix(
    entry: { nid: number; values?: number[]; upgrade?: number; uniquePriority?: number },
    lang: GameLanguage,
    isMythic = false
  ): ResolvedAffix {
    const strings = this.stringsByLang.get(lang);
    const attrDescLower = this.attrDescLowerByLang.get(lang);
    const found = this.affixByNid.get(entry.nid);
    const values = entry.values || [];
    const isGreater = typeof entry.upgrade === 'number' && entry.upgrade >= 0;

    if (!found) {
      return {
        nid: entry.nid,
        key: `affix_${entry.nid}`,
        name: `Afijo #${entry.nid}`,
        text: values.length ? `Afijo #${entry.nid}: ${values.join(', ')}` : `Afijo #${entry.nid}`,
        isGreater,
        priority: entry.uniquePriority,
      };
    }

    const { key, data } = found;
    const strAffix = strings?.affixes?.[key];
    const vars = this.buildAffixVars(data, values);

    if (strAffix?.desc) {
      const cleaned = cleanBlizzardMarkup(strAffix.desc, { values, vars, isMythic, lang });
      const label = cleanGenderTags(strAffix.prefix || strAffix.suffix) || humanizeKey(key);
      return {
        nid: entry.nid,
        key,
        name: label.replace(/^(?:of|de|del)\s+/i, ''),
        text: cleaned,
        isGreater,
        priority: entry.uniquePriority,
      };
    }

    // Resolve via primary attribute (with case-insensitive lookup and full paramType resolution)
    const attr0 = Array.isArray(data.attributes) ? data.attributes[0] : null;
    const attrMeta = attr0 ? this.rawData?.attributes?.[String(attr0.id)] : null;
    const attrName: string = attrMeta?.name || '';
    const attrDescTemplate = attrName
      ? strings?.attributeDescriptions?.[attrName] || attrDescLower?.get(attrName.toLowerCase())
      : undefined;

    const paramText = this.resolveAttributeParam(attrMeta?.paramType, attr0?.param, lang);
    const fallbackDict = lang === 'eses' ? ATTR_FALLBACK_NAMES_ES : ATTR_FALLBACK_NAMES_EN;

    let displayName = '';
    if (attrName === 'Skill_Rank_Bonus' || attrName === 'Passive_Rank_Bonus') {
      const skillName = paramText || humanizeKey(key);
      displayName = lang === 'eses' ? `Rangos de ${skillName}` : `Ranks to ${skillName}`;
    } else if (attrName && fallbackDict[attrName]) {
      displayName = paramText ? `${fallbackDict[attrName]} (${paramText})` : fallbackDict[attrName];
    } else {
      displayName = paramText || humanizeKey(key) || humanizeKey(attrName);
    }

    let text = '';
    if (attrDescTemplate) {
      text = cleanBlizzardMarkup(attrDescTemplate, { values, vars, paramText, isMythic, lang });
      displayName = extractStatLabelFromText(text, displayName);
    } else if (values.length > 0 && typeof values[0] === 'number') {
      const v = values[0];
      const looksPct =
        (Math.abs(v) > 0 && Math.abs(v) < 1) ||
        /percent|chance|cdr|cooldown|speed|damage|reduction|crit|vulnerable|lucky|dodge|cost/i.test(`${key} ${attrName}`);
      if (looksPct && Math.abs(v) <= 2) {
        const pct = Math.round(v * 1000) / 10;
        text = `+${pct}% ${displayName}`;
      } else {
        const rounded = Math.abs(v) >= 10 ? Math.round(v) : Math.round(v * 10) / 10;
        text = `+${rounded} ${displayName}`;
      }
    } else {
      text = displayName;
    }

    return {
      nid: entry.nid,
      key,
      name: displayName,
      text,
      isGreater,
      priority: entry.uniquePriority,
    };
  }

  resolveAspect(entry: { nid: number; values?: number[] }, lang: GameLanguage, isMythic = false): ResolvedAspect {
    const strings = this.stringsByLang.get(lang);
    const found = this.affixByNid.get(entry.nid);
    if (!found) {
      return {
        nid: entry.nid,
        key: `aspect_${entry.nid}`,
        name: lang === 'eses' ? `Aspecto #${entry.nid}` : `Aspect #${entry.nid}`,
        description: '',
        iconUrl: null,
      };
    }

    const { key, data } = found;
    const strAffix = strings?.affixes?.[key];
    const values = entry.values || [];
    const vars = this.buildAffixVars(data, values);

    return {
      nid: entry.nid,
      key,
      name: this.formatAspectTitle(strAffix, key, lang),
      description: cleanBlizzardMarkup(strAffix?.desc || '', { values, vars, isMythic, lang }),
      iconUrl: iconUrl(data.icon),
    };
  }

  resolveSocket(socketId: string, lang: GameLanguage): ResolvedSocketItem {
    const strings = this.stringsByLang.get(lang);
    const rawItem = this.rawData?.items?.[socketId];
    const strItem = strings?.items?.[socketId];

    const isRune = socketId.startsWith('Rune_');
    const isGem = socketId.startsWith('Gem_') || socketId.startsWith('Skull_');

    let description = '';
    if (strItem?.rune?.desc) {
      description = cleanBlizzardMarkup(strItem.rune.desc, { lang });
    } else if (Array.isArray(strItem?.socketedEffects) && strItem.socketedEffects.length > 0) {
      description = strItem.socketedEffects
        .map((e: any) => cleanBlizzardMarkup(e.label || '', { lang }))
        .filter(Boolean)
        .slice(0, 2)
        .join(' · ');
    }

    return {
      id: socketId,
      name: cleanGenderTags(strItem?.name) || humanizeKey(socketId),
      kind: isRune ? 'rune' : isGem ? 'gem' : 'other',
      description,
      iconUrl: iconUrl(rawItem?.image),
    };
  }

  resolveCatalogItem(nid: number, fallbackEnName: string, lang: GameLanguage): ResolvedCatalogItem | null {
    const found = this.itemByNid.get(nid);
    if (!found) return null;
    const { key, data } = found;
    const strings = this.stringsByLang.get(lang);
    const strItem = strings?.items?.[key];

    let rarity: ResolvedCatalogItem['rarity'] = 'legendary';
    if (data.magicType === 4) rarity = 'mythic';
    else if (data.magicType === 2 || /Unique/i.test(key)) rarity = 'unique';
    else if (data.magicType === 3 || /_Set_/i.test(key)) rarity = 'set';

    const baseTypeKey = data.type || '';
    const baseType = cleanGenderTags(strings?.itemTypes?.[baseTypeKey]?.name || baseTypeKey);

    const classes: string[] = [];
    if (Array.isArray(data.classFilter)) {
      const enabled = data.classFilter
        .map((ok: boolean, idx: number) => (ok && CLASS_SLUGS_BY_IDX[idx] ? CLASS_SLUGS_BY_IDX[idx] : null))
        .filter(Boolean) as string[];
      if (enabled.length > 0 && enabled.length < CLASS_SLUGS_BY_IDX.length) {
        classes.push(...enabled);
      }
    }

    // Resolve unique power description from data.explicits[0] or data.affix
    let uniquePower = '';
    const uniqueAffixKey = data.affix || (Array.isArray(data.explicits) ? data.explicits[0] : null);
    if (uniqueAffixKey) {
      const rawAff = this.rawData?.affixes?.[uniqueAffixKey] || this.rawData?.oldAffixes?.[uniqueAffixKey];
      const strAff = strings?.affixes?.[uniqueAffixKey];
      if (strAff?.desc) {
        const vars = this.buildAffixVars(rawAff, []);
        uniquePower = cleanBlizzardMarkup(strAff.desc, { vars, isMythic: rarity === 'mythic', lang });
      }
    }

    return {
      nid,
      key,
      name: cleanGenderTags(strItem?.name) || fallbackEnName || humanizeKey(key),
      enName: fallbackEnName || cleanGenderTags(strItem?.name) || humanizeKey(key),
      baseType,
      rarity,
      iconUrl: iconUrl(data.image),
      classes,
      uniquePower,
    };
  }

  getItemNidByKey(itemKey: string): number | undefined {
    // Prefer base Unique item NID for Talisman Unique Charms so Boss Loot target-farming matches
    if (itemKey.startsWith('Talisman_Charm_Unique_')) {
      const baseKey = itemKey.slice('Talisman_Charm_Unique_'.length);
      const wrapped = this.rawData?.items?.[baseKey]?.id;
      if (typeof wrapped === 'number') return wrapped;
    }
    const direct = this.rawData?.items?.[itemKey]?.id;
    if (typeof direct === 'number') return direct;
    return undefined;
  }

  resolveGearSlot(
    slotId: string,
    rawGear: any,
    lang: GameLanguage,
    bossSourcesByItemNid?: Map<number, string[]>
  ): ResolvedGearItem {
    const strings = this.stringsByLang.get(lang);
    const itemId: string = rawGear.id || '';
    const rawDbItem = this.rawData?.items?.[itemId];
    const strDbItem = strings?.items?.[itemId];
    const isMythic = Boolean(rawGear.mythic || rawDbItem?.magicType === 4);

    let rarity: ResolvedGearItem['rarity'] = 'legendary';
    if (isMythic) {
      rarity = 'mythic';
    } else if (/Unique/i.test(itemId) || rawDbItem?.magicType === 2) {
      rarity = 'unique';
    } else if (/_Set_/i.test(itemId) || rawDbItem?.magicType === 3) {
      rarity = 'set';
    } else if (/Rare/i.test(itemId) && (!rawGear.aspects || rawGear.aspects.length === 0)) {
      rarity = 'rare';
    }

    const baseTypeKey = rawDbItem?.type || '';
    const baseType = cleanGenderTags(strings?.itemTypes?.[baseTypeKey]?.name || baseTypeKey || '');
    const setName = rawDbItem?.set ? cleanGenderTags(strings?.itemSets?.[rawDbItem.set]?.name || '') : undefined;

    const aspectsArr: ResolvedAspect[] = Array.isArray(rawGear.aspects)
      ? rawGear.aspects.map((a: any) => this.resolveAspect(a, lang, isMythic))
      : [];

    // Build realistic in-game item name:
    // - Unique / Mythic / Set: official localized item name from Blizzard strings
    // - Legendary in Spanish: real in-game "<BaseType> <AspectSuffix>" (e.g. "Yelmo del yunque de Glynn")
    //   instead of Maxroll's random English rare name ("Havoc Star", "Bloody Form").
    let displayName = '';
    if (rarity === 'unique' || rarity === 'mythic' || rarity === 'set') {
      displayName = cleanGenderTags(strDbItem?.name || rawGear.name || humanizeKey(itemId));
    } else if (lang === 'eses') {
      const firstAspect = aspectsArr[0];
      if (baseType && firstAspect) {
        const suffixPart = firstAspect.name.replace(/^Aspecto\s+/i, '').trim();
        displayName = suffixPart ? `${baseType} ${suffixPart}` : `${baseType} legendario`;
      } else if (baseType) {
        displayName = rarity === 'rare' ? `${baseType} raro` : `${baseType} legendario`;
      } else {
        displayName = cleanGenderTags(strDbItem?.name || rawGear.name || humanizeKey(itemId));
      }
    } else {
      displayName = cleanGenderTags(rawGear.name || strDbItem?.name || baseType || humanizeKey(itemId));
    }

    // Resolve explicits & tempered
    const rawExplicits: any[] = Array.isArray(rawGear.explicits) ? rawGear.explicits : [];
    const explicits: ResolvedAffix[] = [];
    let aspect: ResolvedAspect | null = aspectsArr[0] || null;

    for (const e of rawExplicits) {
      const resolved = this.resolveAffix(e, lang, isMythic);
      // On Unique / Mythic items (including Talisman Unique Charms), the unique power often sits in explicits with a full desc
      const foundAff = this.affixByNid.get(e.nid);
      const hasFullDesc = Boolean(foundAff && strings?.affixes?.[foundAff.key]?.desc);
      if (!aspect && (rarity === 'unique' || rarity === 'mythic') && hasFullDesc) {
        aspect = {
          nid: e.nid,
          key: resolved.key,
          name: displayName,
          description: resolved.text,
          iconUrl: null,
        };
      } else {
        explicits.push(resolved);
      }
    }

    // Fallback unique power directly from DB item definition
    if (!aspect && (rarity === 'unique' || rarity === 'mythic')) {
      const uniqueAffixKey = rawDbItem?.affix || (Array.isArray(rawDbItem?.explicits) ? rawDbItem.explicits[0] : null);
      if (uniqueAffixKey) {
        const rawAff = this.rawData?.affixes?.[uniqueAffixKey] || this.rawData?.oldAffixes?.[uniqueAffixKey];
        const strAff = strings?.affixes?.[uniqueAffixKey];
        if (strAff?.desc) {
          const fallbackVals = Array.isArray(rawGear.values) ? rawGear.values : [];
          const vars = this.buildAffixVars(rawAff, fallbackVals);
          aspect = {
            nid: rawAff?.id || 0,
            key: uniqueAffixKey,
            name: displayName,
            description: cleanBlizzardMarkup(strAff.desc, { values: fallbackVals, vars, isMythic, lang }),
            iconUrl: null,
          };
        }
      }
    }

    const tempered: ResolvedAffix[] = Array.isArray(rawGear.tempered)
      ? rawGear.tempered.map((e: any) => this.resolveAffix(e, lang, isMythic))
      : [];

    const sockets: ResolvedSocketItem[] = Array.isArray(rawGear.sockets)
      ? rawGear.sockets.filter(Boolean).map((sid: string) => this.resolveSocket(sid, lang))
      : [];

    const slotDict = lang === 'eses' ? SLOT_LABELS_ES : SLOT_LABELS_EN;
    const itemNid = this.getItemNidByKey(itemId);
    const farmSources =
      itemNid !== undefined && bossSourcesByItemNid
        ? bossSourcesByItemNid.get(itemNid)
        : undefined;

    return {
      slotId,
      slotName: slotDict[slotId] || (lang === 'eses' ? `Ranura ${slotId}` : `Slot ${slotId}`),
      itemId,
      itemNid,
      name: displayName,
      baseType,
      setName: setName || undefined,
      rarity,
      power: rawGear.power || 0,
      iconUrl: iconUrl(rawDbItem?.image),
      aspect,
      explicits,
      tempered,
      sockets,
      farmSources,
    };
  }

  resolveProfileVariant(
    profile: any,
    allItemsMap: Record<string, any>,
    lang: GameLanguage,
    bossSourcesByItemNid?: Map<number, string[]>
  ): BuildVariantData {
    const strings = this.stringsByLang.get(lang);
    const skillTree: Record<string, number> = profile.skillTree || {};

    const skillBar: ResolvedSkill[] = Array.isArray(profile.skillBar)
      ? profile.skillBar
          .filter((id: any) => typeof id === 'string' && id.length > 0)
          .map((id: string) => this.resolveSkill(id, lang, skillTree[id]))
      : [];

    const enchants: ResolvedSkill[] = Array.isArray(profile.enchants)
      ? profile.enchants
          .filter(Boolean)
          .map((id: string | number) => this.resolveSkill(id, lang))
      : [];

    const equippedSlots: Record<string, number | string> = profile.items || {};
    const gear: ResolvedGearItem[] = [];
    const talisman: ResolvedGearItem[] = [];

    for (const slotId of SLOT_ORDER) {
      const ref = equippedSlots[slotId];
      if (ref === undefined || ref === null) continue;
      const rawGear = allItemsMap?.[String(ref)];
      if (!rawGear) continue;
      gear.push(this.resolveGearSlot(slotId, rawGear, lang, bossSourcesByItemNid));
    }

    for (const slotId of TALISMAN_SLOTS) {
      const ref = equippedSlots[slotId];
      if (ref === undefined || ref === null) continue;
      const rawGear = allItemsMap?.[String(ref)];
      if (!rawGear) continue;
      talisman.push(this.resolveGearSlot(slotId, rawGear, lang, bossSourcesByItemNid));
    }

    // Any extra unknown slot IDs
    const known = new Set([...SLOT_ORDER, ...TALISMAN_SLOTS]);
    for (const [slotId, ref] of Object.entries(equippedSlots)) {
      if (known.has(slotId)) continue;
      const rawGear = allItemsMap?.[String(ref)];
      if (!rawGear) continue;
      gear.push(this.resolveGearSlot(slotId, rawGear, lang, bossSourcesByItemNid));
    }

    // Aggregate aspects summary
    const aspectsSummary: { slotName: string; aspect: ResolvedAspect }[] = [];
    for (const item of gear) {
      if (item.aspect) {
        aspectsSummary.push({ slotName: item.slotName, aspect: item.aspect });
      }
    }

    // Aggregate stat priorities from gear explicits + tempered
    const statCountMap = new Map<string, { count: number; slots: Set<string> }>();
    for (const item of gear) {
      for (const aff of [...item.explicits, ...item.tempered]) {
        const cleanName = aff.name.trim();
        if (!cleanName || cleanName.startsWith('Afijo #')) continue;
        const cur = statCountMap.get(cleanName) || { count: 0, slots: new Set<string>() };
        cur.count += 1;
        cur.slots.add(item.slotName);
        statCountMap.set(cleanName, cur);
      }
    }

    const statPriorities: ResolvedStatPriority[] = [...statCountMap.entries()]
      .map(([name, info]) => ({ name, count: info.count, slots: [...info.slots] }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 14);

    // Mercenary
    const mercObj = profile.mercenary || {};
    const primaryMercKey = mercObj.primary || mercObj.hired || mercObj.mercenary;
    const reinfMercKey = mercObj.reinforcement || mercObj.reinforce;
    const mercenary = {
      primary: primaryMercKey
        ? cleanGenderTags(strings?.mercenaries?.[primaryMercKey]?.name) || humanizeKey(String(primaryMercKey))
        : undefined,
      reinforcement: reinfMercKey
        ? cleanGenderTags(strings?.mercenaries?.[reinfMercKey]?.name) || humanizeKey(String(reinfMercKey))
        : undefined,
    };

    // Widget notes
    const wn = profile.widgetNotes || {};
    const notes = {
      equipment: extractLexicalText(wn.equipment || wn.gear),
      skills: extractLexicalText(wn.skills || wn.skillTree),
      paragon: extractLexicalText(wn.paragon),
      general: extractLexicalText(wn.gameplay || wn.rotation || wn.summary),
    };

    const faqs = Array.isArray(profile.faqs)
      ? profile.faqs
          .map((f: any) => ({
            title: String(f.title || '').trim(),
            answer: extractLexicalText(f.text),
          }))
          .filter((f: { title: string; answer: string }) => f.title && f.answer)
      : [];

    return {
      name: profile.name || 'Default',
      level: profile.level || 60,
      skillBar,
      enchants,
      gear,
      talisman,
      aspectsSummary,
      statPriorities,
      mercenary,
      notes,
      faqs,
    };
  }
}
