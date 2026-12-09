import { DiskCache } from './cache';

export type GameLanguage = 'eses' | 'enus';

interface RawGameData {
  version?: string;
  affixes?: Record<string, any>;
  oldAffixes?: Record<string, any>;
  items?: Record<string, any>;
  skills?: Record<string, any>;
  skillTrees?: Record<string, any>;
  skillTreeRewards?: Record<string, any>;
  paragonBoards?: Record<string, any>;
  paragonNodes?: Record<string, any>;
  paragonGlyphs?: Record<string, any>;
  paragonGlyphAffixes?: Record<string, any>;
  powerTables?: Record<string, number[]>;
  attributeFormulas?: Record<string, any>;
  icons?: { paragon?: number[] };
  attributes?: Record<string, any>;
  classes?: Record<string, any>;
  mercenaries?: Record<string, any>;
  warPlans?: any[];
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
  warPlans?: any[];
  attributeDescriptions?: Record<string, string>;
  itemTypes?: Record<string, any>;
  skillCategories?: Record<string, string[]>;
  skillTags?: Record<string, { name?: string; desc?: string; nodeTip?: string }>;
  itemRequirements?: Record<string, { name?: string; text?: string }>;
  itemSets?: Record<string, { name?: string }>;
  paragonGlyphs?: Record<string, { name?: string; desc?: string }>;
  paragonGlyphAffixes?: Record<string, { desc?: string }>;
  paragonBoards?: Record<string, { name?: string }>;
  paragonNodes?: Record<string, { name?: string; desc?: string }>;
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
    if (typeof v.primaryTag === 'string') entry.primaryTag = v.primaryTag;
    if (v.cooldown !== undefined) entry.cooldown = v.cooldown;
    if (v.combatEffectChance !== undefined) entry.combatEffectChance = v.combatEffectChance;
    if (Array.isArray(v.cost) && v.cost.length > 0) {
      entry.cost = v.cost.map((c: any) => ({ cost: c?.cost, channellingCost: c?.channellingCost }));
    }
    if (Array.isArray(v.buffs) && v.buffs.length > 0) {
      const buffsWithDur = v.buffs
        .filter((b: any) => b && b.id !== undefined && b.duration !== undefined)
        .map((b: any) => ({ id: b.id, duration: b.duration }));
      if (buffsWithDur.length > 0) entry.buffs = buffsWithDur;
    }
    if (Array.isArray(v.payloads) && v.payloads.length > 0) {
      const payloadsWithScalar = v.payloads
        .filter((p: any) => p && p.id !== undefined && (p.damage?.scalar !== undefined || p.fortifiedHealth?.scalar !== undefined))
        .map((p: any) => ({ id: p.id, scalar: p.damage?.scalar ?? p.fortifiedHealth?.scalar }));
      if (payloadsWithScalar.length > 0) entry.payloads = payloadsWithScalar;
    }
    if (v.keystone) entry.keystone = true;
    if (Array.isArray(v.mods) && v.mods.length > 0) {
      entry.mods = v.mods.map((m: any) => {
        const sm: Record<string, any> = { id: m?.id };
        if (m?.border) sm.border = m.border;
        const mIcon = Array.isArray(m?.icons) ? m.icons.find((n: number) => n > 0) : undefined;
        if (mIcon) sm.icons = [mIcon];
        return sm;
      });
    }
    slimSkills[k] = entry;
  }

  const slimSkillTrees: Record<string, any> = {};
  for (const [treeKey, treeVal] of Object.entries(raw.skillTrees || {})) {
    if (!treeVal || typeof treeVal !== 'object') continue;
    const rawNodes = treeVal.nodes || {};
    const byId: Record<string, { rewardId?: string; root?: number }> = {};
    const graphNodes: Record<string, { id: number; x: number; y: number; rewardId?: string; root?: number; group?: number }> = {};
    for (const [nk, n] of Object.entries(rawNodes) as [string, any][]) {
      if (!n || typeof n !== 'object' || n.id === undefined) continue;
      const gEntry: { id: number; x: number; y: number; rewardId?: string; root?: number; group?: number } = {
        id: n.id,
        x: Math.round(n.pos?.x || 0),
        y: Math.round(n.pos?.y || 0),
      };
      if (n.rewardId) {
        gEntry.rewardId = n.rewardId;
        byId[String(n.id)] = { rewardId: n.rewardId };
      }
      if (typeof n.root === 'number' && n.root > 0) {
        gEntry.root = n.root;
        if (!byId[String(n.id)]) byId[String(n.id)] = { root: n.root };
      }
      if (typeof n.group === 'number') {
        gEntry.group = n.group;
      }
      graphNodes[nk] = gEntry;
    }
    const connections = Array.isArray(treeVal.connections)
      ? treeVal.connections.map((c: any) => {
          const edge: any = { a: String(c.node1), b: String(c.node2) };
          if (Array.isArray(c.corners) && c.corners.length > 0) {
            edge.c = c.corners.map((pt: any) => ({ x: Math.round(pt.x || 0), y: Math.round(pt.y || 0) }));
          }
          return edge;
        })
      : [];
    slimSkillTrees[treeKey] = { nodes: byId, graphNodes, connections };
  }

  const slimSkillTreeRewards: Record<string, any> = {};
  for (const [rk, rv] of Object.entries(raw.skillTreeRewards || {})) {
    if (!rv || typeof rv !== 'object') continue;
    const entry: Record<string, any> = { type: rv.type, power: rv.power };
    if (typeof rv.ranks === 'number') entry.ranks = rv.ranks;
    if (rv.mod !== undefined) entry.mod = rv.mod;
    slimSkillTreeRewards[rk] = entry;
  }

  const slimParagonBoards: Record<string, any> = {};
  for (const [bk, bv] of Object.entries(raw.paragonBoards || {})) {
    if (!bv || typeof bv !== 'object') continue;
    slimParagonBoards[bk] = { width: bv.width || 21, nodes: bv.nodes };
  }

  const slimParagonNodes: Record<string, any> = {};
  for (const [nk, nv] of Object.entries(raw.paragonNodes || {})) {
    if (!nv || typeof nv !== 'object') continue;
    const entry: Record<string, any> = { rarity: nv.rarity };
    if (nv.power) entry.power = nv.power;
    if (nv.iconMask !== undefined) entry.iconMask = nv.iconMask;
    if (nv.start) entry.start = true;
    if (nv.gate) entry.gate = true;
    if (nv.socket) entry.socket = true;
    if (Array.isArray(nv.attributes) && nv.attributes.length > 0) {
      entry.attributes = nv.attributes.map((a: any) => {
        const sa: Record<string, any> = { id: a.id };
        if (a.formula) sa.formula = a.formula;
        if (a.param !== undefined) sa.param = a.param;
        if (a.value !== undefined) sa.value = a.value;
        return sa;
      });
    }
    slimParagonNodes[nk] = entry;
  }

  const slimParagonFormulas: Record<string, number> = {};
  for (const [fk, fv] of Object.entries(raw.attributeFormulas || {})) {
    if (!fk.startsWith('ParagonNode') || !Array.isArray(fv) || !fv[0]) continue;
    const parsed = parseFloat(String(fv[0].formula ?? ''));
    if (!Number.isNaN(parsed)) slimParagonFormulas[fk] = parsed;
  }

  const slimParagonGlyphs: Record<string, any> = {};
  for (const [gk, gv] of Object.entries(raw.paragonGlyphs || {})) {
    if (!gv || typeof gv !== 'object') continue;
    const firstIcon = Array.isArray(gv.icon) ? gv.icon.find((n: number) => n > 0) : undefined;
    const entry: Record<string, any> = {};
    if (firstIcon) entry.icon = [firstIcon];
    if (Array.isArray(gv.affixes)) entry.affixes = gv.affixes;
    slimParagonGlyphs[gk] = entry;
  }

  const slimClasses: Record<string, any> = {};
  for (const [ck, cv] of Object.entries(raw.classes || {})) {
    if (!cv || typeof cv !== 'object') continue;
    const entry: Record<string, any> = { name: cv.name };
    if (cv.tree) entry.tree = cv.tree;
    if (Array.isArray(cv.paladinOaths)) entry.paladinOaths = cv.paladinOaths;
    slimClasses[ck] = entry;
  }

  const slimMercenaries: Record<string, any> = {};
  for (const [mk, mv] of Object.entries(raw.mercenaries || {})) {
    if (!mv || typeof mv !== 'object') continue;
    slimMercenaries[mk] = { tree: mv.tree, skills: mv.skills };
  }

  const slimWarPlans = Array.isArray(raw.warPlans)
    ? raw.warPlans.map((w: any) => ({ icon: w?.icon, rootIcon: w?.rootIcon, tree: w?.tree }))
    : undefined;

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
    skillTrees: slimSkillTrees,
    skillTreeRewards: slimSkillTreeRewards,
    paragonBoards: slimParagonBoards,
    paragonNodes: slimParagonNodes,
    paragonGlyphs: slimParagonGlyphs,
    classes: slimClasses,
    mercenaries: slimMercenaries,
    warPlans: slimWarPlans,
    powerTables: raw.powerTables,
    attributeFormulas: slimParagonFormulas,
    icons: Array.isArray(raw.icons?.paragon) ? { paragon: raw.icons.paragon } : undefined,
    attributes: raw.attributes,
    skillTags: slimSkillTags,
  };
}

