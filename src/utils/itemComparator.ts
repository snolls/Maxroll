import {
  BuildDetailData,
  BuildVariantData,
  GameLanguage,
  ResolvedAffix,
  ResolvedGearItem,
  ResolvedSocketItem,
} from '../types/maxroll';

export interface ParsedRollInfo {
  value: number;
  min: number;
  max: number;
  scaledMin: number;
  scaledMax: number;
  pct: number; // 0..100 (adjusted for Quality / Masterworking)
  adjustedForQuality: boolean;
  isMasterworkCrit?: boolean;
  isGreaterAffix?: boolean;
}

export interface ParsedScannedAffixLine {
  text: string;
  isTempered: boolean;
  isHoradric?: boolean;
  isGreaterHint: boolean;
  roll?: ParsedRollInfo;
}

export interface ParsedScannedItem {
  name: string;
  rarity: 'mythic' | 'unique' | 'set' | 'legendary' | 'rare' | 'unknown';
  isAncestral: boolean;
  isHoradric: boolean;
  isEquipped: boolean;
  itemPower: number | null;
  quality: number | null; // e.g. 25 from "Calidad 25 (+25)"
  masterworkRank: number | null; // e.g. 8 from "Maximización 8/12"
  baseStatLine: string | null; // e.g. "1.594 de armadura" / "2.410 Damage Per Second"
  temperCharges: string | null; // e.g. "5/5"
  emptySockets: number;
  greaterAffixCount: number;
  isTruncatedByGameScroll?: boolean;
  detectedSlotHint: string | null;
  affixLines: ParsedScannedAffixLine[];
  aspectBlock: string;
  rawLines: string[];
}

export interface AnalyzedScannedAffix {
  rawText: string;
  cleanText: string;
  isTempered: boolean;
  isHoradric?: boolean;
  isGreaterHint: boolean;
  roll?: ParsedRollInfo;
  matchKind: 'masterwork' | 'bis' | 'backup' | 'tempered' | 'horadric' | 'extra';
  matchedBuildAffix?: ResolvedAffix;
}

export interface CraftActionStep {
  id: string;
  station: 'verdict' | 'occultist_enchant' | 'occultist_aspect' | 'blacksmith_temper' | 'blacksmith_mw' | 'jeweler' | 'farm';
  status: 'done' | 'todo' | 'warn' | 'blocked';
  title: string;
  detail: string;
  extra?: string;
  farmTarget?: string;
}

export interface VariantMatchSummary {
  variantIdx: number;
  variantName: string;
  slotId: string;
  slotName: string;
  targetItemName: string;
  targetRarity: ResolvedGearItem['rarity'];
  score: number;
  verdict: ItemComparisonReport['verdict'];
}

export interface ItemComparisonReport {
  parsed: ParsedScannedItem;
  targetItem: ResolvedGearItem | null;
  slotId: string | null;
  score: number;
  avgRollPct: number | null;
  verdict: 'bis' | 'great' | 'reroll' | 'weak' | 'mismatch';
  matchedCoreCount: number;
  totalCoreCount: number;
  analyzedAffixes: AnalyzedScannedAffix[];
  missingExplicits: ResolvedAffix[];
  matchedTempers: { affix: ResolvedAffix; found: boolean }[];
  masterworkTargets: ResolvedAffix[];
  recommendedSockets: ResolvedSocketItem[];
  rerollAdvice: { replaceText: string; targetAffix: ResolvedAffix } | null;
  actionSteps: CraftActionStep[];
  aspectStatus: {
    isUniqueSlot: boolean;
    uniqueMatched: boolean;
    requiredName: string;
    requiredDesc?: string;
    aspectPresent: boolean;
    farmSources?: string[];
  } | null;
  variantSummaries: VariantMatchSummary[];
}

function splitOcrGluedWords(s: string): string {
  return s
    .replace(/(\d)(de)(fuerza|vida|armadura|espinas|inteligencia|destreza|voluntad|regeneracion|ataque|movimiento|bloqueo|resolucion|suerte|reutilizacion|recurso|dano|fe|mana|furia|energia|esencia|espiritu|vigor)/gi, '$1 de $3')
    .replace(/\bde(fuerza|vida|armadura|espinas|inteligencia|destreza|voluntad|regeneracion|ataque|movimiento|bloqueo|resolucion|suerte|reutilizacion|recurso|dano)\b/gi, 'de $1');
}

