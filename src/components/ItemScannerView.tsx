import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Camera,
  Check,
  CheckCircle2,
  Crop,
  Crosshair,
  Crown,
  Edit3,
  Gem,
  Hammer,
  Keyboard,
  Loader2,
  Shield,
  ShieldCheck,
  Sparkles,
  Timer,
  Trophy,
  Wand2,
  AlertTriangle,
  X,
  XCircle,
  History,
  ArrowRightCircle,
  Flame,
  Swords,
} from 'lucide-react';
import {
  BuildDetailData,
  FarmItemStatus,
  GameLanguage,
  ResolvedGearItem,
  ScannerCaptureResult,
  ScannerCropRect,
  ScannerStatusInfo,
} from '../types/maxroll';
import {
  compareHeadToHead,
  compareScannedTextWithBuild,
  CraftActionStep,
  HeadToHeadComparison,
  ItemComparisonReport,
  parseOcrTooltipText,
} from '../utils/itemComparator';
import { tr } from '../i18n/ui';

export interface ScanHistoryEntry {
  id: string;
  timestamp: number;
  capture: ScannerCaptureResult;
  editedText: string;
  secondaryEditedText?: string;
  forcedSlotId: string | null;
}

interface ItemScannerViewProps {
  build: BuildDetailData;
  variantIdx: number;
  lang: GameLanguage;
  scannerStatus: ScannerStatusInfo | null;
  capturing: boolean;
  latestCapture: ScannerCaptureResult | null;
  captureSeq: number;
  onSelectVariant: (idx: number) => void;
  onCaptureNow: () => void;
  onAnalyzeImage: (
    dataUrl: string,
    cropNorm?: ScannerCropRect,
    captureId?: string
  ) => Promise<ScannerCaptureResult | null>;
  onChangeHotkey: (hotkey: string) => Promise<void>;
  onToggleHotkeyEnabled: (enabled: boolean) => Promise<void>;
  onMarkGearStatus: (item: ResolvedGearItem, status: FarmItemStatus) => void;
  getGearStatus: (item: ResolvedGearItem) => FarmItemStatus;
  onFindFarmSource?: (itemName: string) => void;
}

const CODE_TO_ACCEL: Record<string, string> = {
  Space: 'Space',
  Tab: 'Tab',
  Enter: 'Enter',
  NumpadEnter: 'Enter',
  Backspace: 'Backspace',
  Delete: 'Delete',
  Insert: 'Insert',
  Home: 'Home',
  End: 'End',
  PageUp: 'PageUp',
  PageDown: 'PageDown',
  PrintScreen: 'PrintScreen',
  Pause: 'Pause',
  CapsLock: 'CapsLock',
  ScrollLock: 'ScrollLock',
  NumLock: 'NumLock',
  ArrowUp: 'Up',
  ArrowDown: 'Down',
  ArrowLeft: 'Left',
  ArrowRight: 'Right',
  Numpad0: 'num0',
  Numpad1: 'num1',
  Numpad2: 'num2',
  Numpad3: 'num3',
  Numpad4: 'num4',
  Numpad5: 'num5',
  Numpad6: 'num6',
  Numpad7: 'num7',
  Numpad8: 'num8',
  Numpad9: 'num9',
  NumpadAdd: 'numadd',
  NumpadSubtract: 'numsub',
  NumpadMultiply: 'nummult',
  NumpadDivide: 'numdiv',
  NumpadDecimal: 'numdec',
  Backquote: '`',
  Minus: '-',
  Equal: '=',
  BracketLeft: '[',
  BracketRight: ']',
  Backslash: '\\',
  Semicolon: ';',
  Quote: "'",
  Comma: ',',
  Period: '.',
  Slash: '/',
};

/** Accept ANY keyboard key or key combination (F1-F24, letters, digits, Numpad, arrows, special/punctuation keys) */
export function keyEventToElectronAccelerator(e: KeyboardEvent): string | null {
  const key = e.key;
  if (['Control', 'Shift', 'Alt', 'Meta', 'Dead', 'Process', 'Unidentified'].includes(key)) {
    return null;
  }
  const mods: string[] = [];
  if (e.ctrlKey) mods.push('CommandOrControl');
  if (e.altKey) mods.push('Alt');
  if (e.shiftKey) mods.push('Shift');
  if (e.metaKey) mods.push('Super');

  let mainKey = '';
  if (/^F([1-9]|1[0-9]|2[0-4])$/i.test(key)) {
    mainKey = key.toUpperCase();
  } else if (CODE_TO_ACCEL[e.code]) {
    mainKey = CODE_TO_ACCEL[e.code];
  } else if (/^Key([A-Z])$/.test(e.code)) {
    mainKey = e.code.slice(3);
  } else if (/^Digit([0-9])$/.test(e.code)) {
    mainKey = e.code.slice(5);
  } else if (/^[a-zA-Z0-9]$/.test(key)) {
    mainKey = key.toUpperCase();
  } else {
    return null;
  }

  return mods.length > 0 ? `${mods.join('+')}+${mainKey}` : mainKey;
}

/** Accept mouse buttons (Middle, Mouse4, Mouse5 alone or with modifiers; Left/Right require at least 1 modifier) */
export function mouseEventToAccelerator(e: MouseEvent): { acc: string | null; needsModifierHint?: boolean } {
  const mods: string[] = [];
  if (e.ctrlKey) mods.push('CommandOrControl');
  if (e.altKey) mods.push('Alt');
  if (e.shiftKey) mods.push('Shift');
  if (e.metaKey) mods.push('Super');

  let btnKey = '';
  if (e.button === 1) btnKey = 'MouseMiddle';
  else if (e.button === 3) btnKey = 'Mouse4';
  else if (e.button === 4) btnKey = 'Mouse5';
  else if (e.button === 0) {
    if (mods.length === 0) return { acc: null, needsModifierHint: true };
    btnKey = 'MouseLeft';
  } else if (e.button === 2) {
    if (mods.length === 0) return { acc: null, needsModifierHint: true };
    btnKey = 'MouseRight';
  } else {
    return { acc: null };
  }

  return { acc: mods.length > 0 ? `${mods.join('+')}+${btnKey}` : btnKey };
}

export function formatAcceleratorLabel(acc: string, lang: GameLanguage = 'eses'): string {
  const es = lang !== 'enus';
  return acc
    .split('+')
    .map((part) => {
      const p = part.trim();
      const low = p.toLowerCase();
      if (low === 'commandorcontrol' || low === 'ctrl') return 'Ctrl';
      if (low === 'super' || low === 'meta') return 'Win';
      if (low === 'mousemiddle') return es ? 'Botón Central' : 'Middle Click';
      if (low === 'mouse4') return es ? 'Ratón Lateral 4' : 'Mouse 4';
      if (low === 'mouse5') return es ? 'Ratón Lateral 5' : 'Mouse 5';
      if (low === 'mouseleft') return es ? 'Clic Izq' : 'Left Click';
      if (low === 'mouseright') return es ? 'Clic Der' : 'Right Click';
      if (low === 'space') return es ? 'Espacio' : 'Space';
      if (low === 'numadd') return 'Num +';
      if (low === 'numsub') return 'Num -';
      if (low === 'nummult') return 'Num *';
      if (low === 'numdiv') return 'Num /';
      if (low === 'numdec') return 'Num .';
      if (/^num([0-9])$/.test(low)) return `Num ${low.slice(3)}`;
      return p;
    })
    .join(' + ');
}

export const HOTKEY_PRESETS = ['F6', 'F7', 'F8', 'F9', 'MouseMiddle', 'Mouse4', 'Mouse5', 'Alt+C'];

