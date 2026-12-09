import crypto from 'crypto';
import { DiskCache } from './cache';

const TRANSLATE_ENDPOINT = 'https://translate.googleapis.com/translate_a/single';
const USER_AGENT =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

/**
 * Curated official Diablo IV Spanish terms (Blizzard ES + DiabloNext) for bosses,
 * zones, lairs, endgame activities, stats, mechanics and classes.
 * These override any literal machine translation.
 */
export const CURATED_D4_GLOSSARY_EN_ES: Record<string, string> = {
  // Lair Bosses & Pinnacle Bosses (official Blizzard ES / DiabloNext)
  'Echo of Varshan': 'Eco de Varshan',
  'Varshan': 'Varshan',
  'Grigoire, The Galvanic Saint': 'Grigoire, el Santo Galvánico',
  'Grigoire, the Galvanic Saint': 'Grigoire, el Santo Galvánico',
  'Grigoire': 'Grigoire',
  'The Beast in the Ice': 'La Bestia del Hielo',
  'Beast in the Ice': 'Bestia del Hielo',
  'Lord Zir': 'Lord Zir',
  'Urivar': 'Urivar',
  'Duriel, King of Maggots': 'Duriel, Rey de los Gusanos',
  'Duriel, Maggot King': 'Duriel, Rey de los Gusanos',
  'Duriel': 'Duriel',
  'Andariel, Maiden of Anguish': 'Andariel, Doncella de la Angustia',
  'Andariel': 'Andariel',
  'Harbinger of Hatred': 'Heraldo del Odio',
  'The Butcher': 'El Carnicero',
  'Astaroth': 'Astaroth',
  'Bartuc': 'Bartuc',
  'Belial, Lord of Lies': 'Belial, Señor de la Mentira',
  'Belial': 'Belial',
  'Echo of Lilith': 'Eco de Lilith',
  'Uber Lilith': 'Eco de Lilith',
  'Ashava the Pestilent': 'Ashava la Pestilente',
  'Avarice the Gold Cursed': 'Avaricia el Maldito de Oro',
  'Wandering Death': 'Muerte Errante',

  // Boss Loot section titles
  'New Season Uniques': 'Nuevos Únicos de Temporada',
  'Non-Boss Uniques': 'Únicos de Mundo (No Jefe)',
  'Mythics': 'Míticos Únicos',
  'Mythic Uniques': 'Míticos Únicos',
  'Mythic Unique': 'Mítico Único',

  // Regions & Boss Lairs (official Blizzard ES)
  'the Fractured Peaks': 'las Cimas Quebradas',
  'The Fractured Peaks': 'Las Cimas Quebradas',
  'Fractured Peaks': 'Cimas Quebradas',
  'the Dry Steppes': 'las Estepas Adustas',
  'The Dry Steppes': 'Las Estepas Adustas',
  'Dry Steppes': 'Estepas Adustas',
  'Hawezar': 'Hawezar',
  'Kehjistan': 'Kehjistan',
  'Scosglen': 'Scosglen',
  'Nahantu': 'Nahantu',
  'Tree of Whispers': 'Árbol de los Susurros',
  'The Malignant Burrow': 'La Madriguera Maligna',
  'Malignant Burrow': 'Madriguera Maligna',
  'The Hall of the Penitent': 'El Salón del Penitente',
  'Hall of the Penitent': 'Salón del Penitente',
  'The Glacial Fissure': 'La Fisura Glacial',
  'Glacial Fissure': 'Fisura Glacial',
  'The Darkened Way': 'La Senda Oscurecida',
  'Darkened Way': 'Senda Oscurecida',
  'The Gaping Crevasse': 'La Grieta Abierta',
  'Gaping Crevasse': 'Grieta Abierta',
  "Hanged Man's Hall": 'Salón del Ahorcado',
  'Kurast Undercity': 'Infraciudad de Kurast',
  'Waypoint': 'Transportador',
  'Kyovashad': 'Kyovashad',
  'Ked Bardu': 'Ked Bardu',
  'Gea Kul': 'Gea Kul',
  'Cerrigar': 'Cerrigar',
  'Zarbinzet': 'Zarbinzet',

  // Classes
  'Barbarian': 'Bárbaro',
  'Druid': 'Druida',
  'Necromancer': 'Nigromante',
  'Paladin': 'Paladín',
  'Rogue': 'Pícaro',
  'Sorcerer': 'Hechicero',
  'Spiritborn': 'Espiritualista',
  'Warlock': 'Brujo',

  // Endgame Activities & Systems (official ES / DiabloNext)
  'Lair Bosses': 'Jefes de Guarida',
  'Lair Boss': 'Jefe de Guarida',
  'World Bosses': 'Jefes del Mundo',
  'World Boss': 'Jefe del Mundo',
  'Boss Lair Keys': 'Llaves de Guarida',
  'Lair Keys': 'Llaves de Guarida',
  'Lair Key': 'Llave de Guarida',
  'Helltides': 'Mareas Infernales',
  'Helltide': 'Marea Infernal',
  'Infernal Hordes': 'Hordas Infernales',
  'Nightmare Dungeons': 'Mazmorras de Pesadilla',
  'Nightmare Dungeon': 'Mazmorra de Pesadilla',
  'The Pit': 'El Foso',
  'Pit Push': 'Empuje de Foso',
  'Pit & Tower Push': 'Empuje de Foso y Torre',
  'Whisper Caches': 'Alijos de Susurros',
  'Whispers': 'Susurros',
  'Obols': 'Óbolos',
  'Horadric Cube': 'Cubo Horádrico',
  'Runewords': 'Palabras Rúnicas',
  'Runeword': 'Palabra Rúnica',
  'Tempering': 'Templado',
  'Masterworking': 'Maximización',
  'Sanctuary': 'Santuario',
  'Paragon Board': 'Tablero de Paragón',
  'Paragon Boards': 'Tableros de Paragón',
  'Paragon Glyphs': 'Glifos de Paragón',
  'Paragon Glyph': 'Glifo de Paragón',
  'Paragon': 'Paragón',
  'Glyph Leveling Priorities': 'Prioridades de subida de Glifos',
  'Glyph Leveling Priority': 'Prioridad de subida de Glifos',
  'Skill Tree': 'Árbol de habilidades',
  'Torment 1': 'Tormento I',
  'Torment 2': 'Tormento II',
  'Torment 3': 'Tormento III',
  'Torment 4': 'Tormento IV',
  'Torment': 'Tormento',
  'Loot Filter': 'Filtro de botín',
  'Loot Filters': 'Filtros de botín',

  // Core Combat Mechanics & Stats
  'Greater Affixes': 'Afijos superiores',
  'Greater Affix': 'Afijo superior',
  'Lucky Hit Chance': 'Probabilidad de golpe de suerte',
  'Lucky Hit': 'Golpe de suerte',
  'Crowd Controlled': 'afectados por control de masas',
  'Crowd Control': 'Control de masas',
  'Critical Strike Chance': 'Probabilidad de golpe crítico',
  'Critical Strike Damage': 'Daño de golpe crítico',
  'Critical Strikes': 'Golpes críticos',
  'Critical Strike': 'Golpe crítico',
  'Overpower Damage': 'Daño de arrollamiento',
  'Overpower': 'Arrollamiento',
  'Vulnerable Damage': 'Daño por vulnerabilidad',
  'Vulnerable': 'Vulnerable',
  'Unstoppable': 'Imparable',
  'Fortify': 'Fortificación',
  'Barrier': 'Barrera',
  'Berserking': 'Frenesí',
  'Thorns': 'Espinas',
  'Resolve': 'Resolución',
  'Cooldown Reduction': 'Reducción de tiempo de reutilización',
  'Resource Cost Reduction': 'Reducción de coste de recursos',
  'Attack Speed': 'Velocidad de ataque',
  'Movement Speed': 'Velocidad de movimiento',
  'Damage Reduction': 'Reducción de daño',
  'Maximum Life': 'Vida máxima',
  'Maximum Resource': 'Recurso máximo',
  'All Stats': 'Todas las estadísticas',
  'Skill Size': 'Tamaño de habilidad',
  'Mythic Priority Order': 'Orden de prioridad de Míticos',
  'Armor Cap': 'Límite de armadura',
  'Block Chance': 'Probabilidad de bloqueo',
  'Hit Count As Blocking': 'Golpes cuentan como bloqueo',
  'Knock Back': 'Repeler',
  'Weaken': 'Debilitar',
  'Slow': 'Ralentizar',
  'Stun': 'Aturdir',
  'Freeze': 'Congelar',
  'Chill': 'Helar',
  'Immobilize': 'Inmovilizar',
  'Daze': 'Atontar',
  'Taunt': 'Provocar',
  'Fear': 'Amedrentar',
  'Bleed': 'Sangrado',
  'Burn': 'Quemadura',
  'Poison': 'Veneno',
  'Shadow': 'Sombra',
  'Physical': 'Físico',
  'Lightning': 'Rayos',
  'Cold': 'Frío',
  'Fire': 'Fuego',
  'Holy': 'Sagrado',

  // Build / Guide common terms
  'Endgame Build Guide': 'Guía de Build Endgame',
  'Leveling Build Guide': 'Guía de Build de Subida de Nivel',
  'Build Guide': 'Guía de Build',
  'Boss Guide': 'Guía de Jefe',
  'Tier List': 'Tier List',
  'Boss Loot Table Cheat Sheet': 'Tabla de Botín de Jefes',
  'Bosses Overview': 'Resumen de Jefes',
  'Overall Endgame Builds Tier List': 'Tier List General de Endgame',
  'Endgame Builds Tier List': 'Tier List Endgame',
  'Endgame Tier List': 'Tier List Endgame',
  'Leveling Builds Tier List': 'Tier List de Leveling',
  'Leveling Tier List': 'Tier List de Leveling',
  'Pit & Tower Push Tier List': 'Tier List de Push (Foso y Torre)',
  'Push Builds Tier List': 'Tier List de Push',
  'Push Tier List': 'Tier List de Push',
  'Speedfarming Builds Tier List': 'Tier List de Speedfarming',
  'Speedfarming Tier List': 'Tier List de Speedfarming',
  'Bossing Builds Tier List': 'Tier List de Bossing',
  'Barb': 'Bárbaro',
  'Sorc': 'Hechicero',
  'Necro': 'Nigromante',
  'Pala': 'Paladín',
  'Starter': 'Inicial',
  'Midgame': 'Juego medio',
  'Endgame': 'Endgame',
  'Ancestral': 'Ancestral',
  'Speedfarming': 'Speedfarming',
  'Bossing': 'Bossing',
  'Keywords': 'Palabras clave',
  'Equipment': 'Equipamiento',
  'Gear': 'Equipo',
};