export function normalizeText(raw: string): string {
  return splitOcrGluedWords(
    raw
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
  )
    .replace(/\[[^\]]*\]/g, ' ')
    .replace(/[•◆★✦⚒↑♛✓✗|·•]/g, ' ')
    .replace(/[^a-z0-9\s%+.]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function stripNumbers(norm: string): string {
  return norm
    .replace(/[+-]?\d+(?:[.,]\d+)?%?/g, ' ')
    .replace(/\bx\b/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

const STOPWORDS = new Set([
  'de', 'del', 'la', 'el', 'los', 'las', 'a', 'al', 'en', 'con', 'por', 'para', 'un', 'una', 'tu', 'tus', 'y', 'o',
  'to', 'of', 'the', 'for', 'with', 'on', 'in', 'your', 'and', 'or', 'by', 'from', 'as', 'at',
  'templado', 'tempered', 'afijo', 'affix', 'multiplicador', 'multiplier', 'dano', 'damage', 'bonus',
  'habilidad', 'habilidades', 'skill', 'skills', 'maximo', 'maxima', 'maximum', 'total',
]);

function tokenize(raw: string): string[] {
  const clean = stripNumbers(normalizeText(raw));
  return clean
    .split(' ')
    .filter((w) => w.length >= 2 && !STOPWORDS.has(w));
}

/** Parse Diablo IV numbers handling ES thousands dots (`1.526`) and decimals (`10,6` / `10.6`) */
function parseD4Number(raw: string): number | null {
  const s = raw.trim().replace(/[^\d.,]/g, '');
  if (!s) return null;
  // Pattern like 1.526 or 12.345 -> thousands separator
  if (/^\d{1,3}(?:\.\d{3})+$/.test(s)) {
    return Number(s.replace(/\./g, ''));
  }
  // Pattern like 1,526 -> EN thousands separator
  if (/^\d{1,3}(?:,\d{3})+$/.test(s)) {
    return Number(s.replace(/,/g, ''));
  }
  // Pattern like 1.234,5 -> ES thousands + decimal
  if (/^\d{1,3}(?:\.\d{3})+,\d+$/.test(s)) {
    return Number(s.replace(/\./g, '').replace(',', '.'));
  }
  // Single comma decimal (e.g. 10,6)
  const normalized = s.replace(',', '.');
  const num = Number(normalized);
  return Number.isFinite(num) ? num : null;
}

interface UpgradeScaleContext {
  quality: number | null;
  masterworkRank: number | null;
  affixesScaled?: boolean;
}

/** Fix common OCR artifacts in affix text BEFORE roll extraction and display */
function preCleanOcrAffixLine(raw: string): string {
  return splitOcrGluedWords(raw)
    // OCR reads "%" as "0/0" or "o/o" (e.g. "220/0" -> "22%") — run BEFORE stripping compare deltas!
    .replace(/(\d+(?:[.,]\d+)?)\s*[0oO°]\s*\/\s*[0oO°](?=\s|$|[\]\)\[])/g, '$1%')
    // Strip Diablo IV compare-mode trailing diff parentheses (even if closing ')' or digits were cut off by OCR):
    // e.g. "(-14)", "(-385)", "(+20%)", "(-1,2%)", "(-1,2%", "(-11 % dureza)", or stray trailing "("
    .replace(/\s*\(\s*[+-]\s*[\d.,]+(?:\s*%?(?:\s*(?:dureza|toughness|dps|armadura|armor|vida|life))?)?\s*\)?\s*$/i, '')
    .replace(/\s*\(\s*$/, '')
    // OCR reads leading bullet/temper icon (⚒, •, ◆) as stray letter/digit before number ("P 22%", "0 +1.112", "p +13,0%")
    .replace(/^[•◆★✦*⚒·\-|\/\\]+\s*/, '')
    .replace(/^[pPdDbBqQoO0®©]\s+(?=[+x×']?\d)/, '')
    // OCR reads "+" as "'" before leading digit ("'4 de regeneración" -> "+4 de regeneración")
    .replace(/^'(\d)/, '+$1')
    // OCR artifact "+ [3 - 4]" -> "[3 - 4]" and "t (83 - 99)" -> "[83 - 99]"
    .replace(/\s*\+\s*\[/g, ' [')
    .replace(/\s+t\s*\(([^)]+)\)/g, ' [$1]')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Fix Diablo IV Gothic Serif (Exocet) ALL-CAPS item title OCR artifacts (rn -> M, 1 -> I, 0 -> O) */
function cleanItemTitle(raw: string): string {
  let s = raw.replace(/\s+/g, ' ').trim();
  if (!s) return s;
  // In Diablo IV's Exocet font, 'M' is frequently read as 'rn'/'rr1' and 'I'/'O' as '1'/'0' inside uppercase words
  s = s
    .replace(/(^|\s|[A-ZÁÉÍÓÚÑ0-9])(?:rn|rr1)(?=[A-ZÁÉÍÓÚÑa-záéíóúñ0-9])/g, '$1M')
    .replace(/(?<=[A-Za-zÁÉÍÓÚÑáéíóúñ])1(?=[A-Za-zÁÉÍÓÚÑáéíóúñ])/g, 'I')
    .replace(/(?<=[A-Za-zÁÉÍÓÚÑáéíóúñ])0(?=[A-Za-zÁÉÍÓÚÑáéíóúñ])/g, 'O')
    .replace(/(?<=[A-ZÁÉÍÓÚÑ])\|(?=[A-ZÁÉÍÓÚÑ])/g, 'I');
  // Normalize item title to clean uppercase (matching in-game item titles)
  return s.toUpperCase();
}

function roundRangeDisplay(v: number, hasDecimals: boolean): number {
  return hasDecimals ? Math.round(v * 10) / 10 : Math.round(v);
}

/**
 * Extract value + [min - max] roll quality from an OCR affix line,
 * accurately scaling the base [min - max] range by Calidad (Quality 1..25) and Masterworking bonuses
 * when calibration confirms affixes are scaled!
 */
function extractRollFromLine(line: string, upgradeCtx?: UpgradeScaleContext): ParsedRollInfo | undefined {
  const cleanedLine = preCleanOcrAffixLine(line);
  // Match bracketed range like [1.016 - 1.225], [83 - 99], [3 - 4], [4,5 - 7,5]%
  // Also tolerate OCR misreading closing ']' as '1', 'l', 'I', or '|' before space / '%' / end
  const rangeMatch =
    /[\[\({]\s*([\d.,]+)\s*[-–—]\s*([\d.,]+)\s*[\]\)}]/.exec(cleanedLine) ||
    /[\[\({]\s*([\d.,]+)\s*[-–—]\s*([\d.,]+?)(?:[1lI|](?=\s|%|$))/.exec(cleanedLine) ||
    /[\[\({]\s*([\d.,]+)\s*[-–—]\s*([\d.,]+)\s*%/.exec(cleanedLine);
  if (!rangeMatch) return undefined;

  const min = parseD4Number(rangeMatch[1]);
  let max = parseD4Number(rangeMatch[2]);
  if (min === null || max === null) return undefined;

  const beforeRange = cleanedLine.slice(0, rangeMatch.index);
  const valMatches = [...beforeRange.matchAll(/[+x×']?\s*([\d.,]+)\s*%?/g)];
  if (valMatches.length === 0) return undefined;

  // If max looks corrupted by trailing OCR '1' (e.g. [83 - 991] -> 991, [7 - 101% -> 101, [12 - 201% -> 201), recover max
  const rawMaxStr = rangeMatch[2];
  if (rawMaxStr.endsWith('1') && rawMaxStr.length >= 2 && max > min * 4.5) {
    const trimmedMax = parseD4Number(rawMaxStr.slice(0, -1));
    if (trimmedMax !== null && trimmedMax >= min) {
      max = trimmedMax;
    }
  }
  if (max < min) return undefined;

  // Compute Quality / Masterworking base multiplier ONLY if affixesScaled is true
  const q = upgradeCtx?.quality ?? null;
  const mw = upgradeCtx?.masterworkRank ?? null;
  const affixesScaled = upgradeCtx?.affixesScaled ?? false;
  let baseMult = 1.0;
  if (affixesScaled) {
    if (q && q > 0) {
      baseMult = 1 + q / 100; // Calidad 25 => +25% (1.25x)
    } else if (mw && mw > 0) {
      const nonCritRanks = mw - Math.floor(mw / 4);
      baseMult = 1 + nonCritRanks * 0.05;
    }
  }

  // Max plausible upper bound (supports Calidad 25 + 50% MW Capstone or Greater Affix +50% => up to ~2.4x base max)
  const maxAllowedMult = Math.max(1.65, (q ? 1 + q / 100 : baseMult) + 1.15);

  let value: number | null = null;
  for (let i = valMatches.length - 1; i >= 0; i--) {
    const rawToken = valMatches[i][1];
    let cand = parseD4Number(rawToken);
    if (cand === null) continue;
    // Handle OCR reading "+113" as "4113" when leading '4' is misread '+'
    if (cand > max * maxAllowedMult && rawToken.startsWith('4') && rawToken.length >= 3) {
      const stripped = parseD4Number(rawToken.slice(1));
      if (stripped !== null && stripped >= min * 0.85 && stripped <= max * maxAllowedMult) {
        cand = stripped;
      }
    }
    if (cand >= min * 0.85 && cand <= max * maxAllowedMult) {
      value = cand;
      break;
    }
  }
  if (value === null) return undefined;

  const hasDecimals =
    /[.,]\d{1,2}$/.test(rangeMatch[1]) ||
    /[.,]\d{1,2}$/.test(rangeMatch[2]) ||
    !Number.isInteger(min) ||
    !Number.isInteger(max);

  let effMult = baseMult;
  let isMasterworkCrit = false;
  let isGreaterAffix = false;

  // Detect per-affix scaling (e.g. Calidad-scaled temper when base explicits weren't scaled, Capstone +50%, MW crits, or Greater Affix)
  if (value > max * baseMult * 1.03) {
    if (!affixesScaled && q && q > 0 && value <= max * (1 + q / 100) * 1.04) {
      effMult = 1 + q / 100;
    } else if (q && q >= 20) {
      const capstoneMult = (affixesScaled ? baseMult : 1 + q / 100) + 0.5; // Calidad 25 + 50% Capstone = 1.75x
      if (value >= min * capstoneMult * 0.9 && value <= max * capstoneMult * 1.04) {
        effMult = capstoneMult;
        isMasterworkCrit = true;
      } else {
        isGreaterAffix = true;
      }
    } else if (mw && mw >= 4) {
      const maxCrits = Math.min(3, Math.floor(mw / 4));
      let matchedMw = false;
      for (let c = 1; c <= maxCrits; c++) {
        const tryMult = baseMult + c * 0.25;
        if (value >= min * tryMult * 0.9 && value <= max * tryMult * 1.04) {
          effMult = tryMult;
          isMasterworkCrit = true;
          matchedMw = true;
          break;
        }
      }
      if (!matchedMw) isGreaterAffix = true;
    } else if (value >= max * 1.42) {
      isGreaterAffix = true;
    }
  }

  const scaledMin = roundRangeDisplay(min * effMult, hasDecimals);
  const scaledMax = roundRangeDisplay(max * effMult, hasDecimals);

  let pct: number;
  if (isGreaterAffix) {
    pct = 100;
  } else if (max === min) {
    pct = 100;
  } else {
    const rawScaledMin = min * effMult;
    const rawScaledMax = max * effMult;
    pct = Math.round(((value - rawScaledMin) / (rawScaledMax - rawScaledMin)) * 100);
    pct = Math.max(0, Math.min(100, pct));
  }

  return {
    value,
    min,
    max,
    scaledMin,
    scaledMax,
    pct,
    adjustedForQuality: effMult > 1.001,
    isMasterworkCrit: isMasterworkCrit || undefined,
    isGreaterAffix: isGreaterAffix || undefined,
  };
}

const STAT_CONCEPTS: { id: string; patterns: RegExp[] }[] = [
  { id: 'cooldown_reduction', patterns: [/cooldown\s*reduct/, /reduccion.*reutiliz/, /tiempo\s*de\s*reutiliz/, /reutilizacion/] },
  { id: 'max_life', patterns: [/max(?:imum)?\s*life/, /vida\s*max/, /\blife\b/, /\bvida\b/] },
  { id: 'crit_chance', patterns: [/crit(?:ical)?\s*strike\s*chance/, /probabilidad.*golpe\s*crit/, /golpe\s*crit.*prob/, /crit\s*chance/] },
  { id: 'crit_damage', patterns: [/crit(?:ical)?\s*strike\s*damage/, /dano.*golpe\s*crit/, /multiplicador.*golpe\s*crit/, /crit\s*damage/] },
  { id: 'vulnerable_damage', patterns: [/vulnerable\s*damage/, /dano.*vulnerab/, /multiplicador.*vulnerab/] },
  { id: 'overpower_damage', patterns: [/overpower/, /abrum/, /arrolla/] },
  { id: 'attack_speed', patterns: [/attack\s*speed/, /velocidad\s*de\s*ataque/, /vel.*ataque/] },
  { id: 'movement_speed', patterns: [/movement\s*speed/, /velocidad\s*de\s*mov/, /vel.*mov/] },
  { id: 'lucky_hit_chance', patterns: [/lucky\s*hit\s*chance/, /probabilidad.*golpe\s*de\s*suerte/, /golpe\s*de\s*suerte/] },
  { id: 'armor', patterns: [/\barmor\b/, /\barmadura\b/] },
  { id: 'all_resist', patterns: [/resistance\s*to\s*all/, /resistencia\s*a\s*todos/, /todas\s*las\s*resist/] },
  { id: 'all_stats', patterns: [/all\s*stats/, /todas\s*las\s*estad/, /todos\s*los\s*atrib/] },
  { id: 'strength', patterns: [/\bstrength\b/, /\bfuerza\b/] },
  { id: 'intelligence', patterns: [/\bintelligence\b/, /\binteligencia\b/] },
  { id: 'dexterity', patterns: [/\bdexterity\b/, /\bdestreza\b/] },
  { id: 'willpower', patterns: [/\bwillpower\b/, /\bvoluntad\b/] },
  { id: 'thorns', patterns: [/\bthorns\b/, /\bespinas\b/] },
  { id: 'resolve_stacks', patterns: [/resolve\s*stack/, /acumulacion.*resolucion/, /max.*resolucion/] },
  {
    id: 'resource_cost_reduction',
    patterns: [/resource\s*cost\s*reduct/, /reduccion.*coste.*recurso/, /coste\s*de\s*(?:mana|furia|fe|energia|esencia|espiritu|vigor)/],
  },
  {
    id: 'resource_regen',
    patterns: [
      /resource\s*gen/,
      /(?:mana|fury|faith|energy|essence|spirit|vigor)\s*(?:per\s*second|regen)/,
      /regeneracion\s*de\s*(?:recurso|fe|mana|furia|energia|esencia|espiritu|vigor)/,
    ],
  },
  {
    id: 'max_resource',
    patterns: [
      /max(?:imum)?\s*(?:resource|mana|fury|faith|energy|essence|spirit|vigor)/,
      /(?:recurso|mana|furia|fe|energia|esencia|espiritu|vigor)\s*max/,
    ],
  },
  { id: 'all_damage', patterns: [/all\s*damage/, /todo\s*el\s*dano/, /multiplicador\s*de\s*todo/] },
  { id: 'block_chance', patterns: [/block\s*chance/, /probabilidad\s*de\s*bloqueo/] },
  { id: 'dodge_chance', patterns: [/dodge\s*chance/, /probabilidad\s*de\s*esquivar/] },
  { id: 'barrier_gen', patterns: [/barrier\s*gen/, /generacion\s*de\s*barrera/] },
  { id: 'fortify_gen', patterns: [/fortify\s*gen/, /generacion\s*de\s*fortific/, /\bfortific/] },
  { id: 'ranks_all_skills', patterns: [/ranks?\s*to\s*all\s*skills/, /a\s*todas\s*las\s*habilidades/] },
  { id: 'ranks_core', patterns: [/ranks?\s*to\s*core/, /habilidades\s*principales/] },
  { id: 'lightning_damage', patterns: [/lightning\s*damage/, /dano\s*de\s*rayos/, /dano.*electro/] },
  { id: 'fire_damage', patterns: [/fire\s*damage/, /dano\s*de\s*fuego/] },
  { id: 'cold_damage', patterns: [/cold\s*damage/, /dano\s*de\s*frio/] },
  { id: 'poison_damage', patterns: [/poison\s*damage/, /dano\s*de\s*veneno/] },
  { id: 'shadow_damage', patterns: [/shadow\s*damage/, /dano\s*de\s*sombra/] },
  { id: 'physical_damage', patterns: [/physical\s*damage/, /dano\s*fisico/] },
  { id: 'holy_damage', patterns: [/holy\s*damage/, /dano\s*sagrado/] },
];

function detectConcepts(text: string): Set<string> {
  const norm = normalizeText(text);
  const hits = new Set<string>();
  for (const c of STAT_CONCEPTS) {
    if (c.patterns.some((re) => re.test(norm))) hits.add(c.id);
  }
  return hits;
}

function levenshteinClose(a: string, b: string): boolean {
  if (a === b) return true;
  if (Math.abs(a.length - b.length) > 2 || Math.min(a.length, b.length) < 4) return false;
  // Require same starting char so prefix-changed words like "generacion" vs "regeneracion" never false-match!
  if (a[0] !== b[0]) return false;
  let diffs = 0;
  const len = Math.min(a.length, b.length);
  for (let i = 0; i < len; i++) {
    if (a[i] !== b[i]) diffs++;
    if (diffs > 2) return false;
  }
  return diffs + Math.abs(a.length - b.length) <= 2;
}

function tokenSimilarity(a: string, b: string): number {
  const ta = tokenize(a);
  const tb = tokenize(b);
  if (ta.length === 0 || tb.length === 0) return 0;
  let matches = 0;
  for (const wa of ta) {
    if (tb.some((wb) => wb === wa || levenshteinClose(wa, wb))) matches++;
  }
  return (2 * matches) / (ta.length + tb.length);
}

function affixMatchScore(scannedLine: string, buildAffix: ResolvedAffix): number {
  const targetText = `${buildAffix.name || ''} ${buildAffix.text || ''}`;
  const cScan = detectConcepts(scannedLine);
  const cTarget = detectConcepts(targetText);

  if (cScan.size > 0 && cTarget.size > 0) {
    for (const id of cScan) {
      if (cTarget.has(id)) {
        const sim = Math.max(
          tokenSimilarity(scannedLine, buildAffix.name || ''),
          tokenSimilarity(scannedLine, buildAffix.text || '')
        );
        return Math.max(0.86, sim);
      }
    }
    // Conflicting known stat concepts (e.g. fortify_gen vs resource_regen) must NEVER fuzzy-match!
    return 0;
  }

  const simName = tokenSimilarity(scannedLine, buildAffix.name || '');
  const simText = tokenSimilarity(scannedLine, buildAffix.text || '');
  return Math.max(simName, simText);
}

const SLOT_PATTERNS: { hint: string; patterns: RegExp[] }[] = [
  { hint: 'helm', patterns: [/\byelmo\b/, /\bhelm\b/, /\bcrown\b/, /\bcorona\b/, /\bcapucha\b/, /\bcasco\b/] },
  { hint: 'chest', patterns: [/\bpecho\b/, /\bpeto\b/, /\bchest\s*armor\b/, /\bcoraza\b/, /\btunica\b/, /\bmanto\b/] },
  { hint: 'gloves', patterns: [/\bguantes\b/, /\bgloves\b/, /\bguanteletes\b/, /\bgauntlets\b/] },
  { hint: 'pants', patterns: [/\bpantalones\b/, /\bpants\b/, /\bgrebas\b/, /\bfaldares\b/, /\bleggings\b/] },
  { hint: 'boots', patterns: [/\bbotas\b/, /\bboots\b/, /\bgreaves\b/] },
  { hint: 'amulet', patterns: [/\bamuleto\b/, /\bamulet\b/] },
  { hint: 'ring', patterns: [/\banillo\b/, /\bring\b/] },
  {
    hint: 'offhand',
    patterns: [/\bfoco\b/, /\bfocus\b/, /\bescudo\b/, /\bshield\b/, /\btotem\b/, /\bmano\s*sec/, /\boffhand\b/],
  },
  {
    hint: 'weapon',
    patterns: [
      /\bespada\b/, /\bsword\b/, /\bhacha\b/, /\baxe\b/, /\bmaza\b/, /\bmace\b/, /\bbaston\b/, /\bstaff\b/,
      /\bvarita\b/, /\bwand\b/, /\barco\b/, /\bbow\b/, /\bballesta\b/, /\bcrossbow\b/, /\bdaga\b/, /\bdagger\b/,
      /\bguadana\b/, /\bscythe\b/, /\basta\b/, /\bpolearm\b/, /\bglaive\b/, /\bquarterstaff\b/, /\blanza\b/,
      /\bflail\b/, /\bmangual\b/, /\barma\b/, /\bweapon\b/,
    ],
  },
];

function slotIdToHint(slotId: string, slotName: string): string {
  const n = normalizeText(slotName);
  if (slotId === '4' || /yelmo|helm/.test(n)) return 'helm';
  if (slotId === '5' || /pecho|peto|chest/.test(n)) return 'chest';
  if (slotId === '6' || /mano sec|offhand|escudo|foco/.test(n)) return 'offhand';
  if (slotId === '10' || /guant|glov/.test(n)) return 'gloves';
  if (slotId === '11' || /pantal|pant/.test(n)) return 'pants';
  if (slotId === '12' || /bota|boot/.test(n)) return 'boots';
  if (slotId === '13' || slotId === '14' || /anillo|ring/.test(n)) return 'ring';
  if (slotId === '15' || /amulet/.test(n)) return 'amulet';
  return 'weapon';
}

/**
 * Clean Diablo IV tooltip parser:
 * - Strips UI noise before "EQUIPADO"/"EQUIPPED" and footer metadata ("Valor", "Durabilidad", "Templados: 5/5", "Requiere nivel")
 * - Extracts Item Power, Base Armor/DPS, Temper charges, Empty sockets
 * - Merges wrapped multi-line affixes (e.g. "+2 acumulaciones máximas de" + "Resolución [1 - 2]")
 * - Separates the Imprinted/Unique power block cleanly so aspect lines NEVER pollute affixes
 */
export function parseOcrTooltipText(rawText: string): ParsedScannedItem {
  const allLines = rawText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length >= 2);

  // If "EQUIPADO" / "EQUIPPED" (or truncated "EQUI") header appears near the top, discard text above it
  let startIdx = 0;
  let isEquipped = false;
  for (let i = 0; i < Math.min(6, allLines.length); i++) {
    const n = normalizeText(allLines[i]);
    if (/\bequi\s*pado\b|\bequip\s*ped\b|^equi$|^equip$/.test(n)) {
      isEquipped = true;
      startIdx = i + 1;
      break;
    }
  }
  const rawLines = allLines.slice(startIdx);
  const fullNorm = normalizeText(rawLines.join(' '));

  const headerRarityNorm = normalizeText(rawLines.slice(0, 7).join(' '));
  const fullNormNoSetCounter = fullNorm.replace(/(?:contador\s+del\s+conjunto|set\s+count(?:er)?|piezas?\s+del\s+conjunto)/g, '');

  let rarity: ParsedScannedItem['rarity'] = 'unknown';
  if (/mitic|mythic/.test(headerRarityNorm)) rarity = 'mythic';
  else if (/unic|unique/.test(headerRarityNorm)) rarity = 'unique';
  else if (/legendari|legendary/.test(headerRarityNorm)) rarity = 'legendary';
  else if (/\braro\b|\brara\b|\brare\b/.test(headerRarityNorm)) rarity = 'rare';
  else if (/conjunto|\bset\b/.test(headerRarityNorm)) rarity = 'set';
  else if (/mitic|mythic/.test(fullNormNoSetCounter)) rarity = 'mythic';
  else if (/unic|unique/.test(fullNormNoSetCounter)) rarity = 'unique';
  else if (/legendari|legendary|imprimido|imprinted|aspecto|aspect/.test(fullNormNoSetCounter)) rarity = 'legendary';
  else if (/conjunto|\bset\b/.test(fullNormNoSetCounter)) rarity = 'set';
  else if (/raro|\brare\b/.test(fullNormNoSetCounter)) rarity = 'rare';

  const isAncestral = /ancestral/.test(fullNorm);
  const isHoradric = /horadric/.test(fullNorm);

  // Extract metadata before classifying affixes
  let itemPower: number | null = null;
  let quality: number | null = null;
  let masterworkRank: number | null = null;
  let baseStatLine: string | null = null;
  let temperCharges: string | null = null;
  let emptySockets = 0;

  const isRaritySlotTypeRe =
    /^(?:(?:ancestral|horadric[oa]s?)\s+)*(?:(?:mitic[oa]s?|mythic|unic[oa]s?|unique|legendari[oa]s?|legendary|rar[oa]s?|rare)\s+)*(?:yelmo|helm|pecho|peto|chest|guantes|gloves|pantalones|pants|botas|boots|amuleto|amulet|anillo|ring|espada|sword|hacha|axe|maza|mace|baston|staff|varita|wand|arco|bow|ballesta|crossbow|daga|dagger|foco|focus|escudo|shield|totem|guadana|scythe|lanza|glaive|arma|weapon)(?:\s+(?:ancestral|horadric[oa]s?|mitic[oa]s?|mythic|unic[oa]s?|unique|legendari[oa]s?|legendary|rar[oa]s?|rare|de\s+dos\s+manos|two\s*handed|de\s+una\s+mano|one\s*handed))*$/i;

  const isItemPowerRe =
    /(?:^\d{3,4}\s*(?:de\s*)?(?:poder\s*de\s*objeto|item\s*power|\bip\b)|(?:poder\s*de\s*objeto|item\s*power)\s*[:.]?\s*\d{3,4})/i;
  const isBaseArmorOrDpsRe =
    /^\d[\d.,]*\s*(?:de\s*)?(?:armadura|armor|dano\s*por\s*segundo|damage\s*per\s*second|dps|dano\s*por\s*golpe|damage\s*per\s*hit)(?:\s+.*)?$/i;
  const isStandaloneRarityWordRe =
    /^(?:ancestral(?:es)?|horadric[oa]s?|mitic[oa]s?|mythic|unic[oa]s?|unique|legendari[oa]s?|legendary|rar[oa]s?|rare)$/i;
  const isJewelryImplicitResRe =
    /^[•◆★✦*+]?\s*\d[\d.,]*\s*%?\s*(?:de\s*)?(?:a\s+todas\s+las\s+resistencias|resistencia\s+a\s+(?:todos(?:\s+los\s+elementos)?|fuego|frio|rayos|veneno|sombra)|resistance\s+to\s+all(?:\s+elements)?|(?:fire|cold|lightning|poison|shadow)\s+resistance)(?:\s*\([^)]*\))?$/i;
  const isBootsImplicitEvadeRe =
    /(?:\bevasion\b|\bevade\b)/i;
  const isHoradricSetCounterRe =
    /(?:contador\s+del\s+conjunto|set\s+count(?:er)?|piezas?\s+del\s+conjunto)/i;
  const isFooterStartRe =
    /^(?:requiere\s*nivel|requires?\s*level|vinculado\s*a\s*la\s*cuenta|account\s*bound|valor(?:\s*de\s*venta)?|sell\s*value|durabilidad|durability|reparar|repair|templados?\s*[:.]?\s*\d|tempers?\s*[:.]?\s*\d|propiedades?\s*perdidas|properties\s*lost|propiedad|properties|desplazar\s*hacia\s*abajo|scroll\s*down|marcar\s*como\s*basura|mark\s*as\s*junk|ocultar\s*comparacion|hide\s*comparison|equipar$|equip$|enlazar|soltar|clic\s|right\s*click|comparar|compare|mantener|hold\s*shift)/i;
  const isSocketLineRe = /^(?:hueco\s*vacio|espacio\s*vacio|empty\s*socket|ranura\s*vacia)/i;
  const isAspectStartRe =
    /^(?:[il1t]?mprimid[oa]|imprinted|aspecto|aspect|efecto\s*unico|unique\s*effect|bonus\s*actual|current\s*bonus|solo\s*para|only\s*usable)/i;

  for (const line of rawLines) {
    const n = normalizeText(line);
    if (!itemPower) {
      const m =
        /(\d{3,4})\s*(?:de\s*)?(?:poder\s*de\s*objeto|item\s*power|\bip\b)/i.exec(n) ||
        /(?:poder\s*de\s*objeto|item\s*power)\s*[:.]?\s*(\d{3,4})/i.exec(n);
      if (m) itemPower = Number(m[1]);
    }
    if (quality === null) {
      const qm = /(?:calidad|quality)\s*[:.]?\s*(\d{1,2})/i.exec(n);
      if (qm) {
        const qVal = Number(qm[1]);
        if (qVal > 0 && qVal <= 30) quality = qVal;
      }
    }
    if (masterworkRank === null) {
      const mwm = /(?:maximizacion|masterwork(?:ing|ed)?)\s*[:.]?\s*(\d{1,2})\s*\/\s*12/i.exec(n);
      if (mwm) {
        const mwVal = Number(mwm[1]);
        if (mwVal > 0 && mwVal <= 12) masterworkRank = mwVal;
      }
    }
    if (!baseStatLine && isBaseArmorOrDpsRe.test(n)) {
      baseStatLine = line.replace(/\s*\([^)]*\)\s*$/, '').trim();
    }
    if (!baseStatLine && !/[\[\({]\s*[\d.,]+\s*[-–—]/.test(line) && isJewelryImplicitResRe.test(n)) {
      baseStatLine = line.replace(/\s*\([^)]*\)\s*$/, '').trim();
    }
    const tc = /(?:templados?|tempers?)\s*[:.]?\s*(\d+\s*\/\s*\d+)/i.exec(line);
    if (tc) temperCharges = tc[1].replace(/\s+/g, '');
    if (isSocketLineRe.test(n)) emptySockets += 1;
  }
  const upgradeCtx: UpgradeScaleContext = { quality, masterworkRank };

  // Detect slot hint from the first 8 lines (header + rarity type line)
  const headerArea = normalizeText(rawLines.slice(0, 8).join(' '));
  let detectedSlotHint: string | null = null;
  for (const sp of SLOT_PATTERNS) {
    if (sp.patterns.some((re) => re.test(headerArea))) {
      detectedSlotHint = sp.hint;
      break;
    }
  }
  if (!detectedSlotHint) {
    for (const sp of SLOT_PATTERNS) {
      if (sp.patterns.some((re) => re.test(fullNorm))) {
        detectedSlotHint = sp.hint;
        break;
      }
    }
  }

  // Extract clean item name anchored strictly IMMEDIATELY ABOVE the rarity/slot line (e.g. "Yelmo raro ancestral", "Botas legendarias")
  // This prevents leaked Character-panel headers ("SONAJE", "SNOLLS", "Ningún título escogido") above short tooltips from polluting the item name!
  let rarityLineIdx = -1;
  let rarityTypeLine: string | null = null;
  let headerEndIdx = 0;
  for (let i = 0; i < Math.min(12, rawLines.length); i++) {
    const line = rawLines[i];
    const n = normalizeText(line);
    if (isRaritySlotTypeRe.test(n)) {
      rarityLineIdx = i;
      rarityTypeLine = line;
      headerEndIdx = i;
      break;
    }
    if (isItemPowerRe.test(n) || isBaseArmorOrDpsRe.test(n) || /^[+x×]?\d/.test(line)) {
      headerEndIdx = i;
      break;
    }
    headerEndIdx = i + 1;
  }

  const isLeakedUiHeaderRe =
    /(?:equi\s*pado|equip\s*ped|^equi$|^equip$|calidad|quality|obtenido|maxeado|personaje|sonaje|character|estadisticas|inventario|inventory|titulo\s*escogido|ningun\s*titulo|no\s*title|transfiguracion|casilla\s*de|perfil|materiales)/i;

  const nameLines: string[] = [];
  if (rarityLineIdx > 0) {
    // Walk backwards from rarityLineIdx - 1 collecting up to 4 contiguous uppercase/title lines
    for (let i = rarityLineIdx - 1; i >= Math.max(0, rarityLineIdx - 5); i--) {
      const line = rawLines[i];
      const n = normalizeText(line);
      if (!n || n.length < 2) continue;
      if (isLeakedUiHeaderRe.test(n)) break;
      // In Diablo IV, item titles are rendered in ALL CAPS; lowercase phrases like "ingún título escogido" are background UI
      const letters = line.replace(/[^a-zA-ZÁÉÍÓÚÑáéíóúñ]/g, '');
      const upperLetters = line.replace(/[^A-ZÁÉÍÓÚÑ]/g, '');
      const upperRatio = letters.length > 0 ? upperLetters.length / letters.length : 0;
      if (letters.length >= 4 && upperRatio < 0.45 && nameLines.length > 0) break;
      if (letters.length >= 4 && upperRatio < 0.45 && /\s/.test(line)) break;
      nameLines.unshift(line);
      if (nameLines.length >= 4) break;
    }
  } else {
    for (let i = 0; i < Math.min(headerEndIdx, 6); i++) {
      const line = rawLines[i];
      const n = normalizeText(line);
      if (n.length >= 3 && !isLeakedUiHeaderRe.test(n)) {
        nameLines.push(line);
      }
    }
  }
  const rawTitle = nameLines.slice(0, 4).join(' ').trim();
  const name = rawTitle ? cleanItemTitle(rawTitle) : rarityTypeLine || '';

  // Walk body lines cleanly through phases: header -> stats -> aspect -> footer
  type Phase = 'stats' | 'aspect' | 'footer';
  let phase: Phase = 'stats';
  let inTemperedTag = false;
  let pendingHoradricTitle: string | null = null;
  const affixLines: ParsedScannedAffixLine[] = [];
  const aspectLines: string[] = [];

  for (let i = headerEndIdx; i < rawLines.length; i++) {
    const line = rawLines[i];
    const n = normalizeText(line);
    // Keep bracketed range lines like "[4,5 - 7,5]%" even though normalizeText strips [...]
    if ((!n || n.length < 2) && !/[\[\(\d]/.test(line)) continue;

    // Always skip header/metadata, standalone rarity tags ("Horádrico"), weapon base speed/damage, Jewelry/Boots/Shield implicit lines
    if (
      isRaritySlotTypeRe.test(n) ||
      isStandaloneRarityWordRe.test(n) ||
      isItemPowerRe.test(n) ||
      isBaseArmorOrDpsRe.test(n)
    ) {
      continue;
    }
    const lineHasRangeBracket = /[\[\({]\s*[\d.,]+\s*[-–—]\s*[\d.,]+/.test(line);
    const isJewelryImplicitLine =
      !lineHasRangeBracket &&
      isJewelryImplicitResRe.test(n) &&
      (affixLines.length === 0 || (detectedSlotHint === 'ring' && affixLines.length <= 1));
    const isBootsImplicitLine =
      !lineHasRangeBracket &&
      affixLines.length === 0 &&
      detectedSlotHint === 'boots' &&
      isBootsImplicitEvadeRe.test(n);
    const isShieldImplicitBase =
      /(?:dano\s*de\s*arma\s*de\s*la\s*mano|main\s*hand\s*weapon\s*damage|blocked\s*damage\s*reduct|reduccion\s*de\s*dano\s*bloqueado)/i.test(
        n
      ) ||
      /^derecha(?:\s+\d+)?%?$|^right\s*hand(?:\s+\d+)?%?$/i.test(n) ||
      (affixLines.length === 0 &&
        /(?:probabilidad\s*de\s*bloqueo|block\s*chance)/i.test(n) &&
        !lineHasRangeBracket);
    if (
      isJewelryImplicitLine ||
      isBootsImplicitLine ||
      isShieldImplicitBase ||
      /(?:ataques\s*por\s*segundo|attacks?\s*per\s*second|dano\s*por\s*golpe|damage\s*per\s*hit)/i.test(n) ||
      /^(?:(?:muy\s*)?(?:rapida|lenta|normal|very\s*fast|fast|slow)\)?|calidad\s*\d|quality\s*\d|obtenido|maxeado|\+?\s*farmeo|farmear\s*en)/i.test(
        n
      )
    ) {
      continue;
    }

    // Footer terminates both stats and aspect!
    if (isFooterStartRe.test(n) || isSocketLineRe.test(n)) {
      phase = 'footer';
      continue;
    }
    if (phase === 'footer') continue;

    // Aspect / Imprinted power block starts here
    if (isAspectStartRe.test(n)) {
      phase = 'aspect';
      aspectLines.push(line);
      continue;
    }

    if (phase === 'aspect') {
      // Bonus actual / Current bonus belongs to aspect block, not stats
      aspectLines.push(line);
      continue;
    }

    // In 'stats' phase:
    // Detect explicit "Templado:" label
    if (/^(?:templado|ternplado|tempered)\s*[:.-]/i.test(n)) {
      inTemperedTag = true;
      const cleaned = line.replace(/^(?:templado|ternplado|tempered)\s*[:.-]?\s*/i, '').trim();
      if (cleaned.length >= 3) {
        affixLines.push({
          text: cleaned,
          isTempered: true,
          isGreaterHint: /[★]/.test(line),
          roll: extractRollFromLine(cleaned, upgradeCtx),
        });
      }
      continue;
    }

    // Pure numeric / bracket range fragment (e.g. "[4,5 - 7,5]%", "15,0]% (-1,2%)", "15,0% (-1,2o/o)", "2.800]"):
    // Pre-clean deltas & "0/0" FIRST so OCR noise in compare diffs doesn't block merging!
    const preLine = preCleanOcrAffixLine(line);
    const letterCount = (preLine.match(/[a-zA-ZáéíóúñÁÉÍÓÚÑ]/g) || []).length;
    const hasLetters = letterCount > 0;
    const prevAffix = affixLines[affixLines.length - 1];
    const prevAlreadyHasRange =
      prevAffix &&
      (Boolean(prevAffix.roll) ||
        /[\[\({]\s*\d[\d.,]*\s*[-–—]\s*\d/.test(prevAffix.text) ||
        /\d\s*[-–—]\s*\d+\s*[\]\)}1lI]?$/.test(prevAffix.text));
    const prevHasUnclosedBracket = Boolean(
      prevAffix && /[\[\({][^\]\)}]*$/.test(prevAffix.text) && !prevAlreadyHasRange
    );

    const isClosingRangeContinuation = /^[\d.,]+\s*[\]\)}1lI%]?\s*%?$/.test(preLine);

    if (prevHasUnclosedBracket && isClosingRangeContinuation) {
      prevAffix.text = preCleanOcrAffixLine(`${prevAffix.text} ${preLine}`);
      prevAffix.roll = extractRollFromLine(prevAffix.text, upgradeCtx);
      continue;
    }

    if (!hasLetters) {
      if (prevAffix && !prevAlreadyHasRange && /\d/.test(preLine) && preLine.length <= 28) {
        prevAffix.text = preCleanOcrAffixLine(`${prevAffix.text} ${preLine}`);
        prevAffix.roll = extractRollFromLine(prevAffix.text, upgradeCtx);
      }
      continue;
    }

    // Reject tiny OCR icon/border noise like "2C", "1A", "850", "x3" that has fewer than 4 letters
    if (letterCount < 4) {
      continue;
    }

    // Wrapped continuation of a Horadric / Set Counter line (e.g. "+1 contador del conjunto Fuego" + "radiante celestial.")
    // Must be checked BEFORE looksLikeSentenceEnd so a trailing "." on the set name does not flip phase to 'aspect'!
    if (
      prevAffix &&
      prevAffix.isHoradric &&
      !/\d/.test(line) &&
      line.length <= 42 &&
      !isAspectStartRe.test(n) &&
      !/\b(?:obtienes|infliges|cuando|mientras|lanzar|enemigos|ejecutar|gain|deal|when\s+you|while\s+you|casting|enemies)\b/i.test(n)
    ) {
      prevAffix.text = `${prevAffix.text} ${line}`.replace(/\s+/g, ' ').trim();
      prevAffix.roll = extractRollFromLine(prevAffix.text, upgradeCtx);
      continue;
    }

    // Narrative sentence or natural (non-imprinted) Legendary Aspect opening => Aspect block, NEVER stats!
    const hasNumericValue = /\d/.test(line);
    const looksLikeSentenceEnd = /\.$/.test(line) && !hasNumericValue;
    const looksLikeNaturalAspectStart =
      /^(?:golpe\s*de\s*suerte\s+hasta|lucky\s*hit\s+up\s*to|tus\s*habilidades|your\s*skills|al\s*lanzar|al\s*usar|cada\s*vez\s*que|despues\s*de\s|tienes\s*un\s*\d|you\s*have\s*a?\s*\d|whenever\s|after\s+you)/i.test(
        n
      );
    const looksLikeAspectProse =
      looksLikeNaturalAspectStart ||
      /\b(?:obtienes|infliges|cuando|mientras|lanzar|enemigos|ejecutar|aumenta\s+tu|igual\s+a\s+un|perdida\s+de\s+control|de\s+probabilidad\s+de\s+(?:ejecutar|infligir|invocar|obtener|aturdir|congelar|explotar)|gain|deal|when\s+you|while\s+you|casting|enemies|execute|equal\s+to)\b/i.test(
        n
      );

    if (looksLikeAspectProse || looksLikeSentenceEnd) {
      phase = 'aspect';
      aspectLines.push(line);
      continue;
    }

    // Detect whether this line starts a real stat affix (handles OCR bullet/hammer icon noise like "P 22%", "0 +1.112", "'4 de ...", "• +97")
    const looksLikeStatStart =
      /^[•◆★✦*⚒+x×'‘’"`pPdDbBoO0]?\s*[+x×']?\s*\d/.test(line) ||
      (hasNumericValue &&
        /^[•◆★*⚒+]?\s*(?:reduccion|probabilidad|multiplicador|dano|vida|velocidad|rangos|fuerza|inteligencia|destreza|voluntad|armadura|espinas|resistencia|regeneracion|acumulaciones|aura|cooldown|critical|vulnerable|maximum|attack|movement|ranks|lucky|resource|thorns|armor|strength|intelligence|dexterity|willpower|all\s)/i.test(
          n
        ));

    // Horadric Affix header line (e.g. "Voluntad justiciera de Cathan:" or "Cathan's Righteous Will:")
    // Appears on Horadric items right before its "+3 [2 - 3] de acumulaciones de Resolución máxima" effect!
    if (
      /:$/.test(line.trim()) &&
      !/\d/.test(line) &&
      line.length >= 6 &&
      line.length <= 54 &&
      !/^(?:templado|ternplado|tempered|imprimido|imprinted|bonus|actual|requiere|valor|durabilidad)/i.test(n)
    ) {
      pendingHoradricTitle = line.replace(/^[•◆★✦*+\-\s]+/, '').replace(/:$/, '').trim();
      continue;
    }

    // Check if this line is a wrapped continuation of the PREVIOUS affix line
    // Example 1: "+2 acumulaciones máximas de" + "Resolución [1 - 2]"
    // Example 2 (Horadric): "Voluntad justiciera de Cathan: +3 [2 - 3] de acumulaciones de" + "Resolución máxima"
    const prevEndsWithPreposition =
      prevAffix &&
      /\b(?:de|del|la|el|los|las|a|al|en|con|por|para|to|of|the|for|with|when|while)\s*$/i.test(
        normalizeText(prevAffix.text)
      );

    if (
      prevAffix &&
      prevEndsWithPreposition &&
      (!prevAlreadyHasRange || prevAffix.isHoradric) &&
      !looksLikeStatStart &&
      line.length < 52
    ) {
      prevAffix.text = `${prevAffix.text} ${line}`.replace(/\s+/g, ' ').trim();
      prevAffix.roll = extractRollFromLine(prevAffix.text, upgradeCtx);
      continue;
    }

    if (!looksLikeStatStart && line.length > 42) {
      phase = 'aspect';
      aspectLines.push(line);
      continue;
    }

    // Wrapped base stat opener whose numeric value wrapped onto the next line (e.g. "Multiplicador de daño por" + "vulnerabilidad x21% [16 - 28]%")
    const looksLikeWrappedBaseStatOpener =
      !looksLikeStatStart &&
      !pendingHoradricTitle &&
      line.length >= 8 &&
      line.length <= 44 &&
      !/[.!?]$/.test(line) &&
      /^(?:[•◆★✦*+]?\s*)?(?:multiplicador|probabilidad|reduccion|generacion|regeneracion|dano|velocidad|acumulaciones|resistencia|critical|vulnerable|cooldown|lucky|resource|maximum)/i.test(
        n
      );

    // Also accept skill/temper stat lines whose leading "+13,0%" was missed by OCR (e.g. "Aura desafiante de potencia")
    const looksLikeNamedTemperLine =
      !looksLikeStatStart &&
      !looksLikeWrappedBaseStatOpener &&
      !pendingHoradricTitle &&
      line.length >= 6 &&
      line.length <= 44 &&
      !/[.!?]$/.test(line) &&
      affixLines.length >= 2 &&
      affixLines.length <= 6;

    if (looksLikeStatStart || looksLikeWrappedBaseStatOpener || looksLikeNamedTemperLine || pendingHoradricTitle) {
      const cleanedBody = preCleanOcrAffixLine(line);
      const isHoradricSetLine = isHoradricSetCounterRe.test(n);
      const isHoradricLine = Boolean(pendingHoradricTitle) || isHoradricSetLine;
      const fullText = pendingHoradricTitle ? `${pendingHoradricTitle}: ${cleanedBody}` : cleanedBody;
      pendingHoradricTitle = null;
      affixLines.push({
        text: fullText,
        isTempered:
          !isHoradricLine &&
          !looksLikeWrappedBaseStatOpener &&
          (inTemperedTag || /⚒/.test(line) || /^[pP]\s+\d/.test(line) || looksLikeNamedTemperLine),
        isHoradric: isHoradricLine || undefined,
        isGreaterHint: !isHoradricLine && /[★]/.test(line),
        roll: extractRollFromLine(fullText, upgradeCtx),
      });
    }
  }

  // Self-calibrating Quality/Masterworking check across all parsed affixes:
  // Only apply Calidad/MW scaling to ALL base affixes when the observed rolled values actually exceed base [min, max]!
  // (e.g. Calidad 25 on armor scales all affixes +25%, whereas Calidad 16/25 on a weapon scales base DPS only)
  if ((quality && quality > 0) || (masterworkRank && masterworkRank > 0)) {
    const testMult = quality && quality > 0 ? 1 + quality / 100 : 1 + ((masterworkRank || 0) - Math.floor((masterworkRank || 0) / 4)) * 0.05;
    let exceedBaseMax = 0;
    let belowScaledMin = 0;
    let measured = 0;
    for (const af of affixLines) {
      const rawRoll = extractRollFromLine(af.text, { quality: null, masterworkRank: null, affixesScaled: false });
      if (!rawRoll) continue;
      measured++;
      if (rawRoll.value > rawRoll.max * 1.02) exceedBaseMax++;
      if (rawRoll.value < rawRoll.min * testMult * 0.96) belowScaledMin++;
    }
    const affixesScaled = measured > 0 && exceedBaseMax >= 2 && belowScaledMin === 0;
    const calibratedCtx: UpgradeScaleContext = { quality, masterworkRank, affixesScaled };
    for (const af of affixLines) {
      af.roll = extractRollFromLine(af.text, calibratedCtx);
    }
  }

  // Greater Affix (★) detection STRICTLY for Ancestral items:
  // In Diablo IV, non-Ancestral Season 16 items can also be 850 IP with 0 Greater Affixes — ONLY Ancestral items roll ★ GAs!
  // On an Ancestral item where at least 1 other explicit affix HAS a [min - max] range (Advanced Tooltips enabled),
  // any non-tempered, non-horadric explicit affix with a numeric stat value and NO [min - max] range IS a Greater Affix (★ GA).
  const explicitHasBracketCount = affixLines.filter((af) => !af.isTempered && !af.isHoradric && Boolean(af.roll)).length;
  const canInferGreaterAffix = isAncestral && explicitHasBracketCount >= 1;

  for (const af of affixLines) {
    if (af.isTempered || af.isHoradric) continue;
    const hasNoBracket = !/[\[\({]\s*[\d.,]+\s*[-–—]/.test(af.text);
    const numMatch = /[+x×]?\s*([\d.,]+)\s*%?/.exec(af.text);
    const numVal = numMatch ? parseD4Number(numMatch[1]) : null;
    if (
      (af.isGreaterHint || (canInferGreaterAffix && hasNoBracket && !af.roll)) &&
      numVal !== null &&
      numVal > 0
    ) {
      af.isGreaterHint = true;
      if (!af.roll) {
        af.roll = {
          value: numVal,
          min: numVal,
          max: numVal,
          scaledMin: numVal,
          scaledMax: numVal,
          pct: 100,
          adjustedForQuality: false,
          isGreaterAffix: true,
        };
      } else {
        af.roll.isGreaterAffix = true;
        af.roll.pct = 100;
      }
    }
  }

  const greaterAffixCount = affixLines.filter((af) => !af.isTempered && !af.isHoradric && (af.isGreaterHint || af.roll?.isGreaterAffix)).length;
  const isTruncatedByGameScroll = /(?:desplazar\s*hacia\s*abajo|scroll\s*down)/i.test(fullNorm);

  return {
    name,
    rarity,
    isAncestral,
    isHoradric: isHoradric || affixLines.some((af) => af.isHoradric),
    isEquipped,
    itemPower,
    quality,
    masterworkRank,
    baseStatLine,
    temperCharges,
    emptySockets,
    greaterAffixCount,
    isTruncatedByGameScroll: isTruncatedByGameScroll || undefined,
    detectedSlotHint,
    affixLines,
    aspectBlock: aspectLines.join(' ').trim(),
    rawLines,
  };
}

function cleanDisplayAffix(raw: string, roll?: ParsedRollInfo): string {
  let out = preCleanOcrAffixLine(raw);

  // Fix OCR closing ']' misread as '1'/'l'/'I'/'|' OR omitted right before '%' (e.g. "[11,0 - 15,0%" -> "[11,0 - 15,0]%")
  if (roll) {
    out = out.replace(
      /([\[\({]\s*[\d.,]+\s*[-–—]\s*)([\d.,]+?)([1lI|])(?=\s|%|$)/,
      (_m, prefix: string, maxPart: string) => {
        const parsedTrim = parseD4Number(maxPart);
        if (parsedTrim !== null && parsedTrim === roll.max) {
          return `${prefix}${maxPart}]`;
        }
        return _m;
      }
    );
    out = out.replace(/(\[\s*[\d.,]+\s*[-–—]\s*[\d.,]+)(%)/, '$1]$2');
  }
  return out;
}

function buildActionSteps(
  lang: GameLanguage,
  parsed: ParsedScannedItem,
  target: ResolvedGearItem,
  analyzedAffixes: AnalyzedScannedAffix[],
  missingExplicits: ResolvedAffix[],
  matchedTempers: { affix: ResolvedAffix; found: boolean }[],
  masterworkTargets: ResolvedAffix[],
  rerollAdvice: { replaceText: string; targetAffix: ResolvedAffix } | null,
  aspectStatus: NonNullable<ItemComparisonReport['aspectStatus']>
): CraftActionStep[] {
  const es = lang !== 'enus';
  const steps: CraftActionStep[] = [];

  // 1. Unique/Mythic check
  if (aspectStatus.isUniqueSlot) {
    if (!aspectStatus.uniqueMatched) {
      steps.push({
        id: 'unique-mismatch',
        station: 'farm',
        status: 'blocked',
        title: es
          ? `Esta ranura usa el Único/Mítico: ${aspectStatus.requiredName}`
          : `This slot requires Unique/Mythic: ${aspectStatus.requiredName}`,
        detail: es
          ? 'Tu objeto no coincide con el Único/Mítico de esta variante. Puedes reciclarlo o comprobar si te sirve para otra variante (ej. Inicial).'
          : 'Your item is not the required Unique/Mythic for this variant. Salvage it or check if it fits another progression variant (e.g. Starter).',
        extra:
          aspectStatus.farmSources && aspectStatus.farmSources.length > 0
            ? `${es ? 'Farmear en' : 'Farm at'}: ${aspectStatus.farmSources.join(' · ')}`
            : undefined,
        farmTarget: aspectStatus.farmSources?.length ? aspectStatus.requiredName : undefined,
      });
      return steps;
    }

    steps.push({
      id: 'unique-ok',
      station: 'occultist_aspect',
      status: 'done',
      title: es ? `Único/Mítico correcto: ${aspectStatus.requiredName}` : `Correct Unique/Mythic: ${aspectStatus.requiredName}`,
      detail: es
        ? 'Es exactamente la pieza que necesita tu build en esta ranura.'
        : 'This is the exact Unique/Mythic required by your build in this slot.',
    });
  }

  // 2. Occultist Enchant / Reroll
  if (!aspectStatus.isUniqueSlot) {
    if (rerollAdvice) {
      const targetName = rerollAdvice.targetAffix.name || rerollAdvice.targetAffix.text;
      const isMw = (rerollAdvice.targetAffix.masterworkCrits || 0) > 0;
      steps.push({
        id: 'occultist-reroll',
        station: 'occultist_enchant',
        status: 'todo',
        title: es ? 'Ocultista — Reencantar 1 afijo' : 'Occultist — Enchant 1 affix',
        detail: es
          ? `Cambia "${cleanDisplayAffix(rerollAdvice.replaceText)}" por "${targetName}"${isMw ? ' (prioritario para Maximizar ↑)' : ''}.`
          : `Reroll "${cleanDisplayAffix(rerollAdvice.replaceText)}" into "${targetName}"${isMw ? ' (Masterwork priority ↑)' : ''}.`,
      });
    } else if (missingExplicits.length === 0 && analyzedAffixes.some((a) => a.matchKind === 'bis' || a.matchKind === 'masterwork')) {
      steps.push({
        id: 'occultist-ok',
        station: 'occultist_enchant',
        status: 'done',
        title: es ? 'Ocultista — Todos los afijos base correctos' : 'Occultist — All base affixes match',
        detail: es
          ? 'No necesitas gastar oro reencantando afijos: ya tienes todas las estadísticas clave.'
          : 'No need to enchant: your item already has all target base stats.',
      });
    } else if (missingExplicits.length > 0) {
      steps.push({
        id: 'occultist-missing',
        station: 'occultist_enchant',
        status: 'warn',
        title: es
          ? `Faltan ${missingExplicits.length} estadísticas recomendadas`
          : `Missing ${missingExplicits.length} recommended stats`,
        detail: missingExplicits.map((m) => m.name || m.text).join(' · '),
      });
    }
  }

  // 3. Blacksmith Tempering
  if (matchedTempers.length > 0) {
    const missingTempers = matchedTempers.filter((t) => !t.found);
    if (missingTempers.length === 0) {
      steps.push({
        id: 'temper-done',
        station: 'blacksmith_temper',
        status: 'done',
        title: es ? 'Herrero — Templado correcto ya aplicado' : 'Blacksmith — Correct Temper applied',
        detail: matchedTempers.map((t) => t.affix.name || t.affix.text).join(' · '),
        extra: parsed.temperCharges
          ? `${es ? 'Intentos restantes' : 'Rolls left'}: ${parsed.temperCharges}`
          : undefined,
      });
    } else {
      steps.push({
        id: 'temper-todo',
        station: 'blacksmith_temper',
        status: 'todo',
        title: es ? 'Herrero — Aplicar Templado' : 'Blacksmith — Apply Tempering',
        detail: missingTempers.map((t) => t.affix.name || t.affix.text).join(' · '),
        extra: parsed.temperCharges
          ? `${es ? 'Intentos disponibles' : 'Available rolls'}: ${parsed.temperCharges}`
          : undefined,
      });
    }
  }

  // 4. Occultist Aspect Imprint (for legendaries)
  if (!aspectStatus.isUniqueSlot && aspectStatus.requiredName) {
    if (aspectStatus.aspectPresent) {
      steps.push({
        id: 'aspect-done',
        station: 'occultist_aspect',
        status: 'done',
        title: es ? `Ocultista — Aspecto correcto: ${aspectStatus.requiredName}` : `Occultist — Correct Aspect: ${aspectStatus.requiredName}`,
        detail: es ? 'Ya lleva imbuido el poder legendario recomendado.' : 'Recommended Legendary Aspect is already imprinted.',
      });
    } else {
      const detectedAspectPreview = parsed.aspectBlock
        ? parsed.aspectBlock
            .replace(/^(?:[il1t]?mprimid[oa]|imprinted)\s*[:.-]?\s*/i, '')
            .replace(/\s*(?:bonus\s*actual|current\s*bonus)[\s\S]*$/i, '')
            .trim()
        : '';
      steps.push({
        id: 'aspect-todo',
        station: 'occultist_aspect',
        status: 'todo',
        title: es ? `Ocultista — Imbuir Aspecto: ${aspectStatus.requiredName}` : `Occultist — Imprint Aspect: ${aspectStatus.requiredName}`,
        detail:
          aspectStatus.requiredDesc ||
          (es
            ? 'Imbuye este aspecto desde tu Códice de Poder en el Ocultista.'
            : 'Imprint this aspect from your Codex of Power at the Occultist.'),
        extra: detectedAspectPreview
          ? `${es ? 'Actual en tu objeto' : 'Currently on your item'}: «${detectedAspectPreview.slice(0, 140)}»`
          : undefined,
      });
    }
  }

  // 5. Jeweler Sockets (Gems / Runes) — NEVER mark as DONE unless recommended gems/runes are genuinely detected in tooltip!
  if (target.sockets && target.sockets.length > 0) {
    const socketNames = target.sockets.map((s) => s.name).join(' + ');
    // Inspect lines BEFORE "Propiedades perdidas" / "Requiere nivel" for actual socketed gems or runewords
    const rawPreFooter = (() => {
      const out: string[] = [];
      for (const l of parsed.rawLines) {
        const nl = normalizeText(l);
        if (/^(?:propiedades?\s*perdidas|properties\s*lost|requiere\s*nivel|requires?\s*level|valor\b|durabilidad)/i.test(nl)) {
          break;
        }
        out.push(nl);
      }
      return out.join(' ');
    })();

    const GEM_BASE_TOKENS = [
      'rubi', 'ruby', 'esmeralda', 'emerald', 'craneo', 'skull', 'zafiro', 'sapphire',
      'topacio', 'topaz', 'amatista', 'amethyst', 'diamante', 'diamond',
    ];
    const hasRunewordBlock = /\b(?:rebose|overflow|ofrenda|offering)\b/.test(rawPreFooter);

    // Check if recommended gems or runeword names appear on the scanned item
    const targetSocketNorms = target.sockets.map((s) => normalizeText(s.name));
    const joinedRuneWord = targetSocketNorms.length === 2 ? `${targetSocketNorms[0]}${targetSocketNorms[1]}` : '';
    const allSocketsDetected =
      (joinedRuneWord.length >= 5 && rawPreFooter.replace(/\s+/g, '').includes(joinedRuneWord.replace(/\s+/g, ''))) ||
      targetSocketNorms.every((sn) => {
        if (!sn) return false;
        if (rawPreFooter.includes(sn)) return true;
        // Match base gem keyword (e.g. "rubi" from "rubi sin defectos")
        const gemWord = GEM_BASE_TOKENS.find((g) => sn.includes(g));
        if (gemWord && new RegExp(`\\b${gemWord}\\b`).test(rawPreFooter)) return true;
        return false;
      });
    const anyOtherGemDetected =
      !allSocketsDetected &&
      (hasRunewordBlock || GEM_BASE_TOKENS.some((g) => new RegExp(`\\b${g}\\b`).test(rawPreFooter)));

    if (parsed.emptySockets > 0) {
      steps.push({
        id: 'jeweler-todo',
        station: 'jeweler',
        status: 'todo',
        title: es
          ? `Joyero — Engarzar (${parsed.emptySockets} hueco${parsed.emptySockets > 1 ? 's' : ''} vacío${parsed.emptySockets > 1 ? 's' : ''})`
          : `Jeweler — Socket (${parsed.emptySockets} empty socket${parsed.emptySockets > 1 ? 's' : ''})`,
        detail: `${es ? 'Coloca en los huecos' : 'Insert into sockets'}: ${socketNames}`,
      });
    } else if (allSocketsDetected) {
      steps.push({
        id: 'jeweler-done',
        station: 'jeweler',
        status: 'done',
        title: es ? 'Joyero — Gemas / Runas correctas equipadas' : 'Jeweler — Recommended Gems / Runes Socketed',
        detail: socketNames,
      });
    } else if (anyOtherGemDetected) {
      steps.push({
        id: 'jeweler-swap',
        station: 'jeweler',
        status: 'todo',
        title: es ? 'Joyero — Cambiar Gemas / Runas' : 'Jeweler — Swap Gems / Runes',
        detail: `${es ? 'La build recomienda' : 'Build recommends'}: ${socketNames}`,
      });
    } else if (parsed.isTruncatedByGameScroll) {
      steps.push({
        id: 'jeweler-check',
        station: 'jeweler',
        status: 'warn',
        title: es ? 'Joyero — Comprobar engarces (tooltip con scroll)' : 'Jeweler — Check Sockets (scrolled tooltip)',
        detail: `${es ? 'No se ven engarces arriba; la build recomienda' : 'Sockets not visible above scroll; build recommends'}: ${socketNames}`,
      });
    } else {
      steps.push({
        id: 'jeweler-add',
        station: 'jeweler',
        status: 'todo',
        title: es ? 'Joyero — Añadir engarces y colocar Gemas / Runas' : 'Jeweler — Add Sockets & Insert Gems / Runes',
        detail: `${es ? 'Esta pieza no tiene engarces todavía. Añádelos en el Joyero y coloca' : 'This item has no sockets yet. Add sockets at the Jeweler and insert'}: ${socketNames}`,
      });
    }
  }

  // 6. Blacksmith Quality / Masterworking status & priority
  const critAffixes = analyzedAffixes.filter((a) => a.roll?.isMasterworkCrit);
  if (masterworkTargets.length > 0) {
    const critOnPriority = critAffixes.some(
      (a) => a.matchKind === 'masterwork' || (a.matchedBuildAffix && (a.matchedBuildAffix.masterworkCrits || 0) > 0)
    );
    const priorityNames = masterworkTargets.map((m) => m.name || m.text).join(' · ');
    if (critOnPriority) {
      steps.push({
        id: 'mw-done',
        station: 'blacksmith_mw',
        status: 'done',
        title: es
          ? `Herrero — Maximización correcta${parsed.quality ? ` (Calidad ${parsed.quality})` : ''}`
          : `Blacksmith — Masterworking Hit${parsed.quality ? ` (Quality ${parsed.quality})` : ''}`,
        detail: es
          ? `El crítico de Maximización cayó en la estadística prioritaria: ${priorityNames}`
          : `Masterworking crit landed on priority stat: ${priorityNames}`,
      });
    } else if (parsed.quality && parsed.quality >= 25 && critAffixes.length > 0) {
      steps.push({
        id: 'mw-reroll',
        station: 'blacksmith_mw',
        status: 'warn',
        title: es
          ? `Herrero — Crítico de Maximización fuera de prioridad (Calidad ${parsed.quality})`
          : `Blacksmith — Masterworking Crit Off-Priority (Quality ${parsed.quality})`,
        detail: es
          ? `La build prioriza maximizar: ${priorityNames}. Puedes reiniciar el crítico final en el Herrero.`
          : `Build prioritizes Masterworking: ${priorityNames}. You can re-roll the Capstone bonus at the Blacksmith.`,
        extra: `${es ? 'Crítico actual detectado en' : 'Current crit detected on'}: ${critAffixes
          .map((c) => c.matchedBuildAffix?.name || c.cleanText)
          .join(' · ')}`,
      });
    } else {
      steps.push({
        id: 'mw-todo',
        station: 'blacksmith_mw',
        status: 'todo',
        title: es
          ? `Herrero — Maximizar${parsed.quality ? ` (Calidad actual: ${parsed.quality}/25)` : ''}`
          : `Blacksmith — Masterworking${parsed.quality ? ` (Current Quality: ${parsed.quality}/25)` : ''}`,
        detail: es
          ? `Busca los críticos de Maximización en: ${priorityNames}`
          : `Aim for Masterworking crits on: ${priorityNames}`,
      });
    }
  } else if (parsed.quality && parsed.quality >= 25) {
    steps.push({
      id: 'mw-quality-done',
      station: 'blacksmith_mw',
      status: 'done',
      title: es ? `Herrero — Calidad al máximo (${parsed.quality}/25)` : `Blacksmith — Max Quality (${parsed.quality}/25)`,
      detail:
        critAffixes.length > 0
          ? `${es ? 'Afijo con crítico final (+50%)' : 'Capstone crit affix (+50%)'}: ${critAffixes
              .map((c) => c.matchedBuildAffix?.name || c.cleanText)
              .join(' · ')}`
          : es
            ? 'Rolls calculados ajustando el +25% de Calidad sobre el rango base.'
            : 'Roll percentages adjusted for +25% Quality scaling over base ranges.',
    });
  } else if (parsed.quality && parsed.quality > 0 && parsed.quality < 25) {
    steps.push({
      id: 'mw-quality-todo',
      station: 'blacksmith_mw',
      status: 'todo',
      title: es
        ? `Herrero — Subir Calidad (${parsed.quality}/25)`
        : `Blacksmith — Upgrade Quality (${parsed.quality}/25)`,
      detail: es
        ? 'Sube la Calidad hasta 25 en el Herrero para potenciar todas las estadísticas y obtener el crítico final (+50%).'
        : 'Upgrade Quality to 25 at the Blacksmith to scale all stats and unlock the +50% Capstone crit.',
    });
  }

  return steps;
}

function evaluateAgainstGearItem(
  parsed: ParsedScannedItem,
  target: ResolvedGearItem,
  lang: GameLanguage
): Omit<ItemComparisonReport, 'variantSummaries'> {
  const isUniqueSlot =
    target.rarity === 'mythic' || target.rarity === 'unique' || target.rarity === 'set';

  const fullTextNorm = normalizeText(`${parsed.name} ${parsed.aspectBlock} ${parsed.rawLines.slice(0, 6).join(' ')}`);
  const targetNameNorm = normalizeText(target.name);
  const nameSim = Math.max(
    tokenSimilarity(parsed.name, target.name),
    tokenSimilarity(parsed.rawLines.slice(0, 4).join(' '), target.name)
  );
  const uniqueMatched =
    isUniqueSlot &&
    (nameSim >= 0.55 || (targetNameNorm.length >= 5 && fullTextNorm.includes(targetNameNorm)));

  const aspectName = target.aspect?.name || '';
  // Strict aspect matching: avoid false positives between different aspects sharing generic words (armadura/bloqueo/etc.)
  const ASPECT_TITLE_STOP = new Set(['aspecto', 'rasgo', 'aspect', 'imprimido', 'imprinted', 'con', 'del', 'las', 'los', 'una', 'the', 'and', 'for']);
  const ASPECT_DESC_GENERIC = new Set([
    'obtienes', 'infliges', 'cuando', 'mientras', 'durante', 'mas', 'menos', 'enemigos', 'enemigo',
    'habilidades', 'habilidad', 'probabilidad', 'armadura', 'dano', 'segundos', 'igual', 'bonus',
    'actual', 'imprimido', 'imprinted', 'gain', 'deal', 'when', 'while', 'more', 'less', 'enemies',
    'enemy', 'skills', 'skill', 'chance', 'armor', 'damage', 'seconds', 'equal', 'current', 'total',
  ]);

  const cleanScannedAspect = parsed.aspectBlock
    .replace(/^(?:[il1t]?mprimid[oa]|imprinted)\s*[:.-]?\s*/i, '')
    .replace(/\s*(?:bonus\s*actual|current\s*bonus)[\s\S]*$/i, '')
    .trim();

  // 1) Title check: in Diablo IV, every legendary embeds its exact aspect name in the item title
  //    e.g. "BOTAS DE CAUDILLO DE ASUNTO ESPINOSO" contains ["asunto", "espinoso"]
  //         "FALDARES TEJIDOS EN HUESO DEL INDOMABLE" does NOT contain ["armadura", "pinchos"]
  const aspectCoreTokens = tokenize(aspectName).filter((t) => !ASPECT_TITLE_STOP.has(t));
  const itemTitleTokens = tokenize(parsed.name);
  let aspectTitleMatched = false;
  if (aspectCoreTokens.length > 0 && itemTitleTokens.length > 0) {
    const hits = aspectCoreTokens.filter((at) =>
      itemTitleTokens.some((it) => it === at || levenshteinClose(it, at))
    ).length;
    aspectTitleMatched =
      aspectCoreTokens.length === 1
        ? hits === 1
        : hits === aspectCoreTokens.length || hits / aspectCoreTokens.length >= 0.8;
  }

  // 2) Description check: require BOTH high overall similarity (>= 0.70) AND strong overlap on non-generic words (>= 0.72)
  let aspectDescMatched = false;
  if (cleanScannedAspect.length >= 16 && target.aspect?.description) {
    const overallDescSim = tokenSimilarity(cleanScannedAspect, target.aspect.description);
    const targetDistinct = tokenize(target.aspect.description).filter((t) => !ASPECT_DESC_GENERIC.has(t));
    const scannedDistinct = tokenize(cleanScannedAspect).filter((t) => !ASPECT_DESC_GENERIC.has(t));
    let distinctCoverage = 0;
    if (targetDistinct.length > 0 && scannedDistinct.length > 0) {
      const distHits = targetDistinct.filter((td) =>
        scannedDistinct.some((sd) => sd === td || levenshteinClose(sd, td))
      ).length;
      distinctCoverage = (2 * distHits) / (targetDistinct.length + scannedDistinct.length);
    }
    aspectDescMatched = overallDescSim >= 0.7 || (overallDescSim >= 0.6 && distinctCoverage >= 0.72);
  }

  const aspectPresent = Boolean(
    isUniqueSlot ? uniqueMatched : aspectTitleMatched || aspectDescMatched
  );

  const matchedExplicitIndices = new Set<number>();
  const matchedTemperedIndices = new Set<number>();
  const analyzedAffixes: AnalyzedScannedAffix[] = [];

  for (const line of parsed.affixLines) {
    // Horadric seasonal affix gets its own dedicated classification & NEVER satisfies the Tempering slot!
    if (line.isHoradric) {
      const matchedHoradric =
        target.horadricAffix && affixMatchScore(line.text, target.horadricAffix) >= 0.45
          ? target.horadricAffix
          : undefined;
      analyzedAffixes.push({
        rawText: line.text,
        cleanText: cleanDisplayAffix(line.text, line.roll),
        isTempered: false,
        isHoradric: true,
        isGreaterHint: line.isGreaterHint,
        roll: line.roll,
        matchKind: 'horadric',
        matchedBuildAffix: matchedHoradric,
      });
      continue;
    }

    let bestScore = 0;
    let bestKind: AnalyzedScannedAffix['matchKind'] = 'extra';
    let bestAffix: ResolvedAffix | undefined;
    let bestIdx = -1;
    let bestBucket: 'explicit' | 'backup' | 'tempered' | null = null;

    target.explicits.forEach((aff, idx) => {
      if (matchedExplicitIndices.has(idx)) return;
      const sc = affixMatchScore(line.text, aff);
      if (sc > bestScore) {
        bestScore = sc;
        bestAffix = aff;
        bestIdx = idx;
        bestBucket = 'explicit';
        bestKind = (aff.masterworkCrits || 0) > 0 ? 'masterwork' : 'bis';
      }
    });

    (target.backupExplicits || []).forEach((aff) => {
      const sc = affixMatchScore(line.text, aff) * 0.92;
      if (sc > bestScore) {
        bestScore = sc;
        bestAffix = aff;
        bestIdx = -1;
        bestBucket = 'backup';
        bestKind = 'backup';
      }
    });

    target.tempered.forEach((aff, idx) => {
      if (matchedTemperedIndices.has(idx)) return;
      const sc = affixMatchScore(line.text, aff) * (line.isTempered ? 1.05 : 0.96);
      if (sc > bestScore) {
        bestScore = sc;
        bestAffix = aff;
        bestIdx = idx;
        bestBucket = 'tempered';
        bestKind = 'tempered';
      }
    });

    if (bestScore >= 0.48 && bestAffix && bestBucket) {
      if (bestBucket === 'explicit') matchedExplicitIndices.add(bestIdx);
      if (bestBucket === 'tempered') matchedTemperedIndices.add(bestIdx);
      analyzedAffixes.push({
        rawText: line.text,
        cleanText: cleanDisplayAffix(line.text, line.roll),
        isTempered: line.isTempered || bestBucket === 'tempered',
        isGreaterHint: line.isGreaterHint,
        roll: line.roll,
        matchKind: bestKind,
        matchedBuildAffix: bestAffix,
      });
    } else {
      analyzedAffixes.push({
        rawText: line.text,
        cleanText: cleanDisplayAffix(line.text, line.roll),
        isTempered: line.isTempered,
        isGreaterHint: line.isGreaterHint,
        roll: line.roll,
        matchKind: 'extra',
      });
    }
  }

  const missingExplicits = target.explicits.filter((_, idx) => !matchedExplicitIndices.has(idx));
  const matchedTempers = target.tempered.map((aff, idx) => ({
    affix: aff,
    found: matchedTemperedIndices.has(idx),
  }));

  const masterworkTargets = [
    ...target.explicits,
    ...target.tempered,
    ...(target.horadricAffix ? [target.horadricAffix] : []),
  ].filter((a) => (a.masterworkCrits || 0) > 0);

  const extraNonTempered = analyzedAffixes.filter(
    (a) => a.matchKind === 'extra' && !a.isTempered && !a.isHoradric
  );
  const sortedMissing = [...missingExplicits].sort(
    (a, b) => (b.masterworkCrits || 0) - (a.masterworkCrits || 0)
  );
  const rerollAdvice =
    !isUniqueSlot && extraNonTempered.length > 0 && sortedMissing.length > 0
      ? {
          replaceText: extraNonTempered[0].rawText,
          targetAffix: sortedMissing[0],
        }
      : null;

  // Compute average roll quality across matched affixes that have [min - max]
  const rollPcts = analyzedAffixes
    .filter((a) => a.matchKind !== 'extra' && a.roll)
    .map((a) => a.roll!.pct);
  const avgRollPct =
    rollPcts.length > 0 ? Math.round(rollPcts.reduce((s, v) => s + v, 0) / rollPcts.length) : null;

  const totalCoreCount = Math.max(1, target.explicits.length);
  const matchedCoreCount = matchedExplicitIndices.size;

  let score = 0;
  if (isUniqueSlot) {
    if (!uniqueMatched) {
      score = Math.min(25, Math.round((matchedCoreCount / totalCoreCount) * 28));
    } else {
      const explRatio = matchedCoreCount / totalCoreCount;
      const rollBonus = avgRollPct !== null ? Math.round((avgRollPct / 100) * 10) : 5;
      score = Math.min(100, Math.round(74 + explRatio * 14 + rollBonus + (parsed.isAncestral ? 4 : 0)));
    }
  } else {
    const coreRatio = Math.min(1, matchedCoreCount / Math.min(4, totalCoreCount));
    const backupMatched = analyzedAffixes.filter((a) => a.matchKind === 'backup').length;
    const mwHit = analyzedAffixes.some((a) => a.matchKind === 'masterwork');
    const temperRatio =
      target.tempered.length > 0
        ? matchedTempers.filter((t) => t.found).length / target.tempered.length
        : 0;

    const explicitPts = Math.min(72, coreRatio * 68 + backupMatched * 10);
    const mwBonus = masterworkTargets.length > 0 ? (mwHit ? 10 : 0) : 6;
    const temperPts = target.tempered.length > 0 ? temperRatio * 12 : 6;
    const aspectPts = aspectPresent ? 6 : 0;
    const rollPts = avgRollPct !== null ? Math.round((avgRollPct / 100) * 4) : 2;
    score = Math.min(100, Math.round(explicitPts + mwBonus + temperPts + aspectPts + rollPts));
  }

  let verdict: ItemComparisonReport['verdict'];
  if (isUniqueSlot && !uniqueMatched) {
    verdict = 'mismatch';
  } else if (score >= 82) {
    verdict = 'bis';
  } else if (score >= 64) {
    verdict = 'great';
  } else if (score >= 42 || (rerollAdvice && matchedCoreCount >= 2)) {
    verdict = 'reroll';
  } else if (score >= 22) {
    verdict = 'weak';
  } else {
    verdict = 'mismatch';
  }

  const aspectStatus = {
    isUniqueSlot,
    uniqueMatched,
    requiredName: isUniqueSlot ? target.name : target.aspect?.name || target.name,
    requiredDesc: target.aspect?.description,
    aspectPresent,
    farmSources: target.farmSources,
  };

  const actionSteps = buildActionSteps(
    lang,
    parsed,
    target,
    analyzedAffixes,
    missingExplicits,
    matchedTempers,
    masterworkTargets,
    rerollAdvice,
    aspectStatus
  );

  return {
    parsed,
    targetItem: target,
    slotId: target.slotId,
    score,
    avgRollPct,
    verdict,
    matchedCoreCount,
    totalCoreCount,
    analyzedAffixes,
    missingExplicits,
    matchedTempers,
    masterworkTargets,
    recommendedSockets: target.sockets || [],
    rerollAdvice,
    actionSteps,
    aspectStatus,
  };
}

function findBestGearSlotInVariant(
  parsed: ParsedScannedItem,
  variant: BuildVariantData,
  lang: GameLanguage,
  forcedSlotId?: string | null
): ResolvedGearItem | null {
  const allGear = [...variant.gear, ...variant.talisman];
  if (allGear.length === 0) return null;

  if (forcedSlotId) {
    const exact = allGear.find((g) => g.slotId === forcedSlotId);
    if (exact) return exact;
  }

  const headerAndName = `${parsed.name} ${parsed.rawLines.slice(0, 4).join(' ')}`;
  let bestUnique: { item: ResolvedGearItem; sim: number } | null = null;
  for (const g of allGear) {
    if (g.rarity === 'mythic' || g.rarity === 'unique' || g.rarity === 'set') {
      const sim = tokenSimilarity(headerAndName, g.name);
      if (sim >= 0.58 && (!bestUnique || sim > bestUnique.sim)) {
        bestUnique = { item: g, sim };
      }
    }
  }
  if (bestUnique) return bestUnique.item;

  if (parsed.detectedSlotHint) {
    const sameHint = allGear.filter(
      (g) => slotIdToHint(g.slotId, g.slotName) === parsed.detectedSlotHint
    );
    if (sameHint.length === 1) return sameHint[0];
    if (sameHint.length > 1) {
      let best = sameHint[0];
      let bestScore = -1;
      for (const candidate of sameHint) {
        const sc = evaluateAgainstGearItem(parsed, candidate, lang).score;
        if (sc > bestScore) {
          bestScore = sc;
          best = candidate;
        }
      }
      return best;
    }
  }

  let best = allGear[0];
  let bestScore = -1;
  for (const g of allGear) {
    const sc = evaluateAgainstGearItem(parsed, g, lang).score;
    if (sc > bestScore) {
      bestScore = sc;
      best = g;
    }
  }
  return best;
}

export function compareScannedTextWithBuild(
  rawText: string,
  build: BuildDetailData,
  activeVariantIdx: number,
  forcedSlotId?: string | null,
  lang: GameLanguage = 'eses'
): ItemComparisonReport {
  const parsed = parseOcrTooltipText(rawText);
  const activeVariant = build.variants[activeVariantIdx] || build.variants[0];

  const variantSummaries: VariantMatchSummary[] = build.variants.map((v, idx) => {
    const target = findBestGearSlotInVariant(parsed, v, lang, idx === activeVariantIdx ? forcedSlotId : null);
    if (!target) {
      return {
        variantIdx: idx,
        variantName: v.name,
        slotId: '',
        slotName: '',
        targetItemName: '',
        targetRarity: 'legendary',
        score: 0,
        verdict: 'mismatch',
      };
    }
    const ev = evaluateAgainstGearItem(parsed, target, lang);
    return {
      variantIdx: idx,
      variantName: v.name,
      slotId: target.slotId,
      slotName: target.slotName,
      targetItemName: target.name,
      targetRarity: target.rarity,
      score: ev.score,
      verdict: ev.verdict,
    };
  });

  if (!activeVariant) {
    return {
      parsed,
      targetItem: null,
      slotId: null,
      score: 0,
      avgRollPct: null,
      verdict: 'mismatch',
      matchedCoreCount: 0,
      totalCoreCount: 0,
      analyzedAffixes: [],
      missingExplicits: [],
      matchedTempers: [],
      masterworkTargets: [],
      recommendedSockets: [],
      rerollAdvice: null,
      actionSteps: [],
      aspectStatus: null,
      variantSummaries,
    };
  }

  const target = findBestGearSlotInVariant(parsed, activeVariant, lang, forcedSlotId);
  if (!target) {
    return {
      parsed,
      targetItem: null,
      slotId: null,
      score: 0,
      avgRollPct: null,
      verdict: 'mismatch',
      matchedCoreCount: 0,
      totalCoreCount: 0,
      analyzedAffixes: [],
      missingExplicits: [],
      matchedTempers: [],
      masterworkTargets: [],
      recommendedSockets: [],
      rerollAdvice: null,
      actionSteps: [],
      aspectStatus: null,
      variantSummaries,
    };
  }

  const base = evaluateAgainstGearItem(parsed, target, lang);
  return {
    ...base,
    variantSummaries,
  };
}

export interface HeadToHeadStatDiff {
  statName: string;
  equippedText: string;
  candidateText: string;
  better: 'equipped' | 'candidate' | 'equal';
}

export interface HeadToHeadComparison {
  winner: 'equipped' | 'candidate' | 'tie';
  headline: string;
  summary: string;
  equippedPotential: number;
  candidatePotential: number;
  equippedPotentialCore: number;
  candidatePotentialCore: number;
  totalCore: number;
  statDiffs: HeadToHeadStatDiff[];
}

function computeCraftPotential(rep: ItemComparisonReport): { potentialScore: number; potentialCore: number; gaCount: number } {
  const isUniqueSlot = Boolean(rep.aspectStatus?.isUniqueSlot);
  const gaCount = rep.analyzedAffixes.filter(
    (a) => a.matchKind !== 'extra' && (a.roll?.isGreaterAffix || a.isGreaterHint)
  ).length;
  const hasRerollableExtra = !isUniqueSlot && rep.analyzedAffixes.some((a) => a.matchKind === 'extra' && !a.isTempered);
  const canEnchantMissing = hasRerollableExtra && rep.missingExplicits.length > 0;
  const potentialCore = Math.min(rep.totalCoreCount, rep.matchedCoreCount + (canEnchantMissing ? 1 : 0));

  if (isUniqueSlot) {
    if (!rep.aspectStatus?.uniqueMatched) {
      return { potentialScore: rep.score, potentialCore: rep.matchedCoreCount, gaCount };
    }
    const rollScore = rep.avgRollPct !== null ? (rep.avgRollPct / 100) * 18 : 9;
    const ipBonus = rep.parsed.itemPower && rep.parsed.itemPower >= 875 ? 6 : rep.parsed.itemPower && rep.parsed.itemPower >= 800 ? 4 : 0;
    const gaBonus = Math.min(20, gaCount * 8);
    return {
      potentialScore: Math.min(100, Math.round(62 + rollScore + ipBonus + gaBonus)),
      potentialCore: rep.matchedCoreCount,
      gaCount,
    };
  }

  const coreRatio = rep.totalCoreCount > 0 ? Math.min(1, potentialCore / Math.min(4, rep.totalCoreCount)) : 0;
  // Slight bonus if item already has all core stats natively (saves Occultist reroll lock!)
  const nativeBonus = rep.missingExplicits.length === 0 ? 4 : 0;
  const rollPts = rep.avgRollPct !== null ? (rep.avgRollPct / 100) * 18 : 9;
  const gaBonus = Math.min(20, gaCount * 8);
  const ipBonus = rep.parsed.itemPower && rep.parsed.itemPower >= 875 ? 6 : rep.parsed.itemPower && rep.parsed.itemPower >= 800 ? 4 : 0;
  const mwPriorityPresent =
    rep.masterworkTargets.length === 0 ||
    rep.analyzedAffixes.some((a) => a.matchKind === 'masterwork') ||
    canEnchantMissing;
  const mwPts = mwPriorityPresent ? 5 : 0;

  return {
    potentialScore: Math.min(100, Math.round(coreRatio * 52 + nativeBonus + rollPts + gaBonus + ipBonus + mwPts)),
    potentialCore,
    gaCount,
  };
}

/**
 * Fair Head-to-Head comparator for Diablo IV Compare Mode (Equipped vs Bag item):
 * Compares TRUE craft potential (after 1 Occultist reroll + Calidad 25 + Aspect + Tempering)
 * so an un-upgraded drop from the bag is evaluated fairly against an already upgraded equipped item!
 */
export function compareHeadToHead(
  equipped: ItemComparisonReport,
  candidate: ItemComparisonReport,
  lang: GameLanguage = 'eses'
): HeadToHeadComparison {
  const es = lang !== 'enus';
  const eqPot = computeCraftPotential(equipped);
  const candPot = computeCraftPotential(candidate);
  const totalCore = Math.max(equipped.totalCoreCount, candidate.totalCoreCount);

  // Build per-target-stat side-by-side comparison
  const statDiffs: HeadToHeadStatDiff[] = [];
  const target = candidate.targetItem || equipped.targetItem;
  if (target) {
    for (const ex of target.explicits) {
      const label = ex.name || ex.text;
      const eqHit = equipped.analyzedAffixes.find((a) => a.matchedBuildAffix === ex || affixMatchScore(a.rawText, ex) >= 0.55);
      const caHit = candidate.analyzedAffixes.find((a) => a.matchedBuildAffix === ex || affixMatchScore(a.rawText, ex) >= 0.55);

      const fmt = (hit?: AnalyzedScannedAffix) => {
        if (!hit) return es ? 'Falta' : 'Missing';
        if (hit.roll?.isGreaterAffix) return `★ GA (100%)`;
        if (hit.roll) return `${hit.roll.pct}%${hit.roll.pct >= 98 ? ' ★' : ''}`;
        return '✓';
      };

      let better: HeadToHeadStatDiff['better'] = 'equal';
      if (eqHit && !caHit) better = 'equipped';
      else if (!eqHit && caHit) better = 'candidate';
      else if (eqHit && caHit) {
        const eqVal = eqHit.roll?.isGreaterAffix ? 120 : eqHit.roll?.pct ?? 50;
        const caVal = caHit.roll?.isGreaterAffix ? 120 : caHit.roll?.pct ?? 50;
        if (caVal >= eqVal + 8) better = 'candidate';
        else if (eqVal >= caVal + 8) better = 'equipped';
      }

      statDiffs.push({
        statName: label,
        equippedText: fmt(eqHit),
        candidateText: fmt(caHit),
        better,
      });
    }
  }

  const diff = candPot.potentialScore - eqPot.potentialScore;
  const eqRoll = equipped.avgRollPct ?? 0;
  const caRoll = candidate.avgRollPct ?? 0;
  const needsCraft =
    candidate.actionSteps.filter((s) => s.status === 'todo').length >
    equipped.actionSteps.filter((s) => s.status === 'todo').length;

  let winner: HeadToHeadComparison['winner'];
  let headline: string;
  let summary: string;

  if (diff >= 5) {
    winner = 'candidate';
    headline = es
      ? '⬆️ MEJOR EL DE LA BOLSA — ¡VALE LA PENA CAMBIARLO!'
      : '⬆️ BAG ITEM IS BETTER — WORTH UPGRADING!';
    const reasons: string[] = [];
    if (candPot.potentialCore > eqPot.potentialCore) {
      reasons.push(
        es
          ? `llega a ${candPot.potentialCore}/${totalCore} afijos clave (vs ${eqPot.potentialCore}/${totalCore})`
          : `reaches ${candPot.potentialCore}/${totalCore} core affixes (vs ${eqPot.potentialCore}/${totalCore})`
      );
    }
    if (candPot.gaCount > eqPot.gaCount) {
      reasons.push(
        es
          ? `tiene más Afijos Superiores (★ ${candPot.gaCount} vs ${eqPot.gaCount})`
          : `has more Greater Affixes (★ ${candPot.gaCount} vs ${eqPot.gaCount})`
      );
    }
    if (caRoll > eqRoll + 5) {
      reasons.push(
        es
          ? `mejores rolls base (${caRoll}% vs ${eqRoll}%)`
          : `better base rolls (${caRoll}% vs ${eqRoll}%)`
      );
    }
    const reasonStr = reasons.length > 0 ? reasons.join(', ') : es ? 'mayor potencial real para la build' : 'higher true build potential';
    summary = es
      ? `Al prepararlo para tu build supera a tu equipado: ${reasonStr}. Revisa el plan paso a paso abajo antes de equiparlo.`
      : `Once crafted for your build it beats your equipped piece: ${reasonStr}. Follow the crafting steps below before equipping.`;
  } else if (diff <= -4) {
    winner = 'equipped';
    headline = es
      ? '🏆 QUÉDATE CON EL EQUIPADO — RECICLA EL DE LA BOLSA'
      : '🏆 KEEP EQUIPPED — SALVAGE BAG ITEM';
    const reasons: string[] = [];
    if (eqPot.potentialCore > candPot.potentialCore) {
      reasons.push(
        es
          ? `más afijos clave (${eqPot.potentialCore}/${totalCore} vs ${candPot.potentialCore}/${totalCore})`
          : `more core affixes (${eqPot.potentialCore}/${totalCore} vs ${candPot.potentialCore}/${totalCore})`
      );
    } else if (equipped.matchedCoreCount > candidate.matchedCoreCount) {
      reasons.push(
        es
          ? `ya tiene ${equipped.matchedCoreCount}/${totalCore} estadísticas clave sin reencantar`
          : `already has ${equipped.matchedCoreCount}/${totalCore} native core stats`
      );
    }
    if (eqRoll >= caRoll) {
      reasons.push(
        es
          ? `mejores o iguales rolls base (${eqRoll}% vs ${caRoll}%)`
          : `better or equal base rolls (${eqRoll}% vs ${caRoll}%)`
      );
    }
    if (equipped.parsed.quality && equipped.parsed.quality >= 20) {
      reasons.push(es ? `ya subido a Calidad ${equipped.parsed.quality}` : `already Quality ${equipped.parsed.quality}`);
    }
    summary = es
      ? `Tu objeto equipado sigue siendo superior (${reasons.join(', ')}). El de la bolsa no compensa gastar oro ni materiales.`
      : `Your equipped item stays stronger (${reasons.join(', ')}). The bag drop is not worth spending gold or materials on.`;
  } else {
    winner = 'tie';
    headline = es
      ? '⚖️ MUY PAREJOS — QUÉDATE EL EQUIPADO'
      : '⚖️ VERY CLOSE — KEEP EQUIPPED';
    summary = needsCraft
      ? es
          ? `Potencial casi idéntico (${candPot.potentialScore}% vs ${eqPot.potentialScore}%), pero tu equipado ya está preparado; el de la bolsa exige gastar oro y materiales para quedar igual.`
          : `Nearly identical potential (${candPot.potentialScore}% vs ${eqPot.potentialScore}%), and your equipped piece is already upgraded.`
      : es
          ? `Ambos tienen potencial muy similar (${candPot.potentialScore}% vs ${eqPot.potentialScore}%). Elige según las estadísticas individuales abajo.`
          : `Both have very similar potential (${candPot.potentialScore}% vs ${eqPot.potentialScore}%). Compare individual stats below.`;
  }

  return {
    winner,
    headline,
    summary,
    equippedPotential: eqPot.potentialScore,
    candidatePotential: candPot.potentialScore,
    equippedPotentialCore: eqPot.potentialCore,
    candidatePotentialCore: candPot.potentialCore,
    totalCore,
    statDiffs,
  };
}