function getVerdictMeta(
  report: ItemComparisonReport,
  lang: GameLanguage
): {
  actionHeadline: string;
  subline: string;
  color: string;
  bg: string;
  icon: React.ReactNode;
} {
  const todoCount = report.actionSteps.filter((s) => s.status === 'todo').length;
  const statsSummary = tr(
    lang,
    `${report.matchedCoreCount}/${report.totalCoreCount} estadísticas clave`,
    `${report.matchedCoreCount}/${report.totalCoreCount} core stats`
  );

  switch (report.verdict) {
    case 'bis':
      return {
        actionHeadline: tr(lang, 'QUÉDATELA — ¡Pieza ideal!', 'KEEP IT — Ideal Piece!'),
        subline:
          todoCount > 0
            ? tr(
                lang,
                `${statsSummary}. Completa los ${todoCount} paso${todoCount > 1 ? 's' : ''} pendientes abajo para terminarla.`,
                `${statsSummary}. Complete the ${todoCount} pending step${todoCount > 1 ? 's' : ''} below to finish it.`
              )
            : tr(
                lang,
                `${statsSummary}. ¡Lista para equipar y disfrutar!`,
                `${statsSummary}. Ready to equip!`
              ),
        color: '#fde047',
        bg: 'rgba(245, 158, 11, 0.2)',
        icon: <Trophy size={18} color="#fde047" />,
      };
    case 'great':
      return {
        actionHeadline: tr(lang, 'QUÉDATELA — Muy buena mejora', 'KEEP IT — Great Upgrade'),
        subline: tr(
          lang,
          `${statsSummary}. Sigue los pasos de abajo para dejarla lista para tu build.`,
          `${statsSummary}. Follow the crafting steps below to optimize it for your build.`
        ),
        color: '#4ade80',
        bg: 'rgba(34, 197, 94, 0.18)',
        icon: <CheckCircle2 size={18} color="#4ade80" />,
      };
    case 'reroll':
      return {
        actionHeadline: tr(lang, 'REENCANTA EN EL OCULTISTA', 'ENCHANT AT THE OCCULTIST'),
        subline: tr(
          lang,
          `${statsSummary}. Cambiando 1 afijo en el Ocultista pasa a ser muy aprovechable.`,
          `${statsSummary}. Rerolling 1 affix at the Occultist makes it solid for your build.`
        ),
        color: '#fb923c',
        bg: 'rgba(249, 115, 22, 0.18)',
        icon: <Wand2 size={18} color="#fb923c" />,
      };
    case 'weak':
      return {
        actionHeadline: tr(lang, 'RECICLAR O TEMPORAL — Encaje bajo', 'SALVAGE OR TEMP — Low Match'),
        subline: tr(
          lang,
          `Solo ${statsSummary}. No merece la pena invertir materiales de Maximización.`,
          `Only ${statsSummary}. Not worth spending Masterworking materials.`
        ),
        color: '#facc15',
        bg: 'rgba(234, 179, 8, 0.15)',
        icon: <AlertTriangle size={18} color="#facc15" />,
      };
    default:
      return {
        actionHeadline:
          report.aspectStatus?.isUniqueSlot && !report.aspectStatus.uniqueMatched
            ? tr(
                lang,
                `REQUIERE ÚNICO: ${report.aspectStatus.requiredName}`,
                `REQUIRES UNIQUE: ${report.aspectStatus.requiredName}`
              )
            : tr(lang, 'RECICLAR — No encaja en esta variante', 'SALVAGE — Does not fit this variant'),
        subline:
          report.aspectStatus?.isUniqueSlot && !report.aspectStatus.uniqueMatched
            ? tr(
                lang,
                'Esta variante usa un Único/Mítico fijo en esta ranura. Comprueba si te sirve para otra variante (ej. Inicial).',
                'This variant uses a fixed Unique/Mythic in this slot. Check if it fits another variant (e.g. Starter).'
              )
            : tr(
                lang,
                `Solo ${statsSummary}. Puedes reciclarla en el Herrero o venderla.`,
                `Only ${statsSummary}. Safe to salvage at the Blacksmith.`
              ),
        color: '#f87171',
        bg: 'rgba(239, 68, 68, 0.16)',
        icon: <XCircle size={18} color="#f87171" />,
      };
  }
}

function getRollTierClass(pct: number): 'perfect' | 'good' | 'mid' | 'low' {
  if (pct >= 92) return 'perfect';
  if (pct >= 68) return 'good';
  if (pct >= 38) return 'mid';
  return 'low';
}

function getStepStationIcon(station: CraftActionStep['station']): React.ReactNode {
  switch (station) {
    case 'occultist_enchant':
      return <Wand2 size={15} />;
    case 'occultist_aspect':
      return <Sparkles size={15} />;
    case 'blacksmith_temper':
      return <Hammer size={15} />;
    case 'blacksmith_mw':
      return <Flame size={15} />;
    case 'jeweler':
      return <Gem size={15} />;
    case 'farm':
      return <Crosshair size={15} />;
    default:
      return <CheckCircle2 size={15} />;
  }
}