/**
 * Single-word curated terms that should ONLY translate when standalone (tags, elements,
 * variant pills, bullet keywords), NOT be masked inside free-flowing English sentences
 * where Google Translate conjugates/agrees gender & word order better.
 */
const STANDALONE_ONLY_SINGLE_WORDS = new Set([
  'physical', 'fire', 'cold', 'shadow', 'lightning', 'poison', 'holy',
  'slow', 'stun', 'freeze', 'chill', 'immobilize', 'daze', 'taunt', 'fear',
  'weaken', 'bleed', 'burn', 'barrier', 'starter', 'midgame', 'endgame',
  'ancestral', 'mythics', 'keywords', 'torment', 'speedfarming', 'bossing',
  'equipment', 'gear',
]);
const AMBIGUOUS_SINGLE_WORDS = new Set([
  'the', 'this', 'that', 'with', 'from', 'when', 'where', 'what', 'which', 'while',
  'your', 'you', 'they', 'their', 'them', 'there', 'here', 'have', 'has', 'had',
  'will', 'would', 'should', 'could', 'can', 'may', 'might', 'must', 'make', 'made',
  'use', 'using', 'used', 'get', 'gets', 'gain', 'gains', 'give', 'gives', 'take',
  'more', 'most', 'some', 'many', 'much', 'very', 'also', 'only', 'just', 'even',
  'each', 'every', 'both', 'all', 'any', 'other', 'new', 'old', 'good', 'best',
  'high', 'low', 'max', 'min', 'one', 'two', 'three', 'four', 'five', 'first',
  'second', 'next', 'last', 'after', 'before', 'during', 'until', 'into', 'onto',
  'over', 'under', 'through', 'around', 'between', 'against', 'about', 'above',
  'gear', 'build', 'builds', 'guide', 'guides', 'skill', 'skills', 'item', 'items',
  'note', 'notes', 'tip', 'tips', 'faq', 'faqs', 'season', 'patch', 'update',
  'damage', 'health', 'life', 'mana', 'fury', 'energy', 'faith', 'armor', 'weapon',
  'ring', 'helm', 'chest', 'gloves', 'pants', 'boots', 'amulet', 'shield', 'sword',
  'staff', 'wand', 'focus', 'axe', 'mace', 'bow', 'dagger', 'flail', 'polearm',
  'hit', 'hits', 'block', 'blocking', 'cast', 'casting', 'attack', 'attacks',
  'enemy', 'enemies', 'boss', 'bosses', 'target', 'targets', 'effect', 'effects',
  'bonus', 'stack', 'stacks', 'rank', 'ranks', 'level', 'levels', 'power', 'time',
  'duration', 'chance', 'speed', 'range', 'radius', 'area', 'size', 'value',
  'play', 'player', 'players', 'run', 'runs', 'push', 'farm', 'farming', 'clear',
  'start', 'starter', 'end', 'endgame', 'main', 'core', 'basic', 'ultimate',
  'charge', 'guard', 'dash', 'leap', 'smash', 'strike', 'slash', 'bash', 'slam',
  'fury', 'wrath', 'might', 'iron', 'steel', 'blood', 'bone', 'stone', 'storm',
  'wind', 'earth', 'light', 'dark', 'holy', 'sacred', 'void', 'chaos', 'death',
  'doom', 'rage', 'pain', 'fear', 'hate', 'hope', 'soul', 'mind', 'body', 'hand',
  'heart', 'eye', 'eyes', 'fang', 'claw', 'wing', 'wings', 'crown', 'star', 'sun',
  'moon', 'nova', 'wave', 'bolt', 'beam', 'orb', 'trap', 'mark', 'seal', 'oath',
  'aura', 'ward', 'veil', 'mist', 'ash', 'ember', 'spark', 'frost', 'chill',
  'burn', 'shock', 'bleed', 'rot', 'plague', 'curse', 'hex', 'bane', 'boon',
  'fury', 'zeal', 'valor', 'glory', 'honor', 'grace', 'mercy', 'justice', 'truth',
  'order', 'peace', 'war', 'strife', 'greed', 'sloth', 'pride', 'envy', 'lust',
  'wrath', 'spirit', 'revenge', 'exploit', 'sentinel', 'outmatch', 'dominate',
  'amplify', 'imbiber', 'territorial', 'turf', 'control', 'destruction', 'flamefeeder',
  'protector', 'guardian', 'marshal', 'challenger', 'brawler', 'crusher', 'executioner',
  'undying', 'unstoppable', 'vulnerable', 'fortify', 'barrier', 'thorns', 'resolve',
]);