/**
 * Strip unused sections from data.<lang>.json (~3.8 MB -> ~2.2 MB) for faster load & lower RAM.
 */
function slimStringsData(raw: RawStringsData): RawStringsData {
  const slimSkills: Record<string, any> = {};
  for (const [k, v] of Object.entries(raw.skills || {})) {
    if (!v || typeof v !== 'object') continue;
    const entry: Record<string, any> = {};
    if (v.name) entry.name = v.name;
    if (v.desc) entry.desc = v.desc;
    if (Array.isArray(v.mods) && v.mods.length > 0) {
      entry.mods = v.mods.map((m: any) => ({ name: m?.name, desc: m?.desc }));
    }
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

  const slimSkillTags: Record<string, { name?: string; nodeTip?: string }> = {};
  for (const [k, v] of Object.entries(raw.skillTags || {})) {
    if (v?.name) {
      const tagEntry: { name?: string; nodeTip?: string } = { name: v.name };
      if (typeof v.nodeTip === 'string' && v.nodeTip) tagEntry.nodeTip = v.nodeTip;
      slimSkillTags[k] = tagEntry;
    }
  }

  return {
    affixes: raw.affixes,
    items: slimItems,
    skills: slimSkills,
    classes: raw.classes,
    mercenaries: raw.mercenaries,
    warPlans: raw.warPlans,
    attributeDescriptions: raw.attributeDescriptions,
    itemTypes: raw.itemTypes,
    skillCategories: raw.skillCategories,
    skillTags: slimSkillTags,
    itemRequirements: raw.itemRequirements,
    itemSets: raw.itemSets,
    paragonGlyphs: raw.paragonGlyphs,
    paragonGlyphAffixes: raw.paragonGlyphAffixes,
    paragonBoards: raw.paragonBoards,
    paragonNodes: raw.paragonNodes,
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
  sLevel?: number;
  activeMods?: Set<number>;
  skillData?: any;
  powerTables?: Record<string, number[]>;
}

interface EvalEnv {
  vars: Record<string, number>;
  activeMods?: Set<number>;
  powerTables?: Record<string, number[]>;
  zeroUnknownStats?: boolean;
}

/**
 * Safe recursive-descent evaluator for Blizzard D4 formula expressions:
 * supports numbers, identifiers, +, -, *, /, comparisons, ternary (?:),
 * parentheses, and built-in functions (Table, Mod, SkillMod, Min, Max, Floor, Ceil, Round, Abs).
 */
function evalArithmeticExpr(expr: string, varsOrEnv: Record<string, number> | EvalEnv): number | null {
  const env: EvalEnv =
    'vars' in varsOrEnv && typeof (varsOrEnv as EvalEnv).vars === 'object'
      ? (varsOrEnv as EvalEnv)
      : { vars: varsOrEnv as Record<string, number> };
  const vars = env.vars;
  const s = expr.replace(/\s+/g, '');
  let pos = 0;

  function parseTernary(): number | null {
    const cond = parseComparison();
    if (cond === null) return null;
    if (pos < s.length && s[pos] === '?') {
      pos++;
      const whenTrue = parseTernary();
      if (whenTrue === null || s[pos] !== ':') return null;
      pos++;
      const whenFalse = parseTernary();
      if (whenFalse === null) return null;
      return cond !== 0 ? whenTrue : whenFalse;
    }
    return cond;
  }

  function parseComparison(): number | null {
    let left = parseAddSub();
    if (left === null) return null;
    while (pos < s.length) {
      let op = '';
      if (s.startsWith('>=', pos) || s.startsWith('<=', pos) || s.startsWith('==', pos) || s.startsWith('!=', pos)) {
        op = s.slice(pos, pos + 2);
        pos += 2;
      } else if (s[pos] === '>' || s[pos] === '<') {
        op = s[pos++];
      } else {
        break;
      }
      const right = parseAddSub();
      if (right === null) return null;
      if (op === '>') left = left > right ? 1 : 0;
      else if (op === '<') left = left < right ? 1 : 0;
      else if (op === '>=') left = left >= right ? 1 : 0;
      else if (op === '<=') left = left <= right ? 1 : 0;
      else if (op === '==') left = left === right ? 1 : 0;
      else if (op === '!=') left = left !== right ? 1 : 0;
    }
    return left;
  }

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
    if (pos < s.length && s[pos] === '!') {
      pos++;
      const v = parseUnary();
      return v === null ? null : v === 0 ? 1 : 0;
    }
    return parsePrimary();
  }

  function parsePrimary(): number | null {
    if (pos >= s.length) return null;
    if (s[pos] === '(') {
      pos++;
      const val = parseTernary();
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

    // Identifier or function call
    const idMatch = s.slice(pos).match(/^[A-Za-z_][A-Za-z0-9_.]*/);
    if (idMatch) {
      pos += idMatch[0].length;
      const ident = idMatch[0];

      // Function call: Name(arg1, arg2, ...)
      if (pos < s.length && s[pos] === '(') {
        pos++;
        const args: number[] = [];
        if (s[pos] !== ')') {
          while (pos < s.length) {
            const argVal = parseTernary();
            if (argVal === null) return null;
            args.push(argVal);
            if (s[pos] === ',') {
              pos++;
            } else {
              break;
            }
          }
        }
        if (s[pos] !== ')') return null;
        pos++;

        const fnLower = ident.toLowerCase();
        if (fnLower === 'table' && args.length >= 2) {
          const tbl = env.powerTables?.[String(Math.round(args[0]))];
          if (Array.isArray(tbl) && tbl.length > 0) {
            const idx = Math.max(0, Math.min(tbl.length - 1, Math.round(args[1])));
            return typeof tbl[idx] === 'number' ? tbl[idx] : 1;
          }
          return 1;
        }
        if (fnLower === 'mod' && args.length >= 1) {
          return env.activeMods?.has(Math.round(args[0])) ? 1 : 0;
        }
        if (fnLower === 'skillmod' && args.length >= 2) {
          return env.activeMods?.has(Math.round(args[1])) ? 1 : 0;
        }
        if (fnLower === 'min' && args.length >= 2) return Math.min(...args);
        if (fnLower === 'max' && args.length >= 2) return Math.max(...args);
        if (fnLower === 'floor' && args.length >= 1) return Math.floor(args[0]);
        if (fnLower === 'ceil' && args.length >= 1) return Math.ceil(args[0]);
        if (fnLower === 'round' && args.length >= 1) return Math.round(args[0]);
        if (fnLower === 'abs' && args.length >= 1) return Math.abs(args[0]);
        if (fnLower === 'playerhealthmax' || fnLower.includes('weapon_damage') || fnLower.includes('computearmordamage')) {
          return null;
        }
        if (env.zeroUnknownStats) {
          return 0;
        }
        return null;
      }

      if (ident in vars && typeof vars[ident] === 'number' && !Number.isNaN(vars[ident])) {
        return vars[ident];
      }
      const lower = ident.toLowerCase();
      for (const [k, v] of Object.entries(vars)) {
        if (k.toLowerCase() === lower && !Number.isNaN(v)) return v;
      }
      if (
        env.zeroUnknownStats &&
        !/weapon_damage|playerhealthmax|glyphaffixscalar|affix_value|affix_flat_value|static_value/i.test(ident)
      ) {
        return 0;
      }
      return null;
    }

    return null;
  }

  const res = parseTernary();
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
  if (vars.sLevel === undefined) vars.sLevel = Math.max(1, ctx.sLevel || 1);

  const evalEnv: EvalEnv = {
    vars,
    activeMods: ctx.activeMods,
    powerTables: ctx.powerTables,
    zeroUnknownStats: Boolean(ctx.skillData || ctx.powerTables),
  };

  const evalSkillScalar = (rawVal: unknown): number | null => {
    if (typeof rawVal === 'number' && !Number.isNaN(rawVal)) return rawVal;
    if (typeof rawVal === 'string' && rawVal.trim()) {
      return evalArithmeticExpr(rawVal, evalEnv);
    }
    return null;
  };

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

  const evalIfCond = (condRaw: string): boolean => {
    const cond = condRaw.trim();
    if (/^IsMythic$/i.test(cond)) return isMythic;
    if (/ADVANCED_TOOLTIP/i.test(cond)) return Boolean(ctx.skillData?.combatEffectChance);
    if (/AffixIsEquipped/i.test(cond)) return false;
    if (/Weapon_Damage_Min/i.test(cond)) return true;
    const modM = cond.match(/^Mod\((\d+)\)$/i);
    if (modM) {
      return Boolean(ctx.activeMods?.has(parseInt(modM[1], 10)));
    }
    const evaluated = evalArithmeticExpr(cond, evalEnv);
    if (evaluated !== null) return evaluated !== 0;
    return true;
  };

  // Resolve innermost {if:COND}A{else}B{/if} and {if:COND}A{/if} without crossing sibling/nested {if:} blocks
  for (let pass = 0; pass < 6; pass++) {
    const before = text;
    text = text.replace(
      /\{if:([^}]+)\}((?:(?!\{(?:\/)?if\b|\{else\})[\s\S])*?)\{else\}((?:(?!\{(?:\/)?if\b|\{else\})[\s\S])*?)\{\/if\}/g,
      (_m, cond, branchA, branchB) => (evalIfCond(cond) ? branchA : branchB)
    );
    text = text.replace(
      /\{if:([^}]+)\}((?:(?!\{(?:\/)?if\b|\{else\})[\s\S])*?)\{\/if\}/g,
      (_m, cond, branchA) => (evalIfCond(cond) ? branchA : '')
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

  // Strip parenthetical live-HP stubs like "([Max(1,PlayerHealthMax()*...)||])" so percentage reads cleanly
  text = text.replace(/\s*\(\{c_number\}\[[^\]]*PlayerHealthMax[^\]]*\]\{\/c\}\)/gi, '');
  text = text.replace(/\s*\(\[[^\]]*PlayerHealthMax[^\]]*\]\)/gi, '');

  // Evaluate ALL bracketed Blizzard expressions: [expr|fmt|] or [expr]
  text = text.replace(/\[([^\[\]]+)\]/g, (full, inner: string) => {
    // Leave gender tags alone for now (handled cleanly afterward)
    if (/^(?:ms|fs|mp|fp|ns|np|p)$/i.test(inner.trim())) {
      return full;
    }

    const pipeIdx = inner.indexOf('|');
    let expr = pipeIdx >= 0 ? inner.slice(0, pipeIdx).trim() : inner.trim();
    const fmt = pipeIdx >= 0 ? inner.slice(pipeIdx + 1).replace(/\|$/, '').trim() : '';

    // Skill metadata tokens: {cooldown time}, {resource cost}, {combat effect chance}, {buffduration:x}, {payload:x}
    if (ctx.skillData) {
      if (/^\{cooldown\s+time\}$/i.test(expr)) {
        const cd = evalSkillScalar(ctx.skillData.cooldown);
        if (cd !== null) return formatBlizzNumber(cd, fmt);
      }
      if (/^\{resource\s+cost\}$/i.test(expr)) {
        const firstCost = Array.isArray(ctx.skillData.cost) ? ctx.skillData.cost[0]?.cost : ctx.skillData.cost;
        const costVal = evalSkillScalar(firstCost);
        if (costVal !== null) return formatBlizzNumber(costVal, fmt);
      }
      if (/^\{combat\s+effect\s+chance\}$/i.test(expr)) {
        const lhc = evalSkillScalar(ctx.skillData.combatEffectChance);
        if (lhc !== null) return formatBlizzNumber(lhc, fmt);
      }
      const buffM = expr.match(/^\{buffduration:([^}]+)\}$/i);
      if (buffM && Array.isArray(ctx.skillData.buffs)) {
        const targetHash = blizzHash(buffM[1].trim()) >>> 0;
        const foundBuff = ctx.skillData.buffs.find((b: any) => b && (b.id >>> 0) === targetHash);
        const dur = evalSkillScalar(foundBuff?.duration);
        if (dur !== null) return formatBlizzNumber(dur, fmt);
      }
      const payloadM = expr.match(/^\{payload:([^}]+)\}$/i);
      if (payloadM && Array.isArray(ctx.skillData.payloads)) {
        const targetHash = blizzHash(payloadM[1].trim()) >>> 0;
        const foundPayload = ctx.skillData.payloads.find((p: any) => p && (p.id >>> 0) === targetHash);
        const scalar = evalSkillScalar(foundPayload?.scalar);
        if (scalar !== null && scalar > 0) {
          const pct = Math.round(scalar * 100);
          return lang === 'eses' ? `${pct}% de daño de arma` : `${pct}% weapon damage`;
        }
      }
    }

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

    const val = evalArithmeticExpr(expr, evalEnv);
    if (val !== null) {
      return formatBlizzNumber(val, fmt);
    }

    // Fallback: replace single-function Blizzard stat call (e.g. Multiplicative_Damage_Percent_Bonus_Per_Skill_Tag(-123)*100)
    // with values[0] when available (used by Horadric/Set affixes)
    if (values.length > 0 && typeof values[0] === 'number' && !Number.isNaN(values[0])) {
      const simplified = expr.replace(/[A-Za-z_][A-Za-z0-9_]*\([^()]*\)/g, 'value');
      if (simplified !== expr) {
        const subVal = evalArithmeticExpr(simplified, vars);
        if (subVal !== null) {
          return formatBlizzNumber(subVal, fmt);
        }
      }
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
    if (pipeIdx >= 0 || /[A-Z_]{3,}\(/.test(expr) || /Affix|Static_Value|Power_|Skill_|Resource_|Hitpoints_|GlyphAffixScalar|Table\(|sLevel/i.test(expr)) {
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
  text = text.replace(/\{icon:arrow[^}]*\}/gi, '→ ');
  text = text.replace(/\{icon:[^}]+\}/g, '• ');
  text = text.replace(/\{\/?c(?::[A-Fa-f0-9]+)?\}/g, '');
  text = text.replace(/\{s\d+\}/g, '#');
  text = text.replace(/\{\/?[a-zA-Z0-9_]+\}/g, '');
  text = text.replace(/\{\/c\]/g, '');

  // Restore escaped literal tags
  text = text.replace(/@@ESC_X@@/g, '[x]').replace(/@@ESC_PLUS@@/g, '[+]');

  // Clean whitespace, missing space after %, duplicate "de daño de arma de daño", and unsimulated live-stat lines
  text = text
    .replace(/\r\n/g, '\n')
    .replace(/(\d%(?:\[[x+]\])?)([a-zA-ZáéíóúñÁÉÍÓÚÑ])/g, '$1 $2')
    .replace(/de daño de arma de daño\s+(físico|sagrado|fuego|frío|rayos|veneno|sombra|elemental)\b/gi, 'de daño $1 de arma')
    .replace(/de daño de arma de daño\b/gi, 'de daño de arma')
    .replace(/weapon damage\s+damage\b/gi, 'weapon damage')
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
    const cacheKey = 'data_min_slim_v7';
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
    const cacheKey = `strings_slim_v3_${lang}`;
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

  resolveSkill(
    skillRef: string | number,
    lang: GameLanguage,
    ranks?: number,
    activeMods?: Set<number>
  ): ResolvedSkill {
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
      description: cleanBlizzardMarkup(strSkill?.desc || '', {
        lang,
        sLevel: ranks || 1,
        activeMods,
        skillData: rawSkill,
        powerTables: this.rawData?.powerTables,
      }),
      ranks,
    };
  }

  resolveAffix(
    entry: { nid: number; values?: number[]; greater?: boolean; upgrade?: number; uniquePriority?: number },
    lang: GameLanguage,
    isMythic = false
  ): ResolvedAffix {
    const strings = this.stringsByLang.get(lang);
    const attrDescLower = this.attrDescLowerByLang.get(lang);
    const found = this.affixByNid.get(entry.nid);
    const values = entry.values || [];
    // Only mark Greater Affix (★) when Maxroll explicitly flags greater: true (upgrade is Masterwork crits!)
    const isGreater = Boolean(entry.greater);
    const masterworkCrits = typeof entry.upgrade === 'number' && entry.upgrade > 0 ? entry.upgrade : 0;

    if (!found) {
      return {
        nid: entry.nid,
        key: `affix_${entry.nid}`,
        name: `Afijo #${entry.nid}`,
        text: values.length ? `Afijo #${entry.nid}: ${values.join(', ')}` : `Afijo #${entry.nid}`,
        isGreater,
        masterworkCrits,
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
        masterworkCrits,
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
      masterworkCrits,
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

    // Resolve explicits, transfiguration/sanctified, horadric & tempered
    const rawExplicits: any[] = Array.isArray(rawGear.explicits) ? rawGear.explicits : [];
    const allExplicits: ResolvedAffix[] = [];
    const seasonalAffixes: { label: string; affix: ResolvedAffix }[] = [];
    let aspect: ResolvedAspect | null = aspectsArr[0] || null;

    for (const e of rawExplicits) {
      if (!e || typeof e.nid !== 'number') continue;
      const resolved = this.resolveAffix(e, lang, isMythic);
      const foundAff = this.affixByNid.get(e.nid);
      const affKey = foundAff?.key || '';
      const hasFullDesc = Boolean(foundAff && strings?.affixes?.[affKey]?.desc);

      if (!aspect && (rarity === 'unique' || rarity === 'mythic') && hasFullDesc) {
        aspect = {
          nid: e.nid,
          key: resolved.key,
          name: displayName,
          description: resolved.text,
          iconUrl: null,
        };
      } else if (/Transfiguration|Sanctif/i.test(affKey)) {
        seasonalAffixes.push({
          label: lang === 'eses' ? 'Transfiguración' : 'Transfiguration',
          affix: resolved,
        });
      } else {
        allExplicits.push(resolved);
      }
    }

    // Maxroll planner items store up to 4 active affixes; extra entries beyond 4 on normal gear
    // are backup priority alternatives for the Stat Priority view. Keep card clean like Maxroll!
    const isTalismanSlot = TALISMAN_SLOTS.includes(slotId);
    const maxPrimaryExplicits = isTalismanSlot ? 6 : 4;
    const explicits = allExplicits.slice(0, maxPrimaryExplicits);
    const backupExplicits = allExplicits.length > maxPrimaryExplicits
      ? allExplicits.slice(maxPrimaryExplicits)
      : undefined;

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
      ? rawGear.tempered.filter((e: any) => e && typeof e.nid === 'number').map((e: any) => this.resolveAffix(e, lang, isMythic))
      : [];

    // Season 16 Horadric affix (rawGear.horadric)
    let horadricAffix: ResolvedAffix | undefined;
    if (rawGear.horadric && typeof rawGear.horadric.nid === 'number') {
      horadricAffix = this.resolveAffix(rawGear.horadric, lang, isMythic);
    }

    // Future-proof auto-detection: scan ANY unknown property on rawGear that carries affix { nid, values }
    const knownItemKeys = new Set([
      'id', 'power', 'upgrade', 'name', 'explicits', 'tempered', 'implicits',
      'aspects', 'sockets', 'mythic', 'horadric', 'values', 'quality',
    ]);
    for (const [propKey, propVal] of Object.entries(rawGear)) {
      if (knownItemKeys.has(propKey) || !propVal || typeof propVal !== 'object') continue;
      const list = Array.isArray(propVal) ? propVal : [propVal];
      for (const entry of list) {
        if (entry && typeof entry === 'object' && typeof (entry as any).nid === 'number') {
          seasonalAffixes.push({
            label: humanizeKey(propKey),
            affix: this.resolveAffix(entry as any, lang, isMythic),
          });
        }
      }
    }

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
      quality: typeof rawGear.upgrade === 'number' && rawGear.upgrade > 0 ? rawGear.upgrade : undefined,
      iconUrl: iconUrl(rawDbItem?.image),
      aspect,
      explicits,
      backupExplicits,
      tempered,
      horadricAffix,
      seasonalAffixes: seasonalAffixes.length > 0 ? seasonalAffixes : undefined,
      sockets,
      farmSources,
    };
  }

  private findClassTreeKey(classRef?: string | number): string | null {
    const trees = this.rawData?.skillTrees;
    if (!trees || classRef === undefined || classRef === null) return null;

    // 1. Direct numeric class index lookup (e.g. 6 -> classes["6"].tree === "Paladin_NEW")
    const byIdx = this.rawData?.classes?.[String(classRef)];
    if (byIdx?.tree && trees[byIdx.tree]) {
      return byIdx.tree;
    }

    const slug = String(classRef).toLowerCase();
    // 2. Check classes metadata by name
    for (const cls of Object.values(this.rawData?.classes || {}) as any[]) {
      if (cls?.name && String(cls.name).toLowerCase() === slug && cls.tree && trees[cls.tree]) {
        return cls.tree;
      }
    }
    // 3. Prefix fallback (e.g. Sorcerer, Barbarian, Warlock, Paladin_NEW)
    const keys = Object.keys(trees);
    const exact = keys.find((k) => k.toLowerCase() === slug);
    if (exact) return exact;
    const prefixed = keys.find((k) => k.toLowerCase().startsWith(`${slug}_`));
    return prefixed || null;
  }

  private resolveTreeNodeIds(treeKey: string, nodeIds: number[], lang: GameLanguage): {
    actives: ResolvedSkillTreeNode[];
    passives: ResolvedSkillTreeNode[];
    rankByPower: Map<string, number>;
    activeModsByPower: Map<string, Set<number>>;
  } {
    const strings = this.stringsByLang.get(lang);
    const treeNodes = this.rawData?.skillTrees?.[treeKey]?.nodes || {};
    const rewards = this.rawData?.skillTreeRewards || {};

    // Count occurrences of each node ID -> allocated ranks
    const countByNodeId = new Map<number, number>();
    for (const nid of nodeIds) {
      if (typeof nid !== 'number') continue;
      countByNodeId.set(nid, (countByNodeId.get(nid) || 0) + 1);
    }

    // First pass: collect active mods and total ranks per power so skill descriptions evaluate Mod(id) & sLevel!
    const rankByPower = new Map<string, number>();
    const activeModsByPower = new Map<string, Set<number>>();
    const pendingUpgrades: { power: string; modId: number; ranks: number; rewardId: string }[] = [];
    const nodeEntries: { rew: any; count: number }[] = [];

    for (const [nid, count] of countByNodeId.entries()) {
      const nodeDef = treeNodes[String(nid)];
      const rewardId: string | undefined = nodeDef?.rewardId;
      if (!rewardId) continue;
      const rew = rewards[rewardId];
      if (!rew || !rew.power) continue;

      if (rew.type === 1 && rew.mod !== undefined) {
        pendingUpgrades.push({ power: rew.power, modId: rew.mod, ranks: count, rewardId });
        let modSet = activeModsByPower.get(rew.power);
        if (!modSet) {
          modSet = new Set<number>();
          activeModsByPower.set(rew.power, modSet);
        }
        modSet.add(rew.mod);
        continue;
      }

      rankByPower.set(rew.power, (rankByPower.get(rew.power) || 0) + count);
      nodeEntries.push({ rew, count });
    }

    const activeMap = new Map<string, ResolvedSkillTreeNode>();
    const passiveMap = new Map<string, ResolvedSkillTreeNode>();

    for (const { rew, count } of nodeEntries) {
      const totalRank = rankByPower.get(rew.power) || count;
      const mods = activeModsByPower.get(rew.power);
      const resolved = this.resolveSkill(rew.power, lang, totalRank, mods);

      if (rew.type === 0) {
        const existing = activeMap.get(rew.power);
        if (existing) {
          existing.ranks = totalRank;
        } else {
          activeMap.set(rew.power, {
            id: rew.power,
            name: resolved.name,
            kind: 'active',
            ranks: totalRank,
            maxRanks: typeof rew.ranks === 'number' ? rew.ranks : undefined,
            category: resolved.category,
            description: resolved.description,
            iconUrl: resolved.iconUrl,
            upgrades: [],
          });
        }
      } else {
        const existing = passiveMap.get(rew.power);
        if (existing) {
          existing.ranks = totalRank;
        } else {
          passiveMap.set(rew.power, {
            id: rew.power,
            name: resolved.name,
            kind: 'passive',
            ranks: totalRank,
            maxRanks: typeof rew.ranks === 'number' ? rew.ranks : undefined,
            category: resolved.category,
            description: resolved.description,
            iconUrl: resolved.iconUrl,
          });
        }
      }
    }

    // Attach skill upgrades/modifiers to their parent active skill
    for (const up of pendingUpgrades) {
      const rawSk = this.rawData?.skills?.[up.power];
      const strSk = strings?.skills?.[up.power];
      const totalRank = rankByPower.get(up.power) || 1;
      const mods = activeModsByPower.get(up.power);
      let modName = humanizeKey(up.rewardId);
      let modDesc = '';
      if (Array.isArray(rawSk?.mods) && Array.isArray(strSk?.mods)) {
        const idx = rawSk.mods.findIndex((m: any) => m && m.id === up.modId);
        if (idx >= 0 && strSk.mods[idx]) {
          modName = cleanGenderTags(strSk.mods[idx].name) || modName;
          modDesc = cleanBlizzardMarkup(strSk.mods[idx].desc || '', {
            lang,
            sLevel: totalRank,
            activeMods: mods,
            skillData: rawSk,
            powerTables: this.rawData?.powerTables,
          });
        }
      }

      let parent = activeMap.get(up.power);
      if (!parent) {
        const resSk = this.resolveSkill(up.power, lang, totalRank, mods);
        parent = {
          id: up.power,
          name: resSk.name,
          kind: 'active',
          ranks: totalRank,
          category: resSk.category,
          description: resSk.description,
          iconUrl: resSk.iconUrl,
          upgrades: [],
        };
        activeMap.set(up.power, parent);
      }
      parent.upgrades = parent.upgrades || [];
      parent.upgrades.push({
        id: `${up.power}_${up.modId}`,
        name: modName,
        description: modDesc,
        ranks: up.ranks,
      });
    }

    return {
      actives: [...activeMap.values()].sort((a, b) => b.ranks - a.ranks),
      passives: [...passiveMap.values()].sort((a, b) => b.ranks - a.ranks),
      rankByPower,
      activeModsByPower,
    };
  }

  private buildTreeGraph(
    treeKey: string,
    nodeIds: number[],
    lang: GameLanguage,
    meta: {
      id: string;
      title: string;
      subtitle?: string;
      iconUrl?: string | null;
      rootIconUrl?: string | null;
      theme?: 'skill' | 'mercenary' | 'warplan';
      classSlug?: string;
    },
    activeModsByPower?: Map<string, Set<number>>
  ): ResolvedTreeGraph | undefined {
    const tree = this.rawData?.skillTrees?.[treeKey];
    if (!tree || !tree.graphNodes) return undefined;
    const strings = this.stringsByLang.get(lang);
    const rewards = this.rawData?.skillTreeRewards || {};

    const countByNodeId = new Map<number, number>();
    for (const nid of nodeIds) {
      if (typeof nid !== 'number') continue;
      countByNodeId.set(nid, (countByNodeId.get(nid) || 0) + 1);
    }

    const activeNodeKeys = new Set<string>();
    const graphNodes: ResolvedTreeGraphNode[] = [];

    const theme = meta.theme || 'skill';

    // Build adjacency map for skill trees so each cluster root (root === 1) resolves
    // its official Blizzard cluster name & description from connected skills' primaryTag
    const adjByNodeKey = new Map<string, string[]>();
    if (theme === 'skill' && Array.isArray(tree.connections)) {
      for (const conn of tree.connections) {
        const a = String(conn.a);
        const b = String(conn.b);
        if (!adjByNodeKey.has(a)) adjByNodeKey.set(a, []);
        if (!adjByNodeKey.has(b)) adjByNodeKey.set(b, []);
        adjByNodeKey.get(a)!.push(b);
        adjByNodeKey.get(b)!.push(a);
      }
    }

    const resolveSkillClusterLabel = (rootNodeKey: string): { name: string; desc: string } | null => {
      const neighbors = adjByNodeKey.get(rootNodeKey);
      if (!neighbors || neighbors.length === 0) return null;
      const tagCounts = new Map<string, number>();
      for (const nbKey of neighbors) {
        const nb = tree.graphNodes[nbKey];
        const rew = nb?.rewardId ? rewards[nb.rewardId] : null;
        const sk = rew?.power ? this.rawData?.skills?.[rew.power] : null;
        if (typeof sk?.primaryTag === 'string' && sk.primaryTag) {
          tagCounts.set(sk.primaryTag, (tagCounts.get(sk.primaryTag) || 0) + 1);
        }
      }
      let bestTag: string | null = null;
      let bestCount = 0;
      for (const [tag, cnt] of tagCounts.entries()) {
        if (cnt > bestCount) {
          bestCount = cnt;
          bestTag = tag;
        }
      }
      if (!bestTag) return null;
      const tagStr = strings?.skillTags?.[bestTag];
      if (!tagStr?.name) return null;
      const name = cleanGenderTags(tagStr.name);
      const desc = tagStr.nodeTip ? cleanBlizzardMarkup(tagStr.nodeTip, { lang }) : '';
      return { name, desc };
    };

    for (const [nKey, gNode] of Object.entries(tree.graphNodes) as [string, any][]) {
      const ranks = countByNodeId.get(gNode.id) || 0;
      const rootType: number = typeof gNode.root === 'number' ? gNode.root : 0;
      const isRoot = rootType > 0;
      if (ranks > 0 || rootType === 1) activeNodeKeys.add(nKey);

      if (isRoot && !gNode.rewardId) {
        const nodeStyle: ResolvedTreeGraphNode['nodeStyle'] =
          rootType === 2
            ? 'joint'
            : theme === 'mercenary'
              ? 'merc-root'
              : theme === 'skill'
                ? 'root-v2'
                : 'root';
        const clusterInfo =
          rootType === 1 && theme === 'skill' ? resolveSkillClusterLabel(nKey) : null;
        graphNodes.push({
          key: nKey,
          id: gNode.id,
          x: gNode.x,
          y: gNode.y,
          kind: 'root',
          nodeStyle,
          name: rootType === 2 ? '' : clusterInfo?.name || meta.title,
          description: rootType === 2 ? '' : clusterInfo?.desc || meta.subtitle || '',
          ranks: rootType === 1 ? 1 : 0,
          iconUrl: rootType === 2 ? null : meta.rootIconUrl || meta.iconUrl || null,
        });
        continue;
      }

      const rew = gNode.rewardId ? rewards[gNode.rewardId] : null;
      if (!rew || !rew.power) {
        graphNodes.push({
          key: nKey,
          id: gNode.id,
          x: gNode.x,
          y: gNode.y,
          kind: 'root',
          nodeStyle: 'joint',
          name: humanizeKey(gNode.rewardId || meta.title),
          description: '',
          ranks,
          iconUrl: null,
        });
        continue;
      }

      if (rew.type === 1 && rew.mod !== undefined) {
        const rawSk = this.rawData?.skills?.[rew.power];
        const strSk = strings?.skills?.[rew.power];
        const mods = activeModsByPower?.get(rew.power);
        let name = humanizeKey(gNode.rewardId);
        let desc = '';
        let modIconId: number | null = null;
        let hasBorder = false;
        if (Array.isArray(rawSk?.mods) && Array.isArray(strSk?.mods)) {
          const idx = rawSk.mods.findIndex((m: any) => m && m.id === rew.mod);
          if (idx >= 0) {
            const rawMod = rawSk.mods[idx];
            if (rawMod?.border) hasBorder = true;
            if (Array.isArray(rawMod?.icons) && rawMod.icons[0] > 0) modIconId = rawMod.icons[0];
            if (strSk.mods[idx]) {
              name = cleanGenderTags(strSk.mods[idx].name) || name;
              desc = cleanBlizzardMarkup(strSk.mods[idx].desc || '', {
                lang,
                sLevel: Math.max(1, ranks),
                activeMods: mods,
                skillData: rawSk,
                powerTables: this.rawData?.powerTables,
              });
            }
          }
        }
        const fallbackSkillIcon = Array.isArray(rawSk?.icons) ? rawSk.icons.find((n: number) => n > 0) : null;
        const icon = iconUrl(modIconId || fallbackSkillIcon);
        graphNodes.push({
          key: nKey,
          id: gNode.id,
          x: gNode.x,
          y: gNode.y,
          kind: 'upgrade',
          nodeStyle: hasBorder ? 'mod' : 'mod-minor',
          name,
          description: desc,
          ranks,
          maxRanks: typeof rew.ranks === 'number' ? rew.ranks : undefined,
          iconUrl: icon,
        });
      } else {
        const mods = activeModsByPower?.get(rew.power);
        const rawSk = this.rawData?.skills?.[rew.power];
        const resolved = this.resolveSkill(rew.power, lang, Math.max(1, ranks), mods);
        let nodeStyle: ResolvedTreeGraphNode['nodeStyle'];
        if (rew.type === 0) {
          nodeStyle = theme === 'mercenary' ? 'merc-skill' : 'skill-v2';
        } else if (theme === 'mercenary') {
          nodeStyle = 'merc-passive';
        } else if (theme === 'warplan') {
          nodeStyle = gNode.group !== undefined ? 'war-choice' : 'war';
        } else {
          nodeStyle = rawSk?.keystone ? 'keystone' : 'passive';
        }
        graphNodes.push({
          key: nKey,
          id: gNode.id,
          x: gNode.x,
          y: gNode.y,
          kind: rew.type === 0 ? 'active' : 'passive',
          nodeStyle,
          name: resolved.name,
          description: resolved.description,
          category: resolved.category,
          ranks,
          maxRanks: typeof rew.ranks === 'number' ? rew.ranks : undefined,
          iconUrl: resolved.iconUrl,
        });
      }
    }

    // Mark joint (root===2) nodes as active if any connected neighbor is active
    const adj = new Map<string, string[]>();
    for (const conn of tree.connections || []) {
      const a = String(conn.a);
      const b = String(conn.b);
      if (!adj.has(a)) adj.set(a, []);
      if (!adj.has(b)) adj.set(b, []);
      adj.get(a)!.push(b);
      adj.get(b)!.push(a);
    }
    for (const gn of graphNodes) {
      if (gn.nodeStyle === 'joint') {
        const neighbors = adj.get(gn.key) || [];
        if (neighbors.some((nk) => activeNodeKeys.has(nk))) {
          gn.ranks = 1;
          activeNodeKeys.add(gn.key);
        }
      }
    }

    const edges: ResolvedTreeGraphEdge[] = [];
    for (const conn of tree.connections || []) {
      const from = String(conn.a);
      const to = String(conn.b);
      edges.push({
        from,
        to,
        corners: conn.c,
        active: activeNodeKeys.has(from) && activeNodeKeys.has(to),
      });
    }

    return {
      id: meta.id,
      title: meta.title,
      subtitle: meta.subtitle,
      iconUrl: meta.iconUrl,
      theme: meta.theme,
      classSlug: meta.classSlug,
      totalPoints: nodeIds.length,
      nodes: graphNodes,
      edges,
    };
  }

  private resolveSkillTreeSteps(
    profile: any,
    lang: GameLanguage
  ): {
    steps: ResolvedSkillTreeStep[];
    latestRankMap: Map<string, number>;
    latestModsMap: Map<string, Set<number>>;
  } {
    const st = profile.skillTree;
    const latestRankMap = new Map<string, number>();
    const latestModsMap = new Map<string, Set<number>>();
    if (!st || typeof st !== 'object') return { steps: [], latestRankMap, latestModsMap };

    // Legacy format: Record<skillKey, number>
    if (!Array.isArray(st.steps)) {
      const actives: ResolvedSkillTreeNode[] = [];
      const passives: ResolvedSkillTreeNode[] = [];
      let total = 0;
      for (const [k, v] of Object.entries(st)) {
        if (typeof v !== 'number' || v <= 0) continue;
        total += v;
        latestRankMap.set(k, v);
        const res = this.resolveSkill(k, lang, v);
        const isPassive = /passive/i.test(k) || /pasiva/i.test(res.category);
        (isPassive ? passives : actives).push({
          id: k,
          name: res.name,
          kind: isPassive ? 'passive' : 'active',
          ranks: v,
          category: res.category,
          description: res.description,
          iconUrl: res.iconUrl,
        });
      }
      if (total === 0) return { steps: [], latestRankMap, latestModsMap };
      return {
        steps: [{ name: profile.name || 'Endgame', totalPoints: total, actives, passives }],
        latestRankMap,
        latestModsMap,
      };
    }

    const treeKey = this.findClassTreeKey(profile.class);
    if (!treeKey) return { steps: [], latestRankMap, latestModsMap };
    const clsMeta = this.rawData?.classes?.[String(profile.class)];
    const classSlug = clsMeta?.name
      ? String(clsMeta.name).toLowerCase()
      : treeKey.replace(/_NEW$/i, '').toLowerCase();

    const steps: ResolvedSkillTreeStep[] = [];
    for (const rawStep of st.steps) {
      if (!rawStep || !Array.isArray(rawStep.data) || rawStep.data.length === 0) continue;
      const resolved = this.resolveTreeNodeIds(treeKey, rawStep.data, lang);
      const stepName = String(rawStep.name || profile.name || 'Endgame');
      const graph = this.buildTreeGraph(
        treeKey,
        rawStep.data,
        lang,
        { id: `skilltree-${treeKey}-${steps.length}`, title: stepName, theme: 'skill', classSlug },
        resolved.activeModsByPower
      );
      steps.push({
        name: stepName,
        totalPoints: rawStep.data.length,
        actives: resolved.actives,
        passives: resolved.passives,
        graph,
      });
      latestRankMap.clear();
      for (const [k, v] of resolved.rankByPower.entries()) latestRankMap.set(k, v);
      latestModsMap.clear();
      for (const [k, v] of resolved.activeModsByPower.entries()) latestModsMap.set(k, v);
    }

    return { steps, latestRankMap, latestModsMap };
  }

  private resolveParagonNodeStats(nodeDef: any, lang: GameLanguage): string[] {
    if (!nodeDef || !Array.isArray(nodeDef.attributes)) return [];
    const strings = this.stringsByLang.get(lang);
    const attrDescLower = this.attrDescLowerByLang.get(lang);
    const formulas = this.rawData?.attributeFormulas || {};
    const fallbackDict = lang === 'eses' ? ATTR_FALLBACK_NAMES_ES : ATTR_FALLBACK_NAMES_EN;
    const out: string[] = [];

    for (const attr of nodeDef.attributes) {
      if (!attr || attr.id === undefined) continue;
      const attrMeta = this.rawData?.attributes?.[String(attr.id)];
      const attrName: string = attrMeta?.name || '';
      const rawVal =
        typeof attr.value === 'number'
          ? attr.value
          : typeof attr.formula === 'string' && typeof formulas[attr.formula] === 'number'
            ? formulas[attr.formula]
            : undefined;
      const paramText = this.resolveAttributeParam(attrMeta?.paramType, attr.param, lang);
      const template = attrName
        ? strings?.attributeDescriptions?.[attrName] || attrDescLower?.get(attrName.toLowerCase())
        : undefined;

      if (template && rawVal !== undefined) {
        const cleaned = cleanBlizzardMarkup(template, { values: [rawVal], paramText, lang });
        if (cleaned && !/#/.test(cleaned)) {
          out.push(cleaned);
          continue;
        }
      }
      const label = (attrName && fallbackDict[attrName]) || paramText || humanizeKey(attrName);
      if (label && rawVal !== undefined) {
        const isPct = Math.abs(rawVal) > 0 && Math.abs(rawVal) < 1;
        const valStr = isPct ? `${Math.round(rawVal * 1000) / 10}%` : `${Math.round(rawVal * 10) / 10}`;
        out.push(`+${valStr} ${label}`);
      } else if (label) {
        out.push(label);
      }
    }
    return out;
  }

  private resolveParagonSteps(profile: any, lang: GameLanguage): ResolvedParagonStep[] {
    const pg = profile.paragon;
    if (!pg || typeof pg !== 'object') return [];
    const strings = this.stringsByLang.get(lang);
    const rawSteps: any[] = Array.isArray(pg.steps)
      ? pg.steps
      : Array.isArray(pg.boards)
        ? [{ name: profile.name || 'Paragon', data: { boards: pg.boards } }]
        : [];

    const steps: ResolvedParagonStep[] = [];
    for (const rawStep of rawSteps) {
      const boardsArr: any[] = rawStep?.data?.boards || rawStep?.boards || [];
      if (!Array.isArray(boardsArr) || boardsArr.length === 0) continue;

      let totalPoints = 0;
      const resolvedBoards: ResolvedParagonBoard[] = [];

      boardsArr.forEach((b: any, idx: number) => {
        if (!b || !b.id) return;
        const boardId = String(b.id);
        const boardDef = this.rawData?.paragonBoards?.[boardId];
        const boardStr = strings?.paragonBoards?.[boardId];
        const width: number = boardDef?.width || 21;
        const rawNodes: (string | null)[] = Array.isArray(boardDef?.nodes) ? boardDef.nodes : [];
        const selectedMap: Record<string, number> = b.nodes && typeof b.nodes === 'object' ? b.nodes : {};
        const rotation = ((typeof b.rotation === 'number' ? b.rotation : 0) % 4 + 4) % 4;
        const posX = typeof b.position?.x === 'number' ? b.position.x : idx;
        const posY = typeof b.position?.y === 'number' ? b.position.y : 0;

        // Glyph resolution first so socket cell gets full tooltip metadata
        let glyph: ResolvedParagonBoard['glyph'] | undefined;
        if (b.glyph) {
          const glyphId = String(b.glyph);
          const glyphDef = this.rawData?.paragonGlyphs?.[glyphId];
          const glyphStr = strings?.paragonGlyphs?.[glyphId];
          const glyphIconId = Array.isArray(glyphDef?.icon) ? glyphDef.icon[0] : null;
          const effects: string[] = [];
          if (Array.isArray(glyphDef?.affixes)) {
            for (const gAffKey of glyphDef.affixes) {
              const gAffStr = strings?.paragonGlyphAffixes?.[gAffKey];
              if (gAffStr?.desc) {
                const cleaned = cleanBlizzardMarkup(gAffStr.desc, { lang });
                if (cleaned) effects.push(cleaned);
              }
            }
          }
          glyph = {
            id: glyphId,
            name: cleanGenderTags(glyphStr?.name) || humanizeKey(glyphId),
            level: typeof b.glyphLevel === 'number' ? b.glyphLevel : 100,
            iconUrl: iconUrl(glyphIconId),
            effects,
          };
        }

        let pointsSpent = 0;
        let legendaryNode: ResolvedParagonBoard['legendaryNode'] | undefined;
        const rareNodesSet = new Set<string>();
        const cells: ResolvedParagonBoardCell[] = [];
        const paragonIconsArr: number[] = this.rawData?.icons?.paragon || [];
        const iconIdxByMask = new Map<number, number>();
        for (let i = 0; i < paragonIconsArr.length; i++) {
          iconIdxByMask.set(paragonIconsArr[i], i);
        }

        for (let cellIdx = 0; cellIdx < rawNodes.length; cellIdx++) {
          const nodeKey = rawNodes[cellIdx];
          if (!nodeKey) continue;

          const active = Boolean(selectedMap[String(cellIdx)]);
          if (active) pointsSpent += 1;

          const nodeDef = this.rawData?.paragonNodes?.[nodeKey];
          const nodeStr = strings?.paragonNodes?.[nodeKey];
          const rarityNum = typeof nodeDef?.rarity === 'number' ? nodeDef.rarity : 0;

          let kind: ResolvedParagonBoardCell['kind'] = 'normal';
          if (nodeDef?.start || /^StartNode/i.test(nodeKey)) kind = 'start';
          else if (nodeDef?.socket || nodeKey === 'Generic_Socket' || /Socket/i.test(nodeKey)) kind = 'socket';
          else if (nodeDef?.gate || nodeKey === 'Generic_Gate' || /Gate/i.test(nodeKey)) kind = 'gate';
          else if (rarityNum === 4 || /Legendary/i.test(nodeKey)) kind = 'legendary';
          else if (rarityNum === 3 || /Rare/i.test(nodeKey)) kind = 'rare';
          else if (rarityNum === 2 || /Magic/i.test(nodeKey)) kind = 'magic';

          const iconIdx =
            typeof nodeDef?.iconMask === 'number' ? iconIdxByMask.get(nodeDef.iconMask) : undefined;

          let cellName = '';
          let cellStats: string[] | undefined;

          if (kind === 'start') {
            cellName = lang === 'eses' ? 'Nodo Inicial' : 'Starting Node';
          } else if (kind === 'legendary') {
            const powerKey: string | undefined = nodeDef?.power;
            const powerStr = powerKey ? strings?.skills?.[powerKey] : null;
            const lName = cleanGenderTags(nodeStr?.name || powerStr?.name) || humanizeKey(nodeKey);
            const lDesc = cleanBlizzardMarkup(powerStr?.desc || nodeStr?.desc || '', { lang });
            legendaryNode = { name: lName, description: lDesc, allocated: active };
            cellName = lName;
            if (lDesc) cellStats = [lDesc];
          } else if (kind === 'socket') {
            cellName = glyph
              ? `${lang === 'eses' ? 'Glifo' : 'Glyph'}: ${glyph.name} (Niv. ${glyph.level})`
              : lang === 'eses' ? 'Engarce de Glifo' : 'Glyph Socket';
            if (glyph?.effects?.length) cellStats = glyph.effects;
          } else if (kind === 'gate') {
            cellName = lang === 'eses' ? 'Portal de Conexión de Tablero' : 'Board Attachment Gate';
          } else {
            cellStats = this.resolveParagonNodeStats(nodeDef, lang);
            const localizedName = cleanGenderTags(nodeStr?.name);
            cellName = localizedName || cellStats[0] || humanizeKey(nodeKey);
            if (kind === 'rare' && active && localizedName) {
              rareNodesSet.add(localizedName);
            }
          }

          const rawX = cellIdx % width;
          const rawY = Math.floor(cellIdx / width);
          let rx = rawX;
          let ry = rawY;
          if (rotation === 1) {
            rx = width - 1 - rawY;
            ry = rawX;
          } else if (rotation === 2) {
            rx = width - 1 - rawX;
            ry = width - 1 - rawY;
          } else if (rotation === 3) {
            rx = rawY;
            ry = width - 1 - rawX;
          }

          cells.push({
            x: rx,
            y: ry,
            kind,
            active: active || kind === 'start',
            iconIdx,
            name: cellName,
            stats: cellStats && cellStats.length > 0 ? cellStats : undefined,
          });
        }

        totalPoints += pointsSpent;

        resolvedBoards.push({
          id: boardId,
          order: idx + 1,
          name: cleanGenderTags(boardStr?.name) || (idx === 0 ? (lang === 'eses' ? 'Tablero inicial' : 'Starting Board') : humanizeKey(boardId)),
          posX,
          posY,
          rotation,
          pointsSpent,
          glyph,
          legendaryNode,
          rareNodes: [...rareNodesSet],
          gridWidth: width,
          cells,
        });
      });

      if (resolvedBoards.length > 0) {
        steps.push({
          name: String(rawStep?.name || `Paragón (${totalPoints} pts)`),
          totalPoints,
          boards: resolvedBoards,
        });
      }
    }

    return steps;
  }

  private resolveMercenary(profile: any, lang: GameLanguage): BuildVariantData['mercenary'] {
    const strings = this.stringsByLang.get(lang);
    const mercObj = profile.mercenary || {};
    const primaryMercKey: string | undefined = mercObj.id || mercObj.primary || mercObj.hired || mercObj.mercenary;
    const reinfMercKey: string | undefined = mercObj.support || mercObj.reinforcement || mercObj.reinforce;

    const primaryName = primaryMercKey
      ? cleanGenderTags(strings?.mercenaries?.[primaryMercKey]?.name) || humanizeKey(String(primaryMercKey))
      : undefined;
    const reinfName = reinfMercKey
      ? cleanGenderTags(strings?.mercenaries?.[reinfMercKey]?.name) || humanizeKey(String(reinfMercKey))
      : undefined;

    // Resolve hired mercenary tree nodes & interactive tree graph
    let primaryTree: ResolvedSkill[] | undefined;
    let primaryGraph: ResolvedTreeGraph | undefined;
    if (primaryMercKey && Array.isArray(mercObj.tree) && mercObj.tree.length > 0) {
      const mercDef = this.rawData?.mercenaries?.[primaryMercKey];
      const treeKey: string | undefined = mercDef?.tree;
      if (treeKey) {
        const res = this.resolveTreeNodeIds(treeKey, mercObj.tree, lang);
        const combined = [...res.actives, ...res.passives].map((n) => ({
          id: n.id,
          name: n.name,
          iconUrl: n.iconUrl,
          category: n.kind === 'active' ? (lang === 'eses' ? 'Habilidad' : 'Skill') : (lang === 'eses' ? 'Pasiva' : 'Passive'),
          description: n.description,
          ranks: n.ranks,
        }));
        if (combined.length > 0) primaryTree = combined;
        primaryGraph = this.buildTreeGraph(treeKey, mercObj.tree, lang, {
          id: `merc-${primaryMercKey}`,
          title: primaryName || humanizeKey(primaryMercKey),
          subtitle: lang === 'eses' ? 'Mercenario Contratado' : 'Hired Mercenary',
          theme: 'mercenary',
        });
      }
    }

    // Resolve reinforcement skill & trigger
    let reinforcementSkill: ResolvedSkill | undefined;
    let reinforcementTrigger: string | undefined;
    if (Array.isArray(mercObj.supportSkills) && mercObj.supportSkills.length > 0) {
      const [skillId, triggerId] = mercObj.supportSkills;
      if (skillId) {
        reinforcementSkill = this.resolveSkill(skillId, lang);
      }
      if (triggerId) {
        const trigStr = String(triggerId);
        if (trigStr === 'trigger_skill' || trigStr === 'any_skill') {
          reinforcementTrigger = lang === 'eses' ? 'Al lanzar cualquier habilidad' : 'When casting any skill';
        } else if (trigStr === 'trigger_injured' || trigStr === 'injured') {
          reinforcementTrigger = lang === 'eses' ? 'Al quedar herido' : 'When Injured';
        } else if (trigStr === 'trigger_cc' || trigStr === 'cc') {
          reinforcementTrigger = lang === 'eses' ? 'Al sufrir control de masas' : 'When Crowd Controlled';
        } else if (strings?.skills?.[trigStr]?.name) {
          const skName = cleanGenderTags(strings.skills[trigStr].name);
          reinforcementTrigger = lang === 'eses' ? `Al lanzar ${skName}` : `When casting ${skName}`;
        } else {
          reinforcementTrigger = humanizeKey(trigStr);
        }
      }
    }

    return {
      primary: primaryName,
      primaryId: primaryMercKey,
      primaryTree,
      primaryGraph,
      reinforcement: reinfName,
      reinforcementId: reinfMercKey,
      reinforcementSkill,
      reinforcementTrigger,
    };
  }

  private resolveClassMechanics(profile: any, lang: GameLanguage): ResolvedMechanicGroup[] {
    const strings = this.stringsByLang.get(lang);
    const groups: ResolvedMechanicGroup[] = [];

    // Paladin Oath (Season 16+)
    if (typeof profile.oath === 'string' && profile.oath) {
      const oathKey = profile.oath;
      const oathSkill = this.resolveSkill(oathKey, lang);
      let oathTitle = oathSkill.name;
      let oathDesc = oathSkill.description;
      const rawPalOaths: any[] = this.rawData?.classes?.['6']?.paladinOaths || [];
      const strPalOaths: any[] = strings?.classes?.['6']?.paladinOaths || [];
      const oIdx = rawPalOaths.findIndex((o) => o?.power === oathKey);
      if (oIdx >= 0 && strPalOaths[oIdx]) {
        oathTitle = cleanGenderTags(strPalOaths[oIdx].name) || oathTitle;
        if (!oathDesc && strPalOaths[oIdx].desc) {
          oathDesc = cleanBlizzardMarkup(strPalOaths[oIdx].desc, { lang });
        }
      }
      groups.push({
        id: 'paladin-oath',
        title: lang === 'eses' ? 'Juramento de Paladín' : 'Paladin Oath',
        entries: [{ name: oathTitle, description: oathDesc, iconUrl: oathSkill.iconUrl }],
      });
    }

    // Generic auto-resolver for other class mechanics (Spirit Hall, Boons, Arsenal, Specialization, Book of Dead, etc.)
    const classMechKeys: { key: string; es: string; en: string }[] = [
      { key: 'spiritHall', es: 'Salón de los Espíritus', en: 'Spirit Hall' },
      { key: 'boons', es: 'Bendiciones Espirituales', en: 'Spirit Boons' },
      { key: 'spiritBoons', es: 'Bendiciones Espirituales', en: 'Spirit Boons' },
      { key: 'specialization', es: 'Especialización', en: 'Specialization' },
      { key: 'arsenal', es: 'Arsenal y Pericia', en: 'Arsenal & Expertise' },
      { key: 'expertise', es: 'Pericia de Arma', en: 'Weapon Expertise' },
      { key: 'bookOfTheDead', es: 'Libro de los Muertos', en: 'Book of the Dead' },
    ];
    for (const cm of classMechKeys) {
      const val = profile[cm.key];
      if (!val) continue;
      const entries = this.resolveGenericMechanicValue(val, lang);
      if (entries.length > 0) {
        groups.push({
          id: `class-${cm.key}`,
          title: lang === 'eses' ? cm.es : cm.en,
          entries,
        });
      }
    }

    return groups;
  }

  private resolveGenericMechanicValue(val: any, lang: GameLanguage): ResolvedMechanicEntry[] {
    const entries: ResolvedMechanicEntry[] = [];
    const seen = new Set<string>();
    const pushRef = (ref: string | number) => {
      const s = String(ref).trim();
      if (!s || seen.has(s)) return;
      if (this.rawData?.skills?.[s] || this.stringsByLang.get(lang)?.skills?.[s]) {
        seen.add(s);
        const sk = this.resolveSkill(s, lang);
        entries.push({ name: sk.name, description: sk.description, iconUrl: sk.iconUrl });
      } else if (this.rawData?.affixes?.[s] || this.stringsByLang.get(lang)?.affixes?.[s]) {
        seen.add(s);
        const strAff = this.stringsByLang.get(lang)?.affixes?.[s];
        entries.push({
          name: cleanGenderTags(strAff?.prefix || strAff?.suffix) || humanizeKey(s),
          description: cleanBlizzardMarkup(strAff?.desc || '', { lang }),
        });
      }
    };

    const walk = (node: any, depth = 0) => {
      if (node === null || node === undefined || depth > 4) return;
      if (typeof node === 'string') {
        pushRef(node);
      } else if (Array.isArray(node)) {
        for (const item of node) walk(item, depth + 1);
      } else if (typeof node === 'object') {
        if (typeof node.nid === 'number') {
          const aff = this.resolveAffix(node, lang);
          if (!seen.has(aff.key)) {
            seen.add(aff.key);
            entries.push({ name: aff.name, description: aff.text });
          }
          return;
        }
        for (const v of Object.values(node)) walk(v, depth + 1);
      }
    };
    walk(val);
    return entries;
  }

  private resolveWarPlans(profile: any, lang: GameLanguage): ResolvedTreeGraph[] {
    if (!Array.isArray(profile.warPlans) || !Array.isArray(this.rawData?.warPlans)) return [];
    const strings = this.stringsByLang.get(lang);
    const strWarPlans = Array.isArray(strings?.warPlans) ? strings.warPlans : [];
    const graphs: ResolvedTreeGraph[] = [];

    profile.warPlans.forEach((nodeIds: any, idx: number) => {
      if (!Array.isArray(nodeIds) || nodeIds.length === 0) return;
      const wpDef = this.rawData?.warPlans?.[idx];
      const wpStr = strWarPlans[idx];
      if (!wpDef?.tree) return;
      const g = this.buildTreeGraph(wpDef.tree, nodeIds, lang, {
        id: `warplan-${idx}`,
        title: cleanGenderTags(wpStr?.name) || humanizeKey(wpDef.tree),
        subtitle: lang === 'eses' ? 'Plan de Guerra' : 'War Plan',
        iconUrl: iconUrl(wpDef.icon),
        rootIconUrl: iconUrl(wpDef.rootIcon || wpDef.icon),
        theme: 'warplan',
      });
      if (g && g.nodes.length > 0) graphs.push(g);
    });

    return graphs;
  }

  private resolveSeasonalMechanics(profile: any, lang: GameLanguage): ResolvedMechanicGroup[] {
    const groups: ResolvedMechanicGroup[] = [];

    // Future-proof auto-scanner: discover ANY unknown seasonal properties on profile
    // (e.g. Season 17+ mechanics added by Blizzard/Maxroll without requiring an app update)
    const knownProfileKeys = new Set([
      'name', 'class', 'level', 'items', 'skillTree', 'skillBar', 'enchants',
      'paragon', 'mercenary', 'widgetNotes', 'faqs', 'rotations', 'world',
      'elixirs', 'warPlans', 'oath', 'spiritHall', 'boons', 'spiritBoons',
      'specialization', 'arsenal', 'expertise', 'bookOfTheDead',
    ]);
    for (const [k, v] of Object.entries(profile)) {
      if (knownProfileKeys.has(k) || !v) continue;
      if (Array.isArray(v) && v.length === 0) continue;
      const entries = this.resolveGenericMechanicValue(v, lang);
      if (entries.length > 0) {
        groups.push({
          id: `seasonal-${k}`,
          title: humanizeKey(k),
          subtitle: lang === 'eses' ? 'Mecánica de Temporada' : 'Seasonal Mechanic',
          entries,
        });
      }
    }

    return groups;
  }

  resolveProfileVariant(
    profile: any,
    allItemsMap: Record<string, any>,
    lang: GameLanguage,
    bossSourcesByItemNid?: Map<number, string[]>
  ): BuildVariantData {
    const { steps: skillTreeSteps, latestRankMap, latestModsMap } = this.resolveSkillTreeSteps(profile, lang);
    const paragonSteps = this.resolveParagonSteps(profile, lang);

    const skillBar: ResolvedSkill[] = Array.isArray(profile.skillBar)
      ? profile.skillBar
          .filter((id: any) => typeof id === 'string' && id.length > 0)
          .map((id: string) => this.resolveSkill(id, lang, latestRankMap.get(id), latestModsMap.get(id)))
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

    // Any extra unknown slot IDs (future seasons / new equipment slots!)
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

    // Aggregate stat priorities from gear explicits + backups + tempered
    const statCountMap = new Map<string, { count: number; slots: Set<string> }>();
    for (const item of gear) {
      for (const aff of [...item.explicits, ...(item.backupExplicits || []), ...item.tempered]) {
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

    const mercenary = this.resolveMercenary(profile, lang);
    const warPlans = this.resolveWarPlans(profile, lang);
    const classMechanics = this.resolveClassMechanics(profile, lang);
    const seasonalMechanics = this.resolveSeasonalMechanics(profile, lang);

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
      skillTreeSteps: skillTreeSteps.length > 0 ? skillTreeSteps : undefined,
      paragonSteps: paragonSteps.length > 0 ? paragonSteps : undefined,
      gear,
      talisman,
      aspectsSummary,
      statPriorities,
      mercenary,
      warPlans: warPlans.length > 0 ? warPlans : undefined,
      classMechanics: classMechanics.length > 0 ? classMechanics : undefined,
      seasonalMechanics: seasonalMechanics.length > 0 ? seasonalMechanics : undefined,
      notes,
      faqs,
    };
  }
}