export const ItemScannerView: React.FC<ItemScannerViewProps> = ({
  build,
  variantIdx,
  lang,
  scannerStatus,
  capturing,
  latestCapture,
  captureSeq,
  onSelectVariant,
  onCaptureNow,
  onAnalyzeImage,
  onChangeHotkey,
  onToggleHotkeyEnabled,
  onMarkGearStatus,
  getGearStatus,
  onFindFarmSource,
}) => {
  const [recordingHotkey, setRecordingHotkey] = useState(false);
  const [hotkeyRecordHint, setHotkeyRecordHint] = useState<string | null>(null);
  const [countdown, setCountdown] = useState<number | null>(null);
  const [analyzingLocal, setAnalyzingLocal] = useState(false);

  const [history, setHistory] = useState<ScanHistoryEntry[]>([]);
  const [activeEntryId, setActiveEntryId] = useState<string | null>(null);
  const [inspectSide, setInspectSide] = useState<'primary' | 'secondary'>('primary');
  const [showRawEditor, setShowRawEditor] = useState(false);
  const [cropModalOpen, setCropModalOpen] = useState(false);
  const [dragBox, setDragBox] = useState<{ x0: number; y0: number; x1: number; y1: number } | null>(null);
  const cropImgRef = useRef<HTMLImageElement | null>(null);
  const lastCaptureSeqRef = useRef<number>(0);

  // Register new captures coming from global hotkey or Capture Now button
  useEffect(() => {
    if (!latestCapture || captureSeq === 0 || captureSeq === lastCaptureSeqRef.current) return;
    lastCaptureSeqRef.current = captureSeq;
    const entry: ScanHistoryEntry = {
      id: `scan-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      timestamp: Date.now(),
      capture: latestCapture,
      editedText: latestCapture.rawText || '',
      secondaryEditedText: latestCapture.secondaryCapture?.rawText || undefined,
      forcedSlotId: null,
    };
    setHistory((prev) => [entry, ...prev].slice(0, 8));
    setActiveEntryId(entry.id);
    setInspectSide('primary');
  }, [latestCapture, captureSeq]);

  const activeEntry = useMemo(
    () => history.find((h) => h.id === activeEntryId) || history[0] || null,
    [history, activeEntryId]
  );

  // Universal keyboard + mouse button hotkey recorder
  useEffect(() => {
    if (!recordingHotkey) return;
    const onKeyDown = (e: KeyboardEvent) => {
      e.preventDefault();
      e.stopPropagation();
      if (e.key === 'Escape') {
        setRecordingHotkey(false);
        setHotkeyRecordHint(null);
        return;
      }
      const acc = keyEventToElectronAccelerator(e);
      if (!acc) return;
      setRecordingHotkey(false);
      setHotkeyRecordHint(null);
      void onChangeHotkey(acc);
    };
    const onMouseDown = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (e.button === 0 && !e.ctrlKey && !e.altKey && !e.shiftKey && target?.closest('[data-hotkey-cancel]')) {
        return;
      }
      e.preventDefault();
      e.stopPropagation();
      const res = mouseEventToAccelerator(e);
      if (!res.acc) {
        if (res.needsModifierHint) {
          setHotkeyRecordHint(
            tr(
              lang,
              'Para Clic Izq/Der usa un modificador (ej: Alt+Clic Der). Rueda, Lateral 4 y Lateral 5 funcionan solos.',
              'For Left/Right Click hold a modifier (e.g. Alt+Right Click). Middle, Mouse 4 & Mouse 5 work standalone.'
            )
          );
        }
        return;
      }
      setRecordingHotkey(false);
      setHotkeyRecordHint(null);
      void onChangeHotkey(res.acc);
    };
    const preventAux = (e: Event) => {
      e.preventDefault();
      e.stopPropagation();
    };
    window.addEventListener('keydown', onKeyDown, true);
    window.addEventListener('mousedown', onMouseDown, true);
    window.addEventListener('auxclick', preventAux, true);
    window.addEventListener('contextmenu', preventAux, true);
    return () => {
      window.removeEventListener('keydown', onKeyDown, true);
      window.removeEventListener('mousedown', onMouseDown, true);
      window.removeEventListener('auxclick', preventAux, true);
      window.removeEventListener('contextmenu', preventAux, true);
    };
  }, [recordingHotkey, onChangeHotkey, lang]);

  // Countdown timer for 3-second delayed capture (ideal for 1-monitor users)
  useEffect(() => {
    if (countdown === null) return;
    if (countdown <= 0) {
      setCountdown(null);
      onCaptureNow();
      return;
    }
    const id = setTimeout(() => setCountdown((c) => (c !== null ? c - 1 : null)), 1000);
    return () => clearTimeout(id);
  }, [countdown, onCaptureNow]);

  const handleAnalyzeDataUrl = useCallback(
    async (dataUrl: string, cropNorm?: ScannerCropRect, captureId?: string) => {
      setAnalyzingLocal(true);
      try {
        const res = await onAnalyzeImage(dataUrl, cropNorm, captureId);
        if (res) {
          const entry: ScanHistoryEntry = {
            id: `scan-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            timestamp: Date.now(),
            capture: res,
            editedText: res.rawText || '',
            forcedSlotId: null,
          };
          setHistory((prev) => [entry, ...prev].slice(0, 8));
          setActiveEntryId(entry.id);
        }
      } finally {
        setAnalyzingLocal(false);
      }
    },
    [onAnalyzeImage]
  );

  const updateActiveEntry = (patch: Partial<ScanHistoryEntry>) => {
    if (!activeEntry) return;
    setHistory((prev) => prev.map((h) => (h.id === activeEntry.id ? { ...h, ...patch } : h)));
  };

  const primaryReport = useMemo<ItemComparisonReport | null>(() => {
    if (!activeEntry || !activeEntry.editedText.trim()) return null;
    return compareScannedTextWithBuild(
      activeEntry.editedText,
      build,
      variantIdx,
      activeEntry.forcedSlotId,
      lang
    );
  }, [activeEntry, build, variantIdx, lang]);

  const secondaryReport = useMemo<ItemComparisonReport | null>(() => {
    if (!activeEntry || !activeEntry.secondaryEditedText?.trim()) return null;
    const sharedSlot = activeEntry.forcedSlotId || primaryReport?.slotId || null;
    return compareScannedTextWithBuild(
      activeEntry.secondaryEditedText,
      build,
      variantIdx,
      sharedSlot,
      lang
    );
  }, [activeEntry, build, variantIdx, lang, primaryReport?.slotId]);

  const hasDualCompare = Boolean(activeEntry?.capture.secondaryCapture && primaryReport && secondaryReport);

  // Determine which side is EQUIPPED and which is NEW/BAG
  const { equippedReport, candidateReport, headToHead } = useMemo<{
    equippedReport: ItemComparisonReport | null;
    candidateReport: ItemComparisonReport | null;
    headToHead: HeadToHeadComparison | null;
  }>(() => {
    if (!hasDualCompare || !primaryReport || !secondaryReport) {
      return { equippedReport: null, candidateReport: null, headToHead: null };
    }
    const secIsEquipped = secondaryReport.parsed.isEquipped || !primaryReport.parsed.isEquipped;
    const eq = secIsEquipped ? secondaryReport : primaryReport;
    const cand = secIsEquipped ? primaryReport : secondaryReport;
    return {
      equippedReport: eq,
      candidateReport: cand,
      headToHead: compareHeadToHead(eq, cand, lang),
    };
  }, [hasDualCompare, primaryReport, secondaryReport, lang]);

  const activeSide: 'primary' | 'secondary' =
    hasDualCompare && inspectSide === 'secondary' ? 'secondary' : 'primary';
  const report = activeSide === 'secondary' && secondaryReport ? secondaryReport : primaryReport;

  const activeVariant = build.variants[variantIdx] || build.variants[0];
  const allVariantSlots = activeVariant ? [...activeVariant.gear, ...activeVariant.talisman] : [];

  const isBusy = capturing || analyzingLocal;
  const currentHotkey = scannerStatus?.hotkey || 'F8';
  const hotkeyEnabled = scannerStatus?.hotkeyEnabled ?? true;

  // Interactive manual crop handlers
  const handleCropMouseDown = (e: React.MouseEvent) => {
    const img = cropImgRef.current;
    if (!img) return;
    const r = img.getBoundingClientRect();
    const nx = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width));
    const ny = Math.max(0, Math.min(1, (e.clientY - r.top) / r.height));
    setDragBox({ x0: nx, y0: ny, x1: nx, y1: ny });
  };

  const handleCropMouseMove = (e: React.MouseEvent) => {
    if (!dragBox || !cropImgRef.current) return;
    const r = cropImgRef.current.getBoundingClientRect();
    const nx = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width));
    const ny = Math.max(0, Math.min(1, (e.clientY - r.top) / r.height));
    setDragBox((prev) => (prev ? { ...prev, x1: nx, y1: ny } : null));
  };

  const handleCropMouseUp = () => {
    if (!dragBox || !activeEntry?.capture.fullPreviewDataUrl) return;
    const x = Math.min(dragBox.x0, dragBox.x1);
    const y = Math.min(dragBox.y0, dragBox.y1);
    const width = Math.abs(dragBox.x1 - dragBox.x0);
    const height = Math.abs(dragBox.y1 - dragBox.y0);
    setDragBox(null);
    if (width >= 0.04 && height >= 0.04) {
      setCropModalOpen(false);
      void handleAnalyzeDataUrl(
        activeEntry.capture.fullPreviewDataUrl,
        { x, y, width, height },
        activeEntry.capture.captureId
      );
    }
  };

  const verdictMeta = report ? getVerdictMeta(report, lang) : null;
  const orderedSteps = useMemo(() => {
    if (!report) return [];
    const priority: Record<CraftActionStep['status'], number> = {
      blocked: 0,
      todo: 1,
      warn: 2,
      done: 3,
    };
    return [...report.actionSteps].sort((a, b) => priority[a.status] - priority[b.status]);
  }, [report]);
  const bestOtherVariant = useMemo(() => {
    if (!report) return null;
    const others = report.variantSummaries.filter((v) => v.variantIdx !== variantIdx);
    others.sort((a, b) => b.score - a.score);
    const top = others[0];
    if (top && top.score >= 65 && top.score > report.score + 8) return top;
    return null;
  }, [report, variantIdx]);

  return (
    <div className="scanner-shell">
      {/* Top Control & Hotkey Bar */}
      <div className="section-card scanner-control-card">
        <div className="scanner-header-row">
          <div>
            <div className="section-title" style={{ marginBottom: 4 }}>
              <Camera size={16} />{' '}
              {tr(lang, 'Analizador y Comparador de Objetos', 'Item Scanner & Build Comparator')}
            </div>
            <div className="scanner-safety-note">
              <ShieldCheck size={13} color="#4ade80" />
              <span>
                {tr(
                  lang,
                  'OCR 100% local de Windows · Captura puntual bajo demanda · Sin overlays ni interacción con el cliente del juego',
                  '100% local Windows OCR · On-demand single frame capture · No overlays or game client interaction'
                )}
              </span>
            </div>
          </div>

          <div className="scanner-actions-group">
            <button
              type="button"
              className="btn btn-gold"
              disabled={isBusy || countdown !== null}
              onClick={onCaptureNow}
              title={tr(lang, 'Capturar ahora el monitor bajo el cursor', 'Capture display under cursor now')}
            >
              {isBusy ? <Loader2 size={14} className="spin" /> : <Camera size={14} />}
              {isBusy
                ? tr(lang, 'Analizando...', 'Scanning...')
                : tr(lang, 'Capturar ahora', 'Capture now')}
            </button>

            <button
              type="button"
              className="btn"
              disabled={isBusy || countdown !== null}
              onClick={() => setCountdown(3)}
              title={tr(
                lang,
                'Ideal para 1 monitor: te da 3 segundos para volver a Diablo IV y poner el ratón sobre el objeto',
                'Ideal for 1 monitor: gives you 3 seconds to hover an item in Diablo IV before capturing'
              )}
            >
              <Timer size={14} />
              {countdown !== null
                ? tr(lang, `Capturando en ${countdown}s...`, `Capturing in ${countdown}s...`)
                : tr(lang, 'Capturar en 3s', 'Capture in 3s')}
            </button>
          </div>
        </div>

        {/* Configurable Global Hotkey Bar */}
        <div className="scanner-hotkey-bar">
          <div className="scanner-hotkey-left">
            <Keyboard size={15} color="#e0a94c" />
            <span className="scanner-hotkey-label">
              {tr(lang, 'Tecla rápida de captura:', 'Capture hotkey:')}
            </span>

            {recordingHotkey ? (
              <span className="hotkey-recording-pill">
                <Sparkles size={12} />{' '}
                {tr(
                  lang,
                  'Pulsa cualquier tecla, combo o botón del ratón... (Esc cancelar)',
                  'Press any key, combo, or mouse button... (Esc cancel)'
                )}
              </span>
            ) : (
              <kbd className="hotkey-kbd">{formatAcceleratorLabel(currentHotkey, lang)}</kbd>
            )}

            <button
              type="button"
              data-hotkey-cancel={recordingHotkey ? '1' : undefined}
              className={`step-pill ${recordingHotkey ? 'active' : ''}`}
              onClick={() => {
                setRecordingHotkey((v) => !v);
                setHotkeyRecordHint(null);
              }}
            >
              {recordingHotkey
                ? tr(lang, 'Cancelar', 'Cancel')
                : tr(lang, 'Cambiar tecla / botón', 'Change key / button')}
            </button>

            <button
              type="button"
              className={`toggle-chip ${hotkeyEnabled ? 'active' : ''}`}
              style={{ padding: '4px 9px', fontSize: 11.5 }}
              onClick={() => void onToggleHotkeyEnabled(!hotkeyEnabled)}
            >
              {hotkeyEnabled
                ? tr(lang, 'Atajo global: ON', 'Global hotkey: ON')
                : tr(lang, 'Atajo global: OFF', 'Global hotkey: OFF')}
            </button>
          </div>

          <div className="scanner-hotkey-right">
            <span className="scanner-presets-label">{tr(lang, 'Rápidas:', 'Presets:')}</span>
            {HOTKEY_PRESETS.map((preset) => (
              <button
                key={preset}
                type="button"
                className={`hotkey-preset-btn ${currentHotkey === preset ? 'active' : ''}`}
                onClick={() => {
                  setRecordingHotkey(false);
                  setHotkeyRecordHint(null);
                  void onChangeHotkey(preset);
                }}
              >
                {formatAcceleratorLabel(preset, lang)}
              </button>
            ))}
          </div>
        </div>

        {(hotkeyRecordHint || scannerStatus?.hotkeyError) && (
          <div className="scanner-warning-line">
            <AlertTriangle size={13} color="#fbbf24" />
            <span>{hotkeyRecordHint || scannerStatus?.hotkeyError}</span>
          </div>
        )}
      </div>

      {/* Scan History Strip */}
      {history.length > 1 && (
        <div className="scanner-history-strip">
          <span className="scanner-history-label">
            <History size={12} /> {tr(lang, 'Recientes:', 'Recent:')}
          </span>
          {history.map((entry, idx) => {
            const parsedName = parseOcrTooltipText(entry.editedText).name;
            const firstLine = (parsedName || entry.editedText.split('\n')[0] || `#${history.length - idx}`).slice(0, 26);
            return (
              <button
                key={entry.id}
                type="button"
                className={`step-pill ${entry.id === activeEntry?.id ? 'active' : ''}`}
                onClick={() => setActiveEntryId(entry.id)}
              >
                {firstLine}
              </button>
            );
          })}
        </div>
      )}

      {/* Main Content Area */}
      {!activeEntry ? (
        <div className="section-card scanner-empty-card">
          <Camera size={36} color="#e0a94c" />
          <div className="scanner-empty-title">
            {tr(
              lang,
              `Pon el ratón sobre un objeto en Diablo IV y pulsa ${formatAcceleratorLabel(currentHotkey)}`,
              `Hover an item in Diablo IV and press ${formatAcceleratorLabel(currentHotkey)}`
            )}
          </div>
          <div className="scanner-empty-sub">
            {tr(
              lang,
              'Sanctuary Codex capturará el recuadro del objeto, leerá sus estadísticas con Windows OCR en ~200 ms y lo comparará automáticamente con tu build activa (afijos, prioridad de Maximización ↑, reencantamiento en el Ocultista, Templados y Aspecto).',
              'Sanctuary Codex will capture the item tooltip, read its stats locally with Windows OCR in ~200 ms, and compare it against your active build (affixes, Masterworking ↑ priority, Occultist reroll advice, Tempers, and Aspect).'
            )}
          </div>

          <div className="scanner-tips-grid">
            <div className="scanner-tip-box">
              <strong>1. {tr(lang, 'Dos monitores', 'Dual monitors')}</strong>
              <span>
                {tr(
                  lang,
                  `Pasa el ratón sobre el objeto en el juego y pulsa ${formatAcceleratorLabel(currentHotkey)} — el resultado aparece al instante aquí sin perder el foco.`,
                  `Hover the item in-game and press ${formatAcceleratorLabel(currentHotkey)} — the verdict appears here instantly.`
                )}
              </span>
            </div>
            <div className="scanner-tip-box">
              <strong>2. {tr(lang, 'Un solo monitor', 'Single monitor')}</strong>
              <span>
                {tr(
                  lang,
                  'Pulsa "Capturar en 3s", vuelve a la ventana del juego sobre el objeto o usa Ventana sin bordes y revisa el veredicto al volver.',
                  'Click "Capture in 3s", switch to your game hovering the item, and review the full verdict right after.'
                )}
              </span>
            </div>
            <div className="scanner-tip-box">
              <strong>3. {tr(lang, 'Recorte manual rápido', 'Quick manual crop')}</strong>
              <span>
                {tr(
                  lang,
                  'Si el juego muestra 2 objetos comparados, pulsa "Ajustar recorte" y arrastra sobre el objeto exacto que quieres evaluar.',
                  'If the game shows 2 side-by-side tooltips, click "Adjust crop" and drag around the exact tooltip.'
                )}
              </span>
            </div>
          </div>
        </div>
      ) : (
        <div className="scanner-results-layout">
          {/* Left Column: Preview + Crop + Editable OCR */}
          <div className="section-card scanner-preview-col">
            <div className="section-header-row" style={{ marginBottom: 10 }}>
              <div className="section-title" style={{ marginBottom: 0, fontSize: 14 }}>
                <Camera size={14} /> {tr(lang, 'Captura analizada', 'Scanned Capture')}
                {activeEntry.capture.ocrMs > 0 && (
                  <span className="meta-badge" style={{ fontSize: 10.5, marginLeft: 4 }}>
                    {activeEntry.capture.ocrMs} ms · {activeEntry.capture.ocrLang || 'OCR'}
                  </span>
                )}
              </div>
              <div style={{ display: 'flex', gap: 6 }}>
                {activeEntry.capture.fullPreviewDataUrl && (
                  <button
                    type="button"
                    className="step-pill"
                    onClick={() => setCropModalOpen(true)}
                    title={tr(lang, 'Seleccionar manualmente el recuadro del objeto', 'Manually select tooltip area')}
                  >
                    <Crop size={12} /> {tr(lang, 'Ajustar recorte', 'Adjust crop')}
                  </button>
                )}
                <button
                  type="button"
                  className={`step-pill ${showRawEditor ? 'active' : ''}`}
                  onClick={() => setShowRawEditor((v) => !v)}
                  title={tr(lang, 'Editar texto OCR si alguna palabra salió mal', 'Edit OCR text to fix any typo')}
                >
                  <Edit3 size={12} /> {tr(lang, 'Texto OCR', 'OCR Text')}
                </button>
              </div>
            </div>

            {activeEntry.capture.error && !activeEntry.editedText.trim() && (
              <div className="scanner-warning-line" style={{ marginBottom: 10 }}>
                <AlertTriangle size={14} color="#f87171" />
                <span>{activeEntry.capture.error}</span>
              </div>
            )}

            {hasDualCompare && (
              <div className="scanner-dual-toggle-row">
                <button
                  type="button"
                  className={`step-pill ${activeSide === 'primary' ? 'active' : ''}`}
                  onClick={() => setInspectSide('primary')}
                >
                  {primaryReport?.parsed.isEquipped
                    ? tr(lang, 'Equipado', 'Equipped')
                    : tr(lang, 'Bolsa (Nuevo)', 'Bag (New)')}
                </button>
                <button
                  type="button"
                  className={`step-pill ${activeSide === 'secondary' ? 'active' : ''}`}
                  onClick={() => setInspectSide('secondary')}
                >
                  {secondaryReport?.parsed.isEquipped
                    ? tr(lang, 'Equipado', 'Equipped')
                    : tr(lang, 'Comparado', 'Compared')}
                </button>
              </div>
            )}

            {(activeSide === 'secondary'
              ? activeEntry.capture.secondaryCapture?.croppedPreviewDataUrl
              : activeEntry.capture.croppedPreviewDataUrl) && (
              <div className="scanner-img-frame">
                <img
                  src={
                    activeSide === 'secondary'
                      ? activeEntry.capture.secondaryCapture!.croppedPreviewDataUrl
                      : activeEntry.capture.croppedPreviewDataUrl
                  }
                  alt="Scanned tooltip"
                  className="scanner-cropped-img"
                />
              </div>
            )}

            {showRawEditor && (
              <div style={{ marginTop: 10 }}>
                <div style={{ fontSize: 11.5, color: '#a8a2b5', marginBottom: 5 }}>
                  {tr(
                    lang,
                    'Texto leído (puedes corregirlo y la comparación se actualiza al instante):',
                    'Detected text (edit freely to re-evaluate immediately):'
                  )}
                </div>
                <textarea
                  className="scanner-raw-textarea"
                  rows={10}
                  value={activeSide === 'secondary' ? activeEntry.secondaryEditedText || '' : activeEntry.editedText}
                  onChange={(e) =>
                    activeSide === 'secondary'
                      ? updateActiveEntry({ secondaryEditedText: e.target.value })
                      : updateActiveEntry({ editedText: e.target.value })
                  }
                />
              </div>
            )}
          </div>

          {/* Right Column: Smart Build Comparison Verdict */}
          <div className="scanner-verdict-col">
            {/* Head-to-Head Compare Mode Banner (Equipped vs Bag Item) */}
            {headToHead && equippedReport && candidateReport && (
              <div className={`section-card scanner-h2h-card winner-${headToHead.winner}`}>
                <div className="scanner-h2h-header">
                  <div className="scanner-h2h-title-row">
                    <Swords size={16} color={headToHead.winner === 'candidate' ? '#4ade80' : '#fde047'} />
                    <span className="scanner-h2h-tag">
                      {tr(lang, 'COMPARADOR EQUIPADO VS BOLSA', 'EQUIPPED VS BAG COMPARE')}
                    </span>
                  </div>
                  <div className="scanner-h2h-headline">{headToHead.headline}</div>
                  <div className="scanner-h2h-summary">{headToHead.summary}</div>
                </div>

                <div className="scanner-h2h-sides">
                  <button
                    type="button"
                    className={`scanner-h2h-side ${
                      report === equippedReport ? 'selected' : ''
                    } ${headToHead.winner === 'equipped' || headToHead.winner === 'tie' ? 'is-winner' : ''}`}
                    onClick={() => setInspectSide(equippedReport === primaryReport ? 'primary' : 'secondary')}
                  >
                    <div className="scanner-h2h-side-head">
                      <span className="scanner-h2h-role">{tr(lang, 'EQUIPADO', 'EQUIPPED')}</span>
                      <span className="scanner-h2h-pot">
                        {tr(lang, 'Potencial:', 'Potential:')} <strong>{headToHead.equippedPotential}%</strong>
                      </span>
                    </div>
                    <div className="scanner-h2h-side-name">
                      {equippedReport.parsed.name || equippedReport.targetItem?.slotName}
                    </div>
                    <div className="scanner-h2h-side-meta">
                      <span>
                        {equippedReport.matchedCoreCount}/{equippedReport.totalCoreCount}
                        {headToHead.equippedPotentialCore > equippedReport.matchedCoreCount
                          ? ` → ${headToHead.equippedPotentialCore}/${headToHead.totalCore}`
                          : ''}{' '}
                        {tr(lang, 'clave', 'core')}
                      </span>
                      {equippedReport.parsed.itemPower && (
                        <span>· {equippedReport.parsed.itemPower} IP</span>
                      )}
                      {headToHead.equippedBaseRollPct !== null && (
                        <span>
                          · {tr(lang, 'Base:', 'Base:')} {headToHead.equippedBaseRollPct}%
                        </span>
                      )}
                      {equippedReport.parsed.greaterAffixCount > 0 && (
                        <span style={{ color: '#fde047', fontWeight: 700 }}>
                          · {'★'.repeat(Math.min(4, equippedReport.parsed.greaterAffixCount))} {equippedReport.parsed.greaterAffixCount} GA
                        </span>
                      )}
                      {equippedReport.parsed.quality && (
                        <span>
                          · {tr(lang, 'Cal.', 'Qual.')} {equippedReport.parsed.quality}
                        </span>
                      )}
                    </div>
                  </button>

                  <button
                    type="button"
                    className={`scanner-h2h-side ${
                      report === candidateReport ? 'selected' : ''
                    } ${headToHead.winner === 'candidate' ? 'is-winner' : ''}`}
                    onClick={() => setInspectSide(candidateReport === primaryReport ? 'primary' : 'secondary')}
                  >
                    <div className="scanner-h2h-side-head">
                      <span className="scanner-h2h-role bag">{tr(lang, 'BOLSA (NUEVO)', 'BAG (NEW)')}</span>
                      <span className="scanner-h2h-pot">
                        {tr(lang, 'Potencial:', 'Potential:')} <strong>{headToHead.candidatePotential}%</strong>
                      </span>
                    </div>
                    <div className="scanner-h2h-side-name">
                      {candidateReport.parsed.name || candidateReport.targetItem?.slotName}
                    </div>
                    <div className="scanner-h2h-side-meta">
                      <span>
                        {candidateReport.matchedCoreCount}/{candidateReport.totalCoreCount}
                        {headToHead.candidatePotentialCore > candidateReport.matchedCoreCount
                          ? ` → ${headToHead.candidatePotentialCore}/${headToHead.totalCore}`
                          : ''}{' '}
                        {tr(lang, 'clave', 'core')}
                      </span>
                      {candidateReport.parsed.itemPower && (
                        <span>· {candidateReport.parsed.itemPower} IP</span>
                      )}
                      {headToHead.candidateBaseRollPct !== null && (
                        <span>
                          · {tr(lang, 'Base:', 'Base:')} {headToHead.candidateBaseRollPct}%
                        </span>
                      )}
                      {candidateReport.parsed.greaterAffixCount > 0 && (
                        <span style={{ color: '#fde047', fontWeight: 700 }}>
                          · {'★'.repeat(Math.min(4, candidateReport.parsed.greaterAffixCount))} {candidateReport.parsed.greaterAffixCount} GA
                        </span>
                      )}
                      {candidateReport.parsed.quality && (
                        <span>
                          · {tr(lang, 'Cal.', 'Qual.')} {candidateReport.parsed.quality}
                        </span>
                      )}
                    </div>
                  </button>
                </div>

                {headToHead.statDiffs.length > 0 && (
                  <div className="scanner-h2h-diffs">
                    {headToHead.statDiffs.map((sd, i) => (
                      <div key={i} className={`scanner-h2h-diff-pill better-${sd.better}`}>
                        <span className="h2h-stat-name">{sd.statName}:</span>
                        <span className="h2h-stat-val eq">{sd.equippedText}</span>
                        <span className="h2h-stat-arrow">→</span>
                        <span className="h2h-stat-val cand">{sd.candidateText}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
            {!report || !report.targetItem ? (
              <div className="section-card">
                <div style={{ fontSize: 14, fontWeight: 700, color: '#fde68a', marginBottom: 6 }}>
                  {tr(
                    lang,
                    'No se pudo detectar texto claro del objeto.',
                    'Could not read clear item text.'
                  )}
                </div>
                <div style={{ fontSize: 12.5, color: '#a8a2b5' }}>
                  {tr(
                    lang,
                    'Prueba a pulsar "Ajustar recorte" arriba a la izquierda y dibuja un rectángulo exacto sobre el tooltip del objeto, o asegúrate de que Diablo IV esté en modo Ventana sin bordes.',
                    'Try clicking "Adjust crop" on the left and dragging directly around the item tooltip, or make sure Diablo IV runs in Windowed Fullscreen.'
                  )}
                </div>
              </div>
            ) : (
              <>
                {/* Verdict Hero Card */}
                <div
                  className={`section-card scanner-verdict-card verdict-${report.verdict}`}
                  style={{ borderColor: verdictMeta?.color }}
                >
                  <div className="scanner-verdict-top">
                    <div
                      className="scanner-score-ring"
                      style={{ borderColor: verdictMeta?.color, color: verdictMeta?.color }}
                    >
                      <span className="scanner-score-num">{report.score}%</span>
                      <span className="scanner-score-lbl">{tr(lang, 'Encaje', 'Match')}</span>
                    </div>

                    <div style={{ flex: 1, minWidth: 220 }}>
                      <div className="scanner-verdict-badge" style={{ background: verdictMeta?.bg, color: verdictMeta?.color }}>
                        {verdictMeta?.icon}
                        <span>{verdictMeta?.actionHeadline}</span>
                      </div>
                      <div className="scanner-verdict-subline">{verdictMeta?.subline}</div>
                      <div className="scanner-detected-name">
                        {report.parsed.name || report.targetItem.slotName}
                      </div>
                      <div className="scanner-meta-chips">
                        {report.parsed.itemPower && (
                          <span className="scanner-meta-chip gold">
                            {report.parsed.itemPower} IP{report.parsed.isAncestral ? ' · Ancestral' : ''}
                          </span>
                        )}
                        {report.parsed.isHoradric && (
                          <span
                            className="scanner-meta-chip horadric"
                            title={tr(
                              lang,
                              'Objeto Horádrico con afijo especial de temporada',
                              'Horadric item with special seasonal affix'
                            )}
                          >
                            ✦ {tr(lang, 'Horádrico', 'Horadric')}
                          </span>
                        )}
                        {report.parsed.greaterAffixCount > 0 && (
                          <span
                            className="scanner-meta-chip roll-perfect"
                            title={tr(
                              lang,
                              'Afijos Superiores con estrella (★): roll máximo +50% garantizado',
                              'Greater Affixes (★): guaranteed +50% max roll'
                            )}
                          >
                            {'★'.repeat(Math.min(4, report.parsed.greaterAffixCount))}{' '}
                            {report.parsed.greaterAffixCount}{' '}
                            {report.parsed.greaterAffixCount > 1
                              ? tr(lang, 'Superiores (GA)', 'Greater Affixes')
                              : tr(lang, 'Superior (GA)', 'Greater Affix')}
                          </span>
                        )}
                        {report.parsed.quality && (
                          <span
                            className="scanner-meta-chip mw"
                            title={tr(
                              lang,
                              `Rolls ajustados automáticamente a +${report.parsed.quality}% por Calidad`,
                              `Roll percentages automatically adjusted for +${report.parsed.quality}% Quality`
                            )}
                          >
                            ✦ {tr(lang, 'Calidad', 'Quality')} {report.parsed.quality} (+{report.parsed.quality}%)
                          </span>
                        )}
                        {!report.parsed.quality && report.parsed.masterworkRank && (
                          <span className="scanner-meta-chip mw">
                            ↑ {tr(lang, 'Maximización', 'Masterwork')} {report.parsed.masterworkRank}/12
                          </span>
                        )}
                        {report.parsed.baseStatLine && (
                          <span className="scanner-meta-chip">{report.parsed.baseStatLine}</span>
                        )}
                        <span className="scanner-meta-chip ok">
                          {report.matchedCoreCount}/{report.totalCoreCount}{' '}
                          {tr(lang, 'stats clave', 'core stats')}
                        </span>
                        {report.avgRollPct !== null && (
                          <span className={`scanner-meta-chip roll-${getRollTierClass(report.avgRollPct)}`}>
                            {tr(lang, 'Rolls:', 'Rolls:')} {report.avgRollPct}%
                          </span>
                        )}
                        {report.parsed.temperCharges && (
                          <span className="scanner-meta-chip info">
                            ⚒ {tr(lang, 'Templados:', 'Tempers:')} {report.parsed.temperCharges}
                          </span>
                        )}
                        {report.parsed.emptySockets > 0 && (
                          <span className="scanner-meta-chip warn">
                            💎 {report.parsed.emptySockets}{' '}
                            {report.parsed.emptySockets > 1
                              ? tr(lang, 'huecos vacíos', 'empty sockets')
                              : tr(lang, 'hueco vacío', 'empty socket')}
                          </span>
                        )}
                        {report.parsed.isTruncatedByGameScroll && (
                          <span
                            className="scanner-meta-chip warn"
                            title={tr(
                              lang,
                              'Diablo IV ocultó la parte inferior de este tooltip con scroll ("Desplazar hacia abajo"). Si falta el aspecto o algún templado, quita la comparación (Shift) o haz scroll en el juego.',
                              'Diablo IV hid the bottom of this tooltip behind "Scroll down". Release Shift or scroll in-game if Aspect/Temper is cut off.'
                            )}
                          >
                            ⚠ {tr(lang, 'Tooltip con scroll en D4', 'D4 tooltip scrolled')}
                          </span>
                        )}
                      </div>
                      <div className="scanner-compare-target">
                        {tr(lang, 'Comparado contra:', 'Compared against:')}{' '}
                        <strong>{report.targetItem.slotName}</strong> ·{' '}
                        <span className={`rarity-${report.targetItem.rarity}`} style={{ fontWeight: 700 }}>
                          {report.targetItem.name}
                        </span>{' '}
                        ({activeVariant?.name})
                      </div>
                    </div>

                    {/* Direct Obtained / Maxed quick actions */}
                    <div className="scanner-mark-actions">
                      {(() => {
                        const curSt = getGearStatus(report.targetItem);
                        return (
                          <>
                            <button
                              type="button"
                              className={`gear-st-btn obtained ${curSt === 'obtained' ? 'active' : ''}`}
                              style={{ padding: '6px 11px', fontSize: 12 }}
                              onClick={() =>
                                onMarkGearStatus(
                                  report.targetItem!,
                                  curSt === 'obtained' ? 'pending' : 'obtained'
                                )
                              }
                            >
                              <Check size={13} /> {tr(lang, 'Obtenido', 'Obtained')}
                            </button>
                            <button
                              type="button"
                              className={`gear-st-btn maxed ${curSt === 'maxed' ? 'active' : ''}`}
                              style={{ padding: '6px 11px', fontSize: 12 }}
                              onClick={() =>
                                onMarkGearStatus(
                                  report.targetItem!,
                                  curSt === 'maxed' ? 'pending' : 'maxed'
                                )
                              }
                            >
                              <Crown size={13} /> {tr(lang, 'Maxeado', 'Maxed')}
                            </button>
                          </>
                        );
                      })()}
                    </div>
                  </div>

                  {/* Slot selector & cross-variant summary */}
                  <div className="scanner-selectors-row">
                    <div className="scanner-slot-picker">
                      <span className="board-selector-label">{tr(lang, 'Ranura:', 'Slot:')}</span>
                      <select
                        className="farm-select"
                        style={{ minWidth: 160, padding: '5px 9px', fontSize: 12 }}
                        value={report.targetItem.slotId}
                        onChange={(e) => updateActiveEntry({ forcedSlotId: e.target.value })}
                      >
                        {allVariantSlots.map((slot) => (
                          <option key={slot.slotId} value={slot.slotId}>
                            {slot.slotName} — {slot.name}
                          </option>
                        ))}
                      </select>
                    </div>

                    {report.variantSummaries.length > 1 && (
                      <div className="scanner-variant-scores">
                        <span className="board-selector-label">{tr(lang, 'Variantes:', 'Variants:')}</span>
                        {report.variantSummaries.map((vs) => {
                          const isUniq = vs.targetRarity === 'unique' || vs.targetRarity === 'mythic';
                          return (
                            <button
                              key={vs.variantIdx}
                              type="button"
                              className={`step-pill ${vs.variantIdx === variantIdx ? 'active' : ''}`}
                              onClick={() => onSelectVariant(vs.variantIdx)}
                              title={
                                isUniq
                                  ? tr(
                                      lang,
                                      `En "${vs.variantName}" esta ranura usa el ${vs.targetRarity === 'mythic' ? 'Mítico' : 'Único'}: ${vs.targetItemName}`,
                                      `In "${vs.variantName}" this slot uses ${vs.targetRarity === 'mythic' ? 'Mythic' : 'Unique'}: ${vs.targetItemName}`
                                    )
                                  : `${vs.variantName}: ${vs.targetItemName}`
                              }
                            >
                              {vs.variantName}: <strong>{vs.score}%</strong>
                              {isUniq && (
                                <span className={`scanner-var-uniq ${vs.targetRarity}`}>
                                  {vs.targetRarity === 'mythic'
                                    ? tr(lang, 'Mítico', 'Mythic')
                                    : tr(lang, 'Único', 'Unique')}
                                </span>
                              )}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  {bestOtherVariant && (
                    <div className="scanner-other-variant-banner">
                      <Sparkles size={14} color="#fde047" />
                      <span>
                        {tr(
                          lang,
                          `¡Atención! Esta pieza encaja mejor en "${bestOtherVariant.variantName}" (${bestOtherVariant.score}%).`,
                          `Heads up! This item fits "${bestOtherVariant.variantName}" even better (${bestOtherVariant.score}%).`
                        )}
                      </span>
                      <button
                        type="button"
                        className="step-pill active"
                        onClick={() => onSelectVariant(bestOtherVariant.variantIdx)}
                      >
                        {tr(lang, 'Ver esa variante', 'Switch variant')}
                      </button>
                    </div>
                  )}
                </div>

                {/* Step-by-step Action Plan ("What should I do now?") */}
                {orderedSteps.length > 0 && (
                  <div className="section-card scanner-guidance-card">
                    <div className="section-title" style={{ marginBottom: 10 }}>
                      <ArrowRightCircle size={15} />{' '}
                      {tr(lang, 'Qué hacer ahora (Plan paso a paso)', 'What to Do Now (Step-by-Step Plan)')}
                    </div>

                    <div className="scanner-steps-list">
                      {orderedSteps.map((step) => {
                        const statusLabel =
                          step.status === 'done'
                            ? tr(lang, 'LISTO', 'DONE')
                            : step.status === 'todo'
                              ? tr(lang, 'HACER', 'TODO')
                              : step.status === 'warn'
                                ? tr(lang, 'REVISAR', 'CHECK')
                                : tr(lang, 'BLOQUEADO', 'REQUIRED');
                        return (
                          <div key={step.id} className={`scanner-step-card status-${step.status}`}>
                            <div className="scanner-step-icon">{getStepStationIcon(step.station)}</div>
                            <div className="scanner-step-body">
                              <div className="scanner-step-head">
                                <span className={`scanner-step-badge status-${step.status}`}>{statusLabel}</span>
                                <strong className="scanner-step-title">{step.title}</strong>
                              </div>
                              <div className="scanner-step-detail">{step.detail}</div>
                              {step.extra && (
                                <div className="scanner-step-extra">
                                  <span>{step.extra}</span>
                                  {step.farmTarget && onFindFarmSource && (
                                    <button
                                      type="button"
                                      className="farm-link-chip source"
                                      onClick={() => onFindFarmSource(step.farmTarget!)}
                                    >
                                      <Crosshair size={11} /> {tr(lang, 'Ver jefe', 'View boss')}
                                    </button>
                                  )}
                                </div>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Side-by-side Affix Comparison with Roll Quality */}
                <div className="scanner-compare-grid">
                  <div className="section-card">
                    <div className="section-title" style={{ fontSize: 13.5, marginBottom: 6 }}>
                      <Shield size={14} />{' '}
                      {tr(lang, 'Estadísticas de tu objeto y calidad', 'Your Item Stats & Roll Quality')} (
                      {report.analyzedAffixes.length})
                    </div>
                    <div className="scanner-tag-legend">
                      <span className="legend-bis">✓ {tr(lang, 'CLAVE', 'CORE')}</span>{' '}
                      {tr(lang, 'la pide tu build', 'needed')} ·{' '}
                      <span className="legend-mw">↑ {tr(lang, 'MAXIMIZAR', 'MASTERWORK')}</span>{' '}
                      {tr(lang, 'prioridad Herrero', 'MW priority')} ·{' '}
                      <span className="legend-temp">⚒ {tr(lang, 'TEMPLADO', 'TEMPER')}</span> ·{' '}
                      <span className="legend-horadric">✦ {tr(lang, 'HORÁDRICO', 'HORADRIC')}</span> ·{' '}
                      <span className="legend-extra">✕ {tr(lang, 'NO SIRVE', 'UNWANTED')}</span>{' '}
                      {tr(lang, 'sobra (cambiar en Ocultista)', 'reroll at Occultist')}
                    </div>
                    {report.analyzedAffixes.length === 0 ? (
                      <div style={{ fontSize: 12.5, color: '#706980' }}>
                        {tr(lang, 'No se detectaron líneas de afijos claras.', 'No clear affix lines detected.')}
                      </div>
                    ) : (
                      <ul className="scanner-affix-list">
                        {report.analyzedAffixes.map((aff, idx) => {
                          const rollTier = aff.roll ? getRollTierClass(aff.roll.pct) : null;
                          const tagTitle =
                            aff.matchKind === 'masterwork'
                              ? tr(lang, 'Estadística clave y prioritaria al Maximizar en el Herrero', 'Core stat with Masterworking priority')
                              : aff.matchKind === 'bis'
                                ? tr(lang, 'Estadística clave que pide tu build', 'Core stat recommended by your build')
                                : aff.matchKind === 'backup'
                                  ? tr(lang, 'Alternativa válida recomendada por la build', 'Valid backup stat for this build')
                                  : aff.matchKind === 'tempered'
                                    ? tr(lang, 'Afijo de Templado correcto para esta build', 'Recommended Tempered affix')
                                    : aff.matchKind === 'horadric'
                                      ? tr(lang, 'Afijo Horádrico especial de temporada', 'Special seasonal Horadric affix')
                                      : tr(lang, 'No la usa tu build: ideal para cambiarla en el Ocultista', 'Not used by your build: reroll at Occultist');
                          return (
                            <li key={idx} className={`scanner-affix-row kind-${aff.matchKind}`}>
                              <span className="scanner-affix-tag" title={tagTitle}>
                                {aff.matchKind === 'masterwork' && tr(lang, '↑ MAXIMIZAR', '↑ MASTERWORK')}
                                {aff.matchKind === 'bis' && tr(lang, '✓ CLAVE', '✓ CORE')}
                                {aff.matchKind === 'backup' && tr(lang, '≈ OPCIONAL', '≈ ALT')}
                                {aff.matchKind === 'tempered' && tr(lang, '⚒ TEMPLADO', '⚒ TEMPER')}
                                {aff.matchKind === 'horadric' && tr(lang, '✦ HORÁDRICO', '✦ HORADRIC')}
                                {aff.matchKind === 'extra' && tr(lang, '✕ NO SIRVE', '✕ UNWANTED')}
                              </span>
                              <div className="scanner-affix-main">
                                <span className="scanner-affix-text">{aff.cleanText}</span>
                                {aff.roll && rollTier && (
                                  <div className="scanner-roll-row">
                                    <div className="scanner-roll-track">
                                      <div
                                        className={`scanner-roll-fill tier-${rollTier}`}
                                        style={{ width: `${Math.max(8, aff.roll.pct)}%` }}
                                      />
                                    </div>
                                    <span className={`scanner-roll-pill tier-${rollTier}`}>
                                      {aff.roll.pct}%{aff.roll.pct >= 98 ? ' ★' : ''}
                                    </span>
                                    {aff.roll.isMasterworkCrit && (
                                      <span className="scanner-roll-tag mw" title={tr(lang, 'Crítico de Maximización (+50%)', 'Masterworking Crit (+50%)')}>
                                        ↑ MW
                                      </span>
                                    )}
                                    {aff.roll.isGreaterAffix && (
                                      <span className="scanner-roll-tag ga" title={tr(lang, 'Afijo Superior (GA)', 'Greater Affix (GA)')}>
                                        ★ GA
                                      </span>
                                    )}
                                    {aff.roll.adjustedForQuality && (
                                      <span className="scanner-roll-adjusted">
                                        {tr(lang, 'rango real', 'scaled')} [{aff.roll.scaledMin}–{aff.roll.scaledMax}]
                                      </span>
                                    )}
                                  </div>
                                )}
                              </div>
                            </li>
                          );
                        })}
                      </ul>
                    )}
                  </div>

                  <div className="section-card">
                    <div className="section-title" style={{ fontSize: 13.5 }}>
                      <Trophy size={14} />{' '}
                      {tr(lang, 'Objetivo de la Build', 'Build Target')} ({report.targetItem.slotName})
                    </div>

                    <ul className="scanner-affix-list">
                      {report.targetItem.explicits.map((aff, idx) => {
                        const missing = report.missingExplicits.includes(aff);
                        const isMw = (aff.masterworkCrits || 0) > 0;
                        return (
                          <li
                            key={`t-ex-${idx}`}
                            className={`scanner-affix-row ${missing ? 'target-missing' : 'target-hit'}`}
                          >
                            <span className="scanner-affix-tag">{missing ? '○' : '✓'}</span>
                            <span
                              className="scanner-affix-text"
                              style={isMw ? { color: '#fdba74', fontWeight: 700 } : undefined}
                            >
                              {aff.isGreater ? '★ ' : ''}
                              {aff.name || aff.text}
                              {isMw ? ' ↑' : ''}
                            </span>
                          </li>
                        );
                      })}
                      {report.matchedTempers.map((tm, idx) => (
                        <li
                          key={`t-tm-${idx}`}
                          className={`scanner-affix-row ${tm.found ? 'target-hit' : 'target-temp'}`}
                        >
                          <span className="scanner-affix-tag">{tm.found ? '✓ ⚒' : '⚒'}</span>
                          <span className="scanner-affix-text">
                            {tm.affix.name || tm.affix.text}
                            {(tm.affix.masterworkCrits || 0) > 0 ? ' ↑' : ''}
                          </span>
                        </li>
                      ))}
                      {report.targetItem.horadricAffix && (
                        <li className="scanner-affix-row kind-horadric">
                          <span className="scanner-affix-tag">✦</span>
                          <span className="scanner-affix-text">
                            {report.targetItem.horadricAffix.name || report.targetItem.horadricAffix.text}
                            {(report.targetItem.horadricAffix.masterworkCrits || 0) > 0 ? ' ↑' : ''}
                          </span>
                        </li>
                      )}
                    </ul>

                    {report.recommendedSockets.length > 0 && (
                      <div className="scanner-target-sockets">
                        <span className="scanner-target-sockets-lbl">
                          <Gem size={12} /> {tr(lang, 'Engarces recomendados:', 'Recommended sockets:')}
                        </span>
                        <div className="scanner-target-sockets-list">
                          {report.recommendedSockets.map((s, i) => (
                            <span key={i} className="scanner-meta-chip">
                              {s.name}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* Interactive Manual Crop Modal */}
      {cropModalOpen && activeEntry?.capture.fullPreviewDataUrl && (
        <div className="modal-backdrop" onClick={() => setCropModalOpen(false)}>
          <div className="modal-panel scanner-crop-modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 800, fontSize: 15 }}>
                <Crop size={16} color="#e0a94c" />
                <span>
                  {tr(
                    lang,
                    'Arrastra un rectángulo sobre el tooltip del objeto que quieres analizar',
                    'Drag a rectangle over the item tooltip you want to scan'
                  )}
                </span>
              </div>
              <button className="btn btn-ghost" style={{ padding: 4 }} onClick={() => setCropModalOpen(false)}>
                <X size={16} />
              </button>
            </div>
            <div className="modal-body" style={{ padding: 12 }}>
              <div
                className="scanner-crop-stage"
                onMouseDown={handleCropMouseDown}
                onMouseMove={handleCropMouseMove}
                onMouseUp={handleCropMouseUp}
              >
                <img
                  ref={cropImgRef}
                  src={activeEntry.capture.fullPreviewDataUrl}
                  alt="Full screen capture"
                  draggable={false}
                  className="scanner-crop-full-img"
                />
                {dragBox && (
                  <div
                    className="scanner-crop-selection"
                    style={{
                      left: `${Math.min(dragBox.x0, dragBox.x1) * 100}%`,
                      top: `${Math.min(dragBox.y0, dragBox.y1) * 100}%`,
                      width: `${Math.abs(dragBox.x1 - dragBox.x0) * 100}%`,
                      height: `${Math.abs(dragBox.y1 - dragBox.y0) * 100}%`,
                    }}
                  />
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