function escapeRegex(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function hashText(text: string): string {
  return crypto.createHash('sha256').update(text).digest('hex').slice(0, 20);
}

interface CompiledGlossary {
  exactMap: Map<string, string>; // lowercase EN -> ES (all official terms)
  multiWordRegex: RegExp | null;
  multiWordMap: Map<string, string>; // lowercase multi-word EN -> ES
  singleWordCapRegex: RegExp | null;
  singleWordCapMap: Map<string, string>; // exact TitleCase single-word EN -> ES
}

interface BingSession {
  ig: string;
  iid: string;
  key: string;
  token: string;
  cookies: string;
  expiresAt: number;
  reqSeq: number;
}

export class D4Translator {
  private cache: DiskCache;
  private memCache = new Map<string, string>();
  private cacheLoaded = false;
  private cacheDirty = false;
  private glossary: CompiledGlossary = {
    exactMap: new Map(),
    multiWordRegex: null,
    multiWordMap: new Map(),
    singleWordCapRegex: null,
    singleWordCapMap: new Map(),
  };
  private glossaryVersion = '';
  private bingSession: BingSession | null = null;
  private bingSessionPromise: Promise<BingSession> | null = null;
  private bingCooldownUntil = 0;
  private googleCooldownUntil = 0;
  private myMemoryCooldownUntil = 0;
  public lastBatchHadFailures = false;

  constructor(cache: DiskCache) {
    this.cache = cache;
    this.setGlossary({});
  }

  private ensureMemCacheLoaded(): void {
    if (this.cacheLoaded) return;
    this.cacheLoaded = true;
    const saved = this.cache.readJson<Record<string, string>>('translations', 'en_to_es_v1');
    if (saved && typeof saved === 'object') {
      for (const [k, v] of Object.entries(saved)) {
        if (typeof v === 'string') this.memCache.set(k, v);
      }
    }
  }

  private flushMemCache(): void {
    if (!this.cacheDirty) return;
    this.cacheDirty = false;
    // Cap stored cache to 6000 entries and write asynchronously so main thread never blocks on slow disks
    const entries = [...this.memCache.entries()].slice(-6000);
    void this.cache.writeJsonAsync('translations', 'en_to_es_v1', Object.fromEntries(entries));
  }

  /**
   * Build the compiled EN -> ES glossary by merging dynamic Blizzard official game terms
   * (skills, aspects, uniques, glyphs, sets, skillTags) with curated Diablo IV ES / DiabloNext terms.
   */
  setGlossary(dynamicTerms: Record<string, string>, versionKey = 'default'): void {
    if (versionKey === this.glossaryVersion && this.glossary.exactMap.size > 0) {
      return;
    }
    this.glossaryVersion = versionKey;

    const exactMap = new Map<string, string>();
    const multiWordMap = new Map<string, string>();
    const singleWordCapMap = new Map<string, string>();

    const register = (enRaw: string, esRaw: string, isCurated: boolean) => {
      const en = enRaw.trim();
      const es = esRaw.trim();
      if (!en || !es || en.length < 3) return;
      const lower = en.toLowerCase();

      // Curated entries take precedence; otherwise keep first valid mapping
      if (isCurated || !exactMap.has(lower)) {
        exactMap.set(lower, es);
      }

      const words = en.split(/\s+/);
      if (words.length >= 2) {
        if (isCurated || !multiWordMap.has(lower)) {
          multiWordMap.set(lower, es);
        }
      } else {
        // Single-word term: protect in prose only if proper TitleCase and not ambiguous/adjective-only
        const isProperCap = /^[A-Z][a-zA-Z'-]{3,}$/.test(en);
        if (
          isProperCap &&
          !STANDALONE_ONLY_SINGLE_WORDS.has(lower) &&
          (isCurated || !AMBIGUOUS_SINGLE_WORDS.has(lower))
        ) {
          if (isCurated || !singleWordCapMap.has(en)) {
            singleWordCapMap.set(en, es);
          }
        }
      }
    };

    // 1. Dynamic official Blizzard D4 terms first
    for (const [en, es] of Object.entries(dynamicTerms)) {
      register(en, es, false);
    }

    // 2. Curated official ES / DiabloNext terms override on top
    for (const [en, es] of Object.entries(CURATED_D4_GLOSSARY_EN_ES)) {
      register(en, es, true);
    }

    // Compile regexes sorted by descending length so longer phrases match before substrings
    const multiKeys = [...multiWordMap.keys()].sort((a, b) => b.length - a.length);
    const singleKeys = [...singleWordCapMap.keys()].sort((a, b) => b.length - a.length);

    this.glossary = {
      exactMap,
      multiWordMap,
      multiWordRegex:
        multiKeys.length > 0
          ? new RegExp(`(?<![A-Za-z0-9'])(?:${multiKeys.map(escapeRegex).join('|')})(?![A-Za-z0-9'])`, 'gi')
          : null,
      singleWordCapMap,
      singleWordCapRegex:
        singleKeys.length > 0
          ? new RegExp(`(?<![A-Za-z0-9'])(?:${singleKeys.map(escapeRegex).join('|')})(?![A-Za-z0-9'])`, 'g')
          : null,
    };
  }

  /**
   * Direct glossary lookup for short standalone terms (boss names, variant pills, glyphs, keywords).
   */
  translateTermExact(raw: string): string | null {
    const clean = raw.trim();
    if (!clean) return null;

    // Direct exact match
    const direct = this.glossary.exactMap.get(clean.toLowerCase());
    if (direct) return direct;

    // Handle "New Season NN Uniques" dynamically
    const newSeasonM = clean.match(/^New\s+Season\s+(\d+)\s+Uniques$/i);
    if (newSeasonM) return `Nuevos Únicos de Temporada ${newSeasonM[1]}`;

    // Handle element combinations like "Shadow / Physical"
    if (/^[A-Za-z]+(?:\s*\/\s*[A-Za-z]+)+$/.test(clean)) {
      const parts = clean.split('/').map((p) => p.trim());
      const translated = parts.map((p) => this.glossary.exactMap.get(p.toLowerCase()) || p);
      if (translated.some((t, i) => t !== parts[i])) {
        return translated.join(' / ');
      }
    }

    // Handle "<Skill Name> <Class>" build titles (e.g. "Shield Charge Paladin" -> "Paladín · Carga con escudo")
    return null;
  }

  /**
   * Translate a Build name or Guide title preserving official D4 skill + class names.
   * Example: "Shield Charge Paladin Endgame Build Guide" -> "Guía Endgame: Paladín Carga con escudo"
   * Example: "Shield Charge Paladin" -> "Carga con escudo (Paladín)" or "Paladín Carga con escudo"
   */
  translateBuildName(raw: string): string {
    const clean = raw.trim();
    if (!clean) return clean;
    const exact = this.translateTermExact(clean);
    if (exact) return exact;

    let text = clean;
    // Strip trailing guide suffixes and re-format naturally in Spanish
    let prefix = '';
    if (/\s+Endgame\s+Build\s+Guide$/i.test(text)) {
      text = text.replace(/\s+Endgame\s+Build\s+Guide$/i, '').trim();
      prefix = 'Guía Endgame · ';
    } else if (/\s+Leveling\s+Build\s+Guide$/i.test(text)) {
      text = text.replace(/\s+Leveling\s+Build\s+Guide$/i, '').trim();
      prefix = 'Guía Leveling · ';
    } else if (/\s+Build\s+Guide$/i.test(text)) {
      text = text.replace(/\s+Build\s+Guide$/i, '').trim();
      prefix = 'Guía · ';
    } else if (/\s+Boss\s+Guide$/i.test(text)) {
      text = text.replace(/\s+Boss\s+Guide$/i, '').trim();
      prefix = 'Guía de Jefe · ';
    }

    // Check if it ends with a D4 Class name (or Maxroll shorthand like Barb, Sorc, Necro, Pala)
    const classMatch = text.match(
      /^(.*?)\s+(Barbarian|Barb|Druid|Necromancer|Necro|Paladin|Pala|Rogue|Sorcerer|Sorc|Spiritborn|Warlock)$/i
    );
    if (classMatch) {
      const themeRaw = classMatch[1].trim();
      const classEs = this.glossary.exactMap.get(classMatch[2].toLowerCase()) || classMatch[2];
      const themeExact = this.glossary.exactMap.get(themeRaw.toLowerCase());
      if (themeExact) {
        return `${prefix}${themeExact} (${classEs})`;
      }
      // Replace any known official multi-word or single-word D4 terms inside theme
      const replaced = this.applyGlossaryDirect(themeRaw);
      return `${prefix}${replaced} (${classEs})`;
    }

    return `${prefix}${this.applyGlossaryDirect(text)}`;
  }

  private applyGlossaryDirect(text: string): string {
    let out = text;
    if (this.glossary.multiWordRegex) {
      out = out.replace(this.glossary.multiWordRegex, (m) => {
        return this.glossary.multiWordMap.get(m.toLowerCase()) || m;
      });
    }
    if (this.glossary.singleWordCapRegex) {
      out = out.replace(this.glossary.singleWordCapRegex, (m) => {
        return this.glossary.singleWordCapMap.get(m) || m;
      });
    }
    return out;
  }

  /**
   * Protect official D4 terms inside prose with immutable placeholders [[D4_0]], [[D4_1]]...
   * so Google Translate keeps official Blizzard/DiabloNext Spanish names verbatim.
   */
  private protectTerms(text: string): { masked: string; tokens: string[] } {
    const tokens: string[] = [];
    const addToken = (esTerm: string): string => {
      const idx = tokens.length;
      tokens.push(esTerm);
      return `[[D4_${idx}]]`;
    };

    let masked = text;

    // 1. Protect standalone bullet items that are exact D4 terms (e.g. "• Spirit", "• Exploit", "• Resolve")
    masked = masked.replace(/^([•\-*]\s*(?:[•\-*]\s*)?)([A-Z][A-Za-z0-9'\- ]{1,42})$/gm, (full, bullet, term) => {
      const trimmed = term.trim();
      const exact = this.glossary.exactMap.get(trimmed.toLowerCase());
      if (exact) {
        return `${bullet}${addToken(exact)}`;
      }
      // Handle "Aegis: Unstoppable" or "Shield Charge - Resolve"
      const splitM = trimmed.match(/^([^:\-–]+?)(\s*[:\-–]\s*)(.+)$/);
      if (splitM) {
        const left = this.glossary.exactMap.get(splitM[1].trim().toLowerCase());
        const right = this.glossary.exactMap.get(splitM[3].trim().toLowerCase());
        if (left && right) {
          return `${bullet}${addToken(left)}${splitM[2]}${addToken(right)}`;
        }
      }
      return full;
    });

    // 2. Protect multi-word official terms (longest first)
    if (this.glossary.multiWordRegex) {
      masked = masked.replace(this.glossary.multiWordRegex, (match) => {
        const es = this.glossary.multiWordMap.get(match.toLowerCase());
        return es ? addToken(es) : match;
      });
    }

    // 3. Protect unambiguous Title-Case single-word official terms
    if (this.glossary.singleWordCapRegex) {
      masked = masked.replace(this.glossary.singleWordCapRegex, (match) => {
        const es = this.glossary.singleWordCapMap.get(match);
        return es ? addToken(es) : match;
      });
    }

    return { masked, tokens };
  }

  private restoreTerms(translated: string, tokens: string[]): string {
    return translated.replace(/\[\[\s*D4[_\s-]*(\d+)\s*\]\]/gi, (_m, idxStr) => {
      const idx = parseInt(idxStr, 10);
      return tokens[idx] !== undefined ? tokens[idx] : _m;
    });
  }

  private async ensureBingSession(forceRefresh = false): Promise<BingSession> {
    if (Date.now() < this.bingCooldownUntil) {
      throw new Error('Bing Translator en pausa temporal');
    }
    if (!forceRefresh && this.bingSession && Date.now() < this.bingSession.expiresAt) {
      return this.bingSession;
    }
    if (this.bingSessionPromise && !forceRefresh) {
      return this.bingSessionPromise;
    }

    this.bingSessionPromise = (async () => {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 10_000);
      try {
        const res = await fetch('https://www.bing.com/translator', {
          headers: { 'User-Agent': USER_AGENT },
          signal: controller.signal,
        });
        if (!res.ok) throw new Error(`Bing page HTTP ${res.status}`);
        const anyHeaders = res.headers as any;
        const setCookies: string[] = typeof anyHeaders.getSetCookie === 'function' ? anyHeaders.getSetCookie() : [];
        const cookies = setCookies.map((c) => c.split(';')[0]).join('; ');
        const html = await res.text();
        const ig = html.match(/IG:"([^"]+)"/)?.[1];
        const iid = html.match(/data-iid="([^"]+)"/)?.[1] || 'translator.5028';
        const paramsM = html.match(/params_AbusePreventionHelper\s*=\s*\[(\d+),"([^"]+)",(\d+)\]/);
        if (!ig || !paramsM) {
          throw new Error('No se encontraron tokens de sesión de Bing Translator');
        }
        const [, key, token, ttlStr] = paramsM;
        const ttlMs = Math.max(5 * 60 * 1000, Math.min(45 * 60 * 1000, parseInt(ttlStr, 10) - 60_000));
        const session: BingSession = {
          ig,
          iid,
          key,
          token,
          cookies,
          expiresAt: Date.now() + ttlMs,
          reqSeq: 0,
        };
        this.bingSession = session;
        return session;
      } finally {
        clearTimeout(timer);
      }
    })();

    try {
      return await this.bingSessionPromise;
    } finally {
      this.bingSessionPromise = null;
    }
  }

  private async fetchBingTranslateEs(text: string, retried = false): Promise<string> {
    if (Date.now() < this.bingCooldownUntil) {
      throw new Error('Bing Translator en pausa temporal');
    }
    const sess = await this.ensureBingSession(retried);
    sess.reqSeq += 1;
    const url = `https://www.bing.com/ttranslatev3?isVertical=1&&IG=${encodeURIComponent(sess.ig)}&IID=${encodeURIComponent(sess.iid)}.${sess.reqSeq}`;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 10_000);
    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: {
          'User-Agent': USER_AGENT,
          'Content-Type': 'application/x-www-form-urlencoded',
          Cookie: sess.cookies,
          Origin: 'https://www.bing.com',
          Referer: 'https://www.bing.com/translator',
        },
        body: `&fromLang=en&text=${encodeURIComponent(text)}&to=es&token=${encodeURIComponent(sess.token)}&key=${encodeURIComponent(sess.key)}&tryFetchingGenderDebiasedTranslations=false`,
        signal: controller.signal,
      });
      if (res.status === 429) {
        this.bingCooldownUntil = Date.now() + 3 * 60 * 1000;
        throw new Error('Bing Translator HTTP 429');
      }
      if (!res.ok) {
        throw new Error(`Bing Translator HTTP ${res.status}`);
      }
      const json = (await res.json()) as any;
      // Bing returns { statusCode: 205 } when session token expired -> refresh once
      if (json && typeof json === 'object' && !Array.isArray(json) && json.statusCode) {
        if (!retried) {
          this.bingSession = null;
          return this.fetchBingTranslateEs(text, true);
        }
        this.bingCooldownUntil = Date.now() + 2 * 60 * 1000;
        throw new Error(`Bing Translator statusCode ${json.statusCode}`);
      }
      const out = json?.[0]?.translations?.[0]?.text;
      if (typeof out !== 'string' || !out.trim()) {
        throw new Error('Respuesta vacía de Bing Translator');
      }
      return out;
    } finally {
      clearTimeout(timer);
    }
  }

  private async translateViaBing(masked: string): Promise<string> {
    // Bing ttranslatev3 allows 1000 chars per request; translate split parts in parallel (groups of 4)
    const parts = this.splitForMaxLen(masked, 900);
    const out: string[] = new Array(parts.length);
    const PART_CONCURRENCY = 4;

    for (let i = 0; i < parts.length; i += PART_CONCURRENCY) {
      await Promise.all(
        parts.slice(i, i + PART_CONCURRENCY).map(async (part, offset) => {
          const idx = i + offset;
          if (!part.trim() || !/[A-Za-z]{2,}/.test(part.replace(/\[\[D4_\d+\]\]/g, ''))) {
            out[idx] = part;
            return;
          }
          out[idx] = await this.fetchBingTranslateEs(part);
        })
      );
    }
    return out.join('\n');
  }

  private async fetchGoogleTranslateEs(text: string): Promise<string> {
    if (Date.now() < this.googleCooldownUntil) {
      throw new Error('Google Translate en pausa por límite 429');
    }
    const url = `${TRANSLATE_ENDPOINT}?client=gtx&sl=en&tl=es&dt=t`;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);
    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: {
          'User-Agent': USER_AGENT,
          'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8',
        },
        body: `q=${encodeURIComponent(text)}`,
        signal: controller.signal,
      });
      if (res.status === 429 || res.status === 403) {
        this.googleCooldownUntil = Date.now() + 3 * 60 * 1000;
        throw new Error(`Google Translate HTTP ${res.status}`);
      }
      if (!res.ok) {
        throw new Error(`Google Translate HTTP ${res.status}`);
      }
      const json = (await res.json()) as any;
      if (!Array.isArray(json) || !Array.isArray(json[0])) {
        throw new Error('Respuesta inválida de Google Translate');
      }
      return json[0].map((seg: any) => (Array.isArray(seg) && typeof seg[0] === 'string' ? seg[0] : '')).join('');
    } finally {
      clearTimeout(timer);
    }
  }

  private async fetchMyMemorySingle(segment: string): Promise<string> {
    if (Date.now() < this.myMemoryCooldownUntil) {
      throw new Error('MyMemory en pausa por cuota');
    }
    const url = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(segment)}&langpair=en|es`;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 10000);
    try {
      const res = await fetch(url, {
        headers: { 'User-Agent': USER_AGENT },
        signal: controller.signal,
      });
      if (res.status === 429) {
        this.myMemoryCooldownUntil = Date.now() + 5 * 60 * 1000;
        throw new Error('MyMemory HTTP 429');
      }
      if (!res.ok) throw new Error(`MyMemory HTTP ${res.status}`);
      const json = (await res.json()) as any;
      const out = json?.responseData?.translatedText;
      if (typeof out !== 'string' || !out.trim() || /MYMEMORY WARNING/i.test(out)) {
        if (/MYMEMORY WARNING/i.test(String(out))) {
          this.myMemoryCooldownUntil = Date.now() + 5 * 60 * 1000;
        }
        throw new Error('Respuesta inválida de MyMemory');
      }
      return out;
    } finally {
      clearTimeout(timer);
    }
  }

  private splitForMaxLen(text: string, maxLen: number): string[] {
    if (text.length <= maxLen) return [text];
    const lines = text.split('\n');
    const chunks: string[] = [];
    let buf = '';

    const pushSentenceParts = (line: string) => {
      const sentences = line.match(/[^.!?]+[.!?]*\s*/g) || [line];
      let sBuf = '';
      for (const s of sentences) {
        if (sBuf.length + s.length > maxLen && sBuf) {
          chunks.push(sBuf.trim());
          sBuf = '';
        }
        if (s.length > maxLen) {
          for (let i = 0; i < s.length; i += maxLen) {
            chunks.push(s.slice(i, i + maxLen));
          }
        } else {
          sBuf += s;
        }
      }
      if (sBuf.trim()) chunks.push(sBuf.trim());
    };

    for (const line of lines) {
      if (line.length > maxLen) {
        if (buf) {
          chunks.push(buf);
          buf = '';
        }
        pushSentenceParts(line);
        continue;
      }
      if (buf.length + line.length + 1 > maxLen && buf) {
        chunks.push(buf);
        buf = '';
      }
      buf = buf ? `${buf}\n${line}` : line;
    }
    if (buf) chunks.push(buf);
    return chunks;
  }

  private async translateViaMyMemory(masked: string): Promise<string> {
    const parts = this.splitForMaxLen(masked, 440);
    const out: string[] = [];
    for (const part of parts) {
      if (!part.trim() || !/[A-Za-z]{2,}/.test(part.replace(/\[\[D4_\d+\]\]/g, ''))) {
        out.push(part);
        continue;
      }
      out.push(await this.fetchMyMemorySingle(part));
    }
    return out.join('\n');
  }

  /**
   * Translate a single masked string with automatic 3-tier provider failover:
   * 1. Microsoft Bing Neural Translator (free, high-quota, 1h cached token)
   * 2. Google Translate gtx (fast multi-paragraph POST when not rate-limited)
   * 3. MyMemory API (final fallback)
   */
  private async translateMaskedWithFailover(masked: string): Promise<string> {
    if (Date.now() >= this.bingCooldownUntil) {
      try {
        return await this.translateViaBing(masked);
      } catch {
        // Fall through to Google
      }
    }
    if (Date.now() >= this.googleCooldownUntil) {
      try {
        return await this.translateLongGoogle(masked);
      } catch {
        // Fall through to MyMemory
      }
    }
    return await this.translateViaMyMemory(masked);
  }

  /**
   * Translate a single English string to natural Spanish using D4 official glossary protection.
   * Uses disk cache so each string is translated once.
   */
  async translateText(raw: string): Promise<string> {
    const res = await this.translateBatch([raw]);
    return res[0] ?? raw;
  }

  /**
   * Check quickly (0 network) whether any string in `inputs` still requires remote translation.
   */
  hasPendingUncached(inputs: string[]): boolean {
    this.ensureMemCacheLoaded();
    for (const raw of inputs) {
      if (!raw || !raw.trim() || !/[A-Za-z]{2,}/.test(raw)) continue;
      if (this.translateTermExact(raw)) continue;
      const key = hashText(`${this.glossaryVersion}:${raw}`);
      if (this.memCache.has(key)) continue;
      const { masked } = this.protectTerms(raw);
      if (/[A-Za-z]{2,}/.test(masked.replace(/\[\[D4_\d+\]\]/g, ''))) {
        return true;
      }
    }
    return false;
  }

  /**
   * Translate an array of English strings using gentle batching + automatic provider failover
   * (Google Translate -> MyMemory) and persistent disk caching.
   */
  async translateBatch(inputs: string[]): Promise<string[]> {
    this.ensureMemCacheLoaded();
    this.lastBatchHadFailures = false;
    const results: string[] = new Array(inputs.length);
    const pendingByKey = new Map<
      string,
      { indices: number[]; raw: string; key: string; masked: string; tokens: string[] }
    >();

    for (let i = 0; i < inputs.length; i++) {
      const raw = inputs[i];
      if (!raw || !raw.trim() || !/[A-Za-z]{2,}/.test(raw)) {
        results[i] = raw || '';
        continue;
      }

      const exact = this.translateTermExact(raw);
      if (exact) {
        results[i] = exact;
        continue;
      }

      const key = hashText(`${this.glossaryVersion}:${raw}`);
      const cached = this.memCache.get(key);
      if (cached !== undefined) {
        results[i] = cached;
        continue;
      }

      const dup = pendingByKey.get(key);
      if (dup) {
        dup.indices.push(i);
        continue;
      }

      const { masked, tokens } = this.protectTerms(raw);

      const unmaskedText = masked.replace(/\[\[D4_\d+\]\]/g, '');
      if (!/[A-Za-z]{2,}/.test(unmaskedText)) {
        const direct = this.restoreTerms(masked, tokens);
        results[i] = direct;
        this.memCache.set(key, direct);
        this.cacheDirty = true;
        continue;
      }

      pendingByKey.set(key, { indices: [i], raw, key, masked, tokens });
    }

    const pending = [...pendingByKey.values()];
    if (pending.length === 0) {
      this.flushMemCache();
      return results;
    }

    const assign = (item: (typeof pending)[number], value: string, saveCache: boolean) => {
      for (const idx of item.indices) results[idx] = value;
      if (saveCache) {
        this.memCache.set(item.key, value);
        this.cacheDirty = true;
      } else {
        this.lastBatchHadFailures = true;
      }
    };

    // Pack short strings into <= 860-char chunks so Bing Neural (1000-char limit) and Google both handle them in 1 request
    const MAX_CHUNK_CHARS = 860;
    const chunks: typeof pending[] = [];
    let currentChunk: typeof pending = [];
    let currentLen = 0;

    for (const item of pending) {
      if (item.masked.length > MAX_CHUNK_CHARS) {
        if (currentChunk.length > 0) {
          chunks.push(currentChunk);
          currentChunk = [];
          currentLen = 0;
        }
        chunks.push([item]);
        continue;
      }
      if (currentLen + item.masked.length + 20 > MAX_CHUNK_CHARS && currentChunk.length > 0) {
        chunks.push(currentChunk);
        currentChunk = [];
        currentLen = 0;
      }
      currentChunk.push(item);
      currentLen += item.masked.length + 20;
    }
    if (currentChunk.length > 0) chunks.push(currentChunk);

    const tryJoinedBatch = async (
      chunk: typeof pending,
      providerFn: (joinedText: string) => Promise<string>
    ): Promise<boolean> => {
      const sepToken = (n: number) => `[[S_${n}]]`;
      const joined = chunk.map((it, idx) => `${sepToken(idx)}\n${it.masked}`).join('\n');
      try {
        const translatedJoined = await providerFn(joined);
        const parts = new Map<number, string>();
        const markerRe = /\[\[\s*S[_\s-]*(\d+)\s*\]\]/gi;
        const matches = [...translatedJoined.matchAll(markerRe)];

        if (matches.length === chunk.length) {
          for (let mIdx = 0; mIdx < matches.length; mIdx++) {
            const m = matches[mIdx];
            const segNum = parseInt(m[1], 10);
            const start = (m.index ?? 0) + m[0].length;
            const end =
              mIdx + 1 < matches.length
                ? (matches[mIdx + 1].index ?? translatedJoined.length)
                : translatedJoined.length;
            parts.set(segNum, translatedJoined.slice(start, end).trim());
          }
        }

        if (parts.size === chunk.length) {
          for (let idx = 0; idx < chunk.length; idx++) {
            const item = chunk[idx];
            const rawPart = parts.get(idx) || item.masked;
            assign(item, this.restoreTerms(rawPart, item.tokens), true);
          }
          return true;
        }
      } catch {
        // Provider failed, caller tries next provider or per-item failover
      }
      return false;
    };

    const runChunk = async (chunk: typeof pending) => {
      if (chunk.length > 1) {
        if (Date.now() >= this.bingCooldownUntil) {
          const okBing = await tryJoinedBatch(chunk, (j) => this.fetchBingTranslateEs(j));
          if (okBing) return;
        }
        if (Date.now() >= this.googleCooldownUntil) {
          const okGoogle = await tryJoinedBatch(chunk, (j) => this.fetchGoogleTranslateEs(j));
          if (okGoogle) return;
        }
      }

      // Per-item translation with automatic 3-tier failover (Bing -> Google -> MyMemory)
      const ITEM_CONCURRENCY = 4;
      for (let i = 0; i < chunk.length; i += ITEM_CONCURRENCY) {
        await Promise.all(
          chunk.slice(i, i + ITEM_CONCURRENCY).map(async (item) => {
            try {
              const translatedMasked = await this.translateMaskedWithFailover(item.masked);
              assign(item, this.restoreTerms(translatedMasked, item.tokens), true);
            } catch {
              assign(item, this.restoreTerms(item.masked, item.tokens), false);
            }
          })
        );
      }
    };

    const CHUNK_CONCURRENCY = 4;
    for (let i = 0; i < chunks.length; i += CHUNK_CONCURRENCY) {
      await Promise.all(chunks.slice(i, i + CHUNK_CONCURRENCY).map(runChunk));
    }

    this.flushMemCache();
    return results;
  }

  private async translateLongGoogle(masked: string): Promise<string> {
    if (masked.length <= 2200) {
      return this.fetchGoogleTranslateEs(masked);
    }
    const paragraphs = masked.split(/\n{2,}/);
    const batches: string[] = [];
    let buf = '';

    for (const p of paragraphs) {
      if (buf.length + p.length + 2 > 2000 && buf.length > 0) {
        batches.push(buf);
        buf = '';
      }
      buf = buf ? `${buf}\n\n${p}` : p;
    }
    if (buf) batches.push(buf);

    const out: string[] = [];
    for (const b of batches) {
      out.push(await this.fetchGoogleTranslateEs(b));
    }
    return out.join('\n\n');
  }
}
