import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ExternalLink,
  Shield,
  Sparkles,
  Swords,
  BarChart3,
  BookOpen,
  Calendar,
  User,
  Star,
  Loader2,
  Gem,
  Compass,
  Crosshair,
  Hexagon,
  Users,
  Flame,
  LayoutGrid,
  Network,
  Check,
  Crown,
  ClipboardList,
  Plus,
  Camera,
} from 'lucide-react';
import {
  BuildDetailData,
  FarmItemStatus,
  FarmingTrackerState,
  GameLanguage,
  ResolvedGearItem,
  ResolvedParagonBoard,
  ScannerCaptureResult,
  ScannerCropRect,
  ScannerStatusInfo,
  TrackedBuildVariantMeta,
} from '../types/maxroll';
import { CLASS_COLORS } from './BuildCard';
import { InteractiveParagonBoard } from './InteractiveParagonBoard';
import { InteractiveNodeTree } from './InteractiveNodeTree';
import { formatAcceleratorLabel, ItemScannerView } from './ItemScannerView';
import {
  getGearItemStatus,
  isGearItemInFarmList,
  makeBuildItemKey,
  makeGearKey,
} from '../utils/farmingTracker';
import { getClassLabel, tr } from '../i18n/ui';

interface BuildDetailViewProps {
  buildNameFallback: string;
  data: BuildDetailData | null;
  loading: boolean;
  isFavorite: boolean;
  farmingTracker: FarmingTrackerState;
  lang: GameLanguage;
  onBack: () => void;
  onToggleFavorite: (slug: string) => void;
  onOpenExternal: (url: string) => void;
  onFindFarmSource?: (itemName: string) => void;
  onSetGearStatus: (
    itemKey: string,
    legacyGearKey: string,
    status: FarmItemStatus,
    buildMeta: Omit<TrackedBuildVariantMeta, 'updatedAt'>
  ) => void;
  onToggleBuildGearTask: (
    build: BuildDetailData,
    variantIdx: number,
    variantName: string,
    allVariantItems: ResolvedGearItem[],
    item: ResolvedGearItem
  ) => void;
  onAddPendingBuildGear: (
    build: BuildDetailData,
    variantIdx: number,
    variantName: string,
    items: ResolvedGearItem[]
  ) => void;
  onGoToFarmingList: () => void;
  scannerStatus: ScannerStatusInfo | null;
  scannerCapturing: boolean;
  latestScanCapture: ScannerCaptureResult | null;
  scanCaptureSeq: number;
  onCaptureScreenNow: () => void;
  onAnalyzeItemImage: (
    dataUrl: string,
    cropNorm?: ScannerCropRect,
    captureId?: string
  ) => Promise<ScannerCaptureResult | null>;
  onChangeScannerHotkey: (hotkey: string) => Promise<void>;
  onToggleScannerHotkeyEnabled: (enabled: boolean) => Promise<void>;
}

type DetailSection =
  | 'overview'
  | 'gear'
  | 'scanner'
  | 'paragon'
  | 'mercenary'
  | 'warplans_season'
  | 'aspects_stats'
  | 'notes';

const VALID_DETAIL_SECTIONS = new Set<DetailSection>([
  'overview',
  'gear',
  'scanner',
  'paragon',
  'mercenary',
  'warplans_season',
  'aspects_stats',
  'notes',
]);
const BUILD_VIEW_STORAGE_KEY = 'sc_build_view_v1';

interface SavedBuildViewState {
  variantIdx?: number;
  section?: DetailSection;
  warPlanIdx?: number;
  paragonStepByVariant?: Record<string, number>;
  skillStepByVariant?: Record<string, number>;
  gearView?: 'cards' | 'priority';
  paragonView?: 'interactive' | 'cards';
  skillView?: 'interactive' | 'list';
  mercView?: 'interactive' | 'list';
  warPlanView?: 'interactive' | 'list';
}

function readSavedBuildView(slug: string): SavedBuildViewState | null {
  try {
    const raw = window.localStorage.getItem(BUILD_VIEW_STORAGE_KEY);
    if (!raw) return null;
    const all = JSON.parse(raw);
    const entry = all?.[slug];
    return entry && typeof entry === 'object' ? (entry as SavedBuildViewState) : null;
  } catch {
    return null;
  }
}

function writeSavedBuildView(slug: string, state: SavedBuildViewState): void {
  try {
    const raw = window.localStorage.getItem(BUILD_VIEW_STORAGE_KEY);
    const all: Record<string, SavedBuildViewState> = raw ? JSON.parse(raw) : {};
    all[slug] = state;
    const keys = Object.keys(all);
    if (keys.length > 30) {
      for (const k of keys.slice(0, keys.length - 30)) delete all[k];
    }
    window.localStorage.setItem(BUILD_VIEW_STORAGE_KEY, JSON.stringify(all));
  } catch {
    // Ignore storage errors
  }
}

function getRarityLabel(lang: GameLanguage, rarity: ResolvedGearItem['rarity']): string {
  const map: Record<ResolvedGearItem['rarity'], [string, string]> = {
    mythic: ['Mítico Único', 'Mythic Unique'],
    unique: ['Único', 'Unique'],
    set: ['Conjunto', 'Set'],
    legendary: ['Legendario', 'Legendary'],
    rare: ['Raro', 'Rare'],
  };
  const pair = map[rarity] || map.legendary;
  return tr(lang, pair[0], pair[1]);
}

const CELL_COLORS: Record<string, { active: string; inactive: string }> = {
  start: { active: '#f5c76b', inactive: '#473a1b' },
  normal: { active: '#d6d2e0', inactive: '#262234' },
  magic: { active: '#38bdf8', inactive: '#1d3247' },
  rare: { active: '#facc15', inactive: '#3f351a' },
  legendary: { active: '#f97316', inactive: '#472617' },
  socket: { active: '#c084fc', inactive: '#3d2252' },
  gate: { active: '#f8fafc', inactive: '#333042' },
};

const ParagonMiniMap: React.FC<{ board: ResolvedParagonBoard }> = React.memo(({ board }) => {
  const w = board.gridWidth || 21;
  const step = 10;
  const size = w * step;

  return (
    <svg
      className="paragon-svg"
      viewBox={`0 0 ${size} ${size}`}
      width={180}
      height={180}
      role="img"
      aria-label={`Mapa del tablero ${board.name}`}
    >
      <rect x={0} y={0} width={size} height={size} rx={8} fill="#0c0a12" />
      {board.cells.map((c, idx) => {
        const pal = CELL_COLORS[c.kind] || CELL_COLORS.normal;
        const fill = c.active ? pal.active : pal.inactive;
        const isBig = c.kind === 'legendary' || c.kind === 'socket' || c.kind === 'rare';
        const pad = isBig ? 1.2 : 2.1;
        const rectSize = step - pad * 2;
        return (
          <rect
            key={idx}
            x={c.x * step + pad}
            y={c.y * step + pad}
            width={rectSize}
            height={rectSize}
            rx={c.kind === 'socket' ? 4 : isBig ? 2 : 1.2}
            fill={fill}
            opacity={c.active ? 1 : 0.72}
          />
        );
      })}
    </svg>
  );
});

const GearItemCard: React.FC<{
  item: ResolvedGearItem;
  farmStatus: FarmItemStatus;
  inFarmList: boolean;
  lang: GameLanguage;
  onSetStatus: (status: FarmItemStatus) => void;
  onToggleFarmList: () => void;
  onFindFarmSource?: (itemName: string) => void;
}> = React.memo(({ item, farmStatus, inFarmList, lang, onSetStatus, onToggleFarmList, onFindFarmSource }) => {
  return (
    <div className={`gear-card rarity-${item.rarity} farm-status-${farmStatus}`}>
      <div className="gear-tracker-bar">
        <div className="gear-tracker-status-group">
          <button
            type="button"
            className={`gear-st-btn obtained ${farmStatus === 'obtained' ? 'active' : ''}`}
            onClick={() => onSetStatus(farmStatus === 'obtained' ? 'pending' : 'obtained')}
            title={tr(lang, 'Marcar pieza como obtenida', 'Mark item as obtained')}
          >
            <Check size={12} />
            <span>{tr(lang, 'Obtenido', 'Obtained')}</span>
          </button>
          <button
            type="button"
            className={`gear-st-btn maxed ${farmStatus === 'maxed' ? 'active' : ''}`}
            onClick={() => onSetStatus(farmStatus === 'maxed' ? 'pending' : 'maxed')}
            title={tr(lang, 'Marcar pieza como obtenida y maxeada (GA / Maximización perfecta)', 'Mark item as obtained & maxed (GA / Masterworked)')}
          >
            <Crown size={12} />
            <span>{tr(lang, 'Maxeado', 'Maxed')}</span>
          </button>
        </div>

        <button
          type="button"
          className={`gear-list-btn ${inFarmList ? 'in-list' : ''}`}
          onClick={onToggleFarmList}
          title={
            inFarmList
              ? tr(lang, 'Quitar de tu Lista de Farmeo', 'Remove from your Farming Checklist')
              : tr(lang, 'Añadir a tu Lista de Farmeo', 'Add to your Farming Checklist')
          }
        >
          {inFarmList ? <Check size={12} /> : <Plus size={12} />}
          <span>{inFarmList ? tr(lang, 'En farmeo', 'In list') : tr(lang, 'Farmeo', 'Farm')}</span>
        </button>
      </div>

      <div className="gear-card-top">
        {item.iconUrl ? (
          <img src={item.iconUrl} alt={item.name} className="gear-icon" loading="lazy" decoding="async" />
        ) : (
          <div
            className="gear-icon"
            style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#706980' }}
          >
            <Shield size={20} />
          </div>
        )}
        <div style={{ minWidth: 0, flex: 1 }}>
          <div className="gear-slot-label">
            {item.slotName} · {getRarityLabel(lang, item.rarity)}
            {item.power > 0 ? ` · ${item.power} IP` : ''}
            {item.quality ? ` · ${tr(lang, 'Calidad', 'Quality')} ${item.quality}` : ''}
          </div>
          <div className={`gear-item-name rarity-${item.rarity}`} title={item.name}>
            {item.name}
          </div>
          {(item.baseType || item.setName) && (
            <div style={{ fontSize: 11.5, color: '#706980', marginTop: 1 }}>
              {item.baseType}
              {item.setName ? `${item.baseType ? ' · ' : ''}${tr(lang, 'Conjunto:', 'Set:')} ${item.setName}` : ''}
            </div>
          )}
        </div>
      </div>

      {item.farmSources && item.farmSources.length > 0 && (
        <button
          type="button"
          className="farm-source-btn"
          onClick={() => onFindFarmSource?.(item.name)}
          title={tr(lang, 'Ver en tabla de Jefes y Target Farming', 'View in Bosses & Target Farming table')}
        >
          <Crosshair size={12} />
          <span>
            {tr(lang, 'Farmear en:', 'Farm at:')} {item.farmSources.join(' · ')}
          </span>
        </button>
      )}

      {item.aspect && (
        <div className="gear-aspect-box">
          <div className="gear-aspect-title">{item.aspect.name}</div>
          {item.aspect.description && (
            <div className="gear-aspect-desc">{item.aspect.description}</div>
          )}
        </div>
      )}

      {item.explicits.length > 0 && (
        <ul className="affix-list">
          {item.explicits.map((aff, idx) => {
            const isMw = (aff.masterworkCrits || 0) > 0;
            return (
              <li
                key={`${aff.nid}-${idx}`}
                className={`affix-item ${aff.isGreater ? 'greater' : ''} ${isMw ? 'masterwork' : ''}`}
                title={isMw ? tr(lang, 'Afijo prioritario al Maximizar (Masterworking)', 'Priority Masterworking affix') : undefined}
              >
                <span className="affix-bullet">{isMw ? '↑' : aff.isGreater ? '★' : '◆'}</span>
                <span>
                  {aff.text}
                  {isMw && (
                    <span
                      className="mw-pill"
                      title={tr(
                        lang,
                        `Maximización prioritaria (crítico ×${aff.masterworkCrits})`,
                        `Masterworking priority (crit ×${aff.masterworkCrits})`
                      )}
                    >
                      ↑ {tr(lang, 'Maximizar', 'Masterwork')}
                      {(aff.masterworkCrits || 0) > 1 ? ` ×${aff.masterworkCrits}` : ''}
                    </span>
                  )}
                </span>
              </li>
            );
          })}
        </ul>
      )}

      {item.tempered.length > 0 && (
        <ul className="affix-list" style={{ paddingTop: 4, borderTop: '1px dashed rgba(56,189,248,0.2)' }}>
          {item.tempered.map((aff, idx) => {
            const isMw = (aff.masterworkCrits || 0) > 0;
            return (
              <li
                key={`temp-${aff.nid}-${idx}`}
                className={`affix-item tempered ${isMw ? 'masterwork' : ''}`}
                title={
                  isMw
                    ? tr(lang, 'Afijo templado prioritario al Maximizar (Masterworking)', 'Priority Masterworking tempered affix')
                    : tr(lang, 'Afijo templado', 'Tempered affix')
                }
              >
                <span className="affix-bullet">{isMw ? '⚒' : aff.isGreater ? '★' : '⚒'}</span>
                <span>
                  <strong style={{ color: isMw ? '#fb923c' : '#7dd3fc', fontWeight: 700 }}>
                    {tr(lang, 'Templado: ', 'Tempered: ')}
                  </strong>
                  {aff.text}
                  {isMw && (
                    <span
                      className="mw-pill"
                      title={tr(
                        lang,
                        `Maximización prioritaria (crítico ×${aff.masterworkCrits})`,
                        `Masterworking priority (crit ×${aff.masterworkCrits})`
                      )}
                    >
                      ↑ {tr(lang, 'Maximizar', 'Masterwork')}
                      {(aff.masterworkCrits || 0) > 1 ? ` ×${aff.masterworkCrits}` : ''}
                    </span>
                  )}
                </span>
              </li>
            );
          })}
        </ul>
      )}

      {item.horadricAffix && (
        <div className={`gear-horadric-box ${(item.horadricAffix.masterworkCrits || 0) > 0 ? 'masterwork' : ''}`}>
          <div className="gear-horadric-label">
            ✦ {tr(lang, 'Afijo Horádrico', 'Horadric Affix')}
            {(item.horadricAffix.masterworkCrits || 0) > 0 && (
              <span className="mw-pill">
                ↑ {tr(lang, 'Maximizar', 'Masterwork')}
                {(item.horadricAffix.masterworkCrits || 0) > 1 ? ` ×${item.horadricAffix.masterworkCrits}` : ''}
              </span>
            )}
          </div>
          <div className="gear-horadric-text">{item.horadricAffix.text}</div>
        </div>
      )}

      {item.seasonalAffixes && item.seasonalAffixes.length > 0 && (
        <div className="gear-seasonal-list">
          {item.seasonalAffixes.map((sa, idx) => {
            const isMw = (sa.affix.masterworkCrits || 0) > 0;
            return (
              <div key={`seas-${sa.affix.nid}-${idx}`} className={`gear-seasonal-box ${isMw ? 'masterwork' : ''}`}>
                <span className="gear-seasonal-label">✦ {sa.label}: </span>
                <span>{sa.affix.text}</span>
                {isMw && (
                  <span className="mw-pill">
                    ↑ {tr(lang, 'Maximizar', 'Masterwork')}
                    {(sa.affix.masterworkCrits || 0) > 1 ? ` ×${sa.affix.masterworkCrits}` : ''}
                  </span>
                )}
              </div>
            );
          })}
        </div>
      )}

      {item.backupExplicits && item.backupExplicits.length > 0 && (
        <div
          className="gear-backup-row"
          title={tr(lang, 'Estadísticas alternativas recomendadas por Maxroll', 'Alternative stats recommended by Maxroll')}
        >
          <span>Alt: </span>
          {item.backupExplicits.map((b, i) => (
            <React.Fragment key={`${b.nid}-${i}`}>
              {i > 0 && ' · '}
              <span style={(b.masterworkCrits || 0) > 0 ? { color: '#fb923c', fontWeight: 700 } : undefined}>
                {b.name}
                {(b.masterworkCrits || 0) > 0 ? ' ↑' : ''}
              </span>
            </React.Fragment>
          ))}
        </div>
      )}

      {item.sockets.length > 0 && (
        <div className="sockets-row">
          {item.sockets.map((sock, idx) => (
            <span
              key={`${sock.id}-${idx}`}
              className={`socket-chip ${sock.kind === 'rune' ? 'rune' : ''}`}
              title={sock.description || sock.name}
            >
              {sock.iconUrl ? <img src={sock.iconUrl} alt={sock.name} loading="lazy" decoding="async" /> : <Gem size={12} />}
              <span>{sock.name}</span>
            </span>
          ))}
        </div>
      )}
    </div>
  );
});

const GearPriorityCard: React.FC<{
  item: ResolvedGearItem;
  farmStatus: FarmItemStatus;
  inFarmList: boolean;
  lang: GameLanguage;
  onSetStatus: (status: FarmItemStatus) => void;
  onToggleFarmList: () => void;
}> = React.memo(({ item, farmStatus, inFarmList, lang, onSetStatus, onToggleFarmList }) => {
  const orderedExplicits = [...item.explicits, ...(item.backupExplicits || [])];
  return (
    <div className={`stat-priority-card farm-status-${farmStatus}`}>
      <div className="gear-tracker-bar">
        <div className="gear-tracker-status-group">
          <button
            type="button"
            className={`gear-st-btn obtained ${farmStatus === 'obtained' ? 'active' : ''}`}
            onClick={() => onSetStatus(farmStatus === 'obtained' ? 'pending' : 'obtained')}
            title={tr(lang, 'Marcar pieza como obtenida', 'Mark item as obtained')}
          >
            <Check size={12} />
            <span>{tr(lang, 'Obtenido', 'Obtained')}</span>
          </button>
          <button
            type="button"
            className={`gear-st-btn maxed ${farmStatus === 'maxed' ? 'active' : ''}`}
            onClick={() => onSetStatus(farmStatus === 'maxed' ? 'pending' : 'maxed')}
            title={tr(lang, 'Marcar pieza como obtenida y maxeada', 'Mark item as obtained & maxed')}
          >
            <Crown size={12} />
            <span>{tr(lang, 'Maxeado', 'Maxed')}</span>
          </button>
        </div>
        <button
          type="button"
          className={`gear-list-btn ${inFarmList ? 'in-list' : ''}`}
          onClick={onToggleFarmList}
          title={
            inFarmList
              ? tr(lang, 'Quitar de tu Lista de Farmeo', 'Remove from your Farming Checklist')
              : tr(lang, 'Añadir a tu Lista de Farmeo', 'Add to your Farming Checklist')
          }
        >
          {inFarmList ? <Check size={12} /> : <Plus size={12} />}
          <span>{inFarmList ? tr(lang, 'En farmeo', 'In list') : tr(lang, 'Farmeo', 'Farm')}</span>
        </button>
      </div>

      <div className="stat-priority-head">
        {item.iconUrl ? (
          <img src={item.iconUrl} alt={item.name} className="stat-priority-icon" loading="lazy" decoding="async" />
        ) : (
          <div className="stat-priority-icon" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <Shield size={16} color="#706980" />
          </div>
        )}
        <div style={{ minWidth: 0 }}>
          <div className="stat-priority-slot">{item.slotName}</div>
          <div className={`stat-priority-item rarity-${item.rarity}`}>
            {item.aspect?.name || item.name}
          </div>
        </div>
      </div>

      <div className="stat-priority-rows">
        {orderedExplicits.map((aff, idx) => {
          const isMw = (aff.masterworkCrits || 0) > 0;
          return (
            <div
              key={`pr-ex-${aff.nid}-${idx}`}
              className={`stat-priority-row ${isMw ? 'masterwork' : ''}`}
              title={isMw ? tr(lang, 'Afijo prioritario al Maximizar (Masterworking)', 'Priority Masterworking affix') : undefined}
            >
              <span className="stat-priority-idx">{idx + 1}</span>
              <span className="stat-priority-name">
                {aff.isGreater && <span style={{ color: '#f5c76b', marginRight: 5 }}>★</span>}
                {aff.name || aff.text}
                {isMw && (
                  <span className="stat-priority-mw-arrow">
                    ↑{(aff.masterworkCrits || 0) > 1 ? ` ×${aff.masterworkCrits}` : ''}
                  </span>
                )}
              </span>
            </div>
          );
        })}

        {item.tempered.map((aff, idx) => {
          const isMw = (aff.masterworkCrits || 0) > 0;
          return (
            <div
              key={`pr-tm-${aff.nid}-${idx}`}
              className={`stat-priority-row tempered ${isMw ? 'masterwork' : ''}`}
              title={
                isMw
                  ? tr(lang, 'Templado prioritario al Maximizar (Masterworking)', 'Priority Masterworking tempered affix')
                  : tr(lang, 'Afijo templado', 'Tempered affix')
              }
            >
              <span className="stat-priority-idx">⚒</span>
              <span className="stat-priority-name">
                {aff.name || aff.text}
                {isMw && (
                  <span className="stat-priority-mw-arrow">
                    ↑{(aff.masterworkCrits || 0) > 1 ? ` ×${aff.masterworkCrits}` : ''}
                  </span>
                )}
              </span>
            </div>
          );
        })}

        {item.horadricAffix && (
          <div
            className={`stat-priority-row horadric ${(item.horadricAffix.masterworkCrits || 0) > 0 ? 'masterwork' : ''}`}
          >
            <span className="stat-priority-idx">✦</span>
            <span className="stat-priority-name">
              {item.horadricAffix.text}
              {(item.horadricAffix.masterworkCrits || 0) > 0 && <span className="stat-priority-mw-arrow">↑</span>}
            </span>
          </div>
        )}
      </div>
    </div>
  );
});

export const BuildDetailView: React.FC<BuildDetailViewProps> = ({
  buildNameFallback,
  data,
  loading,
  isFavorite,
  farmingTracker,
  lang,
  onBack,
  onToggleFavorite,
  onOpenExternal,
  onFindFarmSource,
  onSetGearStatus,
  onToggleBuildGearTask,
  onAddPendingBuildGear,
  onGoToFarmingList,
  scannerStatus,
  scannerCapturing,
  latestScanCapture,
  scanCaptureSeq,
  onCaptureScreenNow,
  onAnalyzeItemImage,
  onChangeScannerHotkey,
  onToggleScannerHotkeyEnabled,
}) => {
  const [variantIdx, setVariantIdx] = useState(0);
  const [section, setSection] = useState<DetailSection>('overview');
  const [skillStepIdx, setSkillStepIdx] = useState(0);
  const [paragonStepIdx, setParagonStepIdx] = useState(0);
  const [warPlanIdx, setWarPlanIdx] = useState(0);

  const [gearView, setGearView] = useState<'cards' | 'priority'>('cards');
  const [gearStatusFilter, setGearStatusFilter] = useState<'all' | FarmItemStatus>('all');
  const [paragonView, setParagonView] = useState<'interactive' | 'cards'>('interactive');
  const [skillView, setSkillView] = useState<'interactive' | 'list'>('interactive');
  const [mercView, setMercView] = useState<'interactive' | 'list'>('interactive');
  const [warPlanView, setWarPlanView] = useState<'interactive' | 'list'>('interactive');
  const restoredSlugRef = useRef<string | null>(null);
  const restoredWarPlanRef = useRef<number | null>(null);
  const paragonStepMapRef = useRef<Record<string, number>>({});
  const skillStepMapRef = useRef<Record<string, number>>({});
  const skipNextWriteRef = useRef(false);
  const seenScanSeqRef = useRef(scanCaptureSeq);
  const subnavSentinelRef = useRef<HTMLDivElement | null>(null);
  const [subnavStuck, setSubnavStuck] = useState(false);

  // Track when the build section subnav sticks to the top of .main-content
  useEffect(() => {
    const sentinel = subnavSentinelRef.current;
    if (!sentinel) return;
    const scroller = sentinel.closest('.main-content') as HTMLElement | null;
    if (!scroller || typeof IntersectionObserver === 'undefined') return;
    const io = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (!entry) return;
        const rootTop = entry.rootBounds?.top ?? scroller.getBoundingClientRect().top;
        setSubnavStuck(!entry.isIntersecting && entry.boundingClientRect.top <= rootTop + 1);
      },
      { root: scroller, threshold: 0 }
    );
    io.observe(sentinel);
    return () => io.disconnect();
  }, [data?.slug, variantIdx]);

  const selectSection = (next: DetailSection) => {
    setSection(next);
    if (subnavStuck && subnavSentinelRef.current) {
      const scroller = subnavSentinelRef.current.closest('.main-content') as HTMLElement | null;
      if (scroller) {
        const delta =
          subnavSentinelRef.current.getBoundingClientRect().top -
          scroller.getBoundingClientRect().top;
        scroller.scrollTo({ top: Math.max(0, scroller.scrollTop + delta), behavior: 'smooth' });
      }
    }
  };

  // Auto-open the Item Scanner section whenever a global capture finishes while viewing this build
  useEffect(() => {
    if (scanCaptureSeq > 0 && scanCaptureSeq !== seenScanSeqRef.current) {
      seenScanSeqRef.current = scanCaptureSeq;
      setSection('scanner');
    }
  }, [scanCaptureSeq]);

  useEffect(() => {
    if (!data) return;
    const saved = readSavedBuildView(data.slug);
    const defaultIdx = data.variants.findIndex((v) => /endgame|ancestral/i.test(v.name));
    const nextVariant =
      typeof saved?.variantIdx === 'number' &&
      saved.variantIdx >= 0 &&
      saved.variantIdx < data.variants.length
        ? saved.variantIdx
        : defaultIdx >= 0
          ? defaultIdx
          : 0;
    skipNextWriteRef.current = true;
    setVariantIdx(nextVariant);
    setSection(saved?.section && VALID_DETAIL_SECTIONS.has(saved.section) ? saved.section : 'overview');
    if (saved?.gearView === 'cards' || saved?.gearView === 'priority') setGearView(saved.gearView);
    if (saved?.paragonView === 'interactive' || saved?.paragonView === 'cards') setParagonView(saved.paragonView);
    if (saved?.skillView === 'interactive' || saved?.skillView === 'list') setSkillView(saved.skillView);
    if (saved?.mercView === 'interactive' || saved?.mercView === 'list') setMercView(saved.mercView);
    if (saved?.warPlanView === 'interactive' || saved?.warPlanView === 'list') setWarPlanView(saved.warPlanView);
    restoredWarPlanRef.current = typeof saved?.warPlanIdx === 'number' ? saved.warPlanIdx : null;
    paragonStepMapRef.current =
      saved?.paragonStepByVariant && typeof saved.paragonStepByVariant === 'object'
        ? { ...saved.paragonStepByVariant }
        : {};
    skillStepMapRef.current =
      saved?.skillStepByVariant && typeof saved.skillStepByVariant === 'object'
        ? { ...saved.skillStepByVariant }
        : {};
    restoredSlugRef.current = data.slug;
  }, [data?.slug]);

  const activeVariant = data?.variants[variantIdx] || data?.variants[0] || null;

  useEffect(() => {
    if (!activeVariant) return;
    setGearStatusFilter('all');
    const vKey = String(variantIdx);
    const skSteps = activeVariant.skillTreeSteps || [];
    const savedSk = skillStepMapRef.current[vKey];
    const nextSk = typeof savedSk === 'number' && savedSk >= 0 && savedSk < skSteps.length ? savedSk : 0;
    const pgSteps = activeVariant.paragonSteps || [];
    const savedPg = paragonStepMapRef.current[vKey];
    const nextPg = typeof savedPg === 'number' && savedPg >= 0 && savedPg < pgSteps.length ? savedPg : 0;
    if (nextSk !== skillStepIdx || nextPg !== paragonStepIdx) {
      skipNextWriteRef.current = true;
    }
    setSkillStepIdx(nextSk);
    setParagonStepIdx(nextPg);
    const wpCount = activeVariant.warPlans?.length || 0;
    if (restoredWarPlanRef.current !== null && restoredWarPlanRef.current >= 0 && restoredWarPlanRef.current < wpCount) {
      setWarPlanIdx(restoredWarPlanRef.current);
      restoredWarPlanRef.current = null;
    } else {
      restoredWarPlanRef.current = null;
      setWarPlanIdx(0);
    }
  }, [variantIdx, data?.slug]);

  useEffect(() => {
    if (!data?.slug || restoredSlugRef.current !== data.slug) return;
    if (skipNextWriteRef.current) {
      skipNextWriteRef.current = false;
      return;
    }
    const vKey = String(variantIdx);
    paragonStepMapRef.current[vKey] = paragonStepIdx;
    skillStepMapRef.current[vKey] = skillStepIdx;
    writeSavedBuildView(data.slug, {
      variantIdx,
      section,
      warPlanIdx,
      paragonStepByVariant: { ...paragonStepMapRef.current },
      skillStepByVariant: { ...skillStepMapRef.current },
      gearView,
      paragonView,
      skillView,
      mercView,
      warPlanView,
    });
  }, [
    data?.slug,
    variantIdx,
    section,
    warPlanIdx,
    paragonStepIdx,
    skillStepIdx,
    gearView,
    paragonView,
    skillView,
    mercView,
    warPlanView,
  ]);

  if (!data && loading) {
    return (
      <div className="center-state">
        <Loader2 size={32} className="spin" color="#e0a94c" />
        <div style={{ fontSize: 15, fontWeight: 700, color: '#f3f1f6' }}>
          {tr(
            lang,
            `Cargando guía de ${buildNameFallback} desde Maxroll.gg...`,
            `Loading ${buildNameFallback} guide from Maxroll.gg...`
          )}
        </div>
        <div style={{ fontSize: 12.5 }}>
          {tr(
            lang,
            'Descargando equipamiento, árbol de habilidades, paragón, mercenarios y planes de guerra',
            'Fetching gear, skill tree, paragon boards, mercenaries, and war plans'
          )}
        </div>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="center-state">
        <div style={{ fontSize: 15, fontWeight: 700 }}>
          {tr(lang, 'No se pudo cargar la guía', 'Could not load guide')}
        </div>
        <button className="btn" onClick={onBack}>
          <ArrowLeft size={14} /> {tr(lang, 'Volver a Tier List', 'Back to Tier List')}
        </button>
      </div>
    );
  }

  const classColor = CLASS_COLORS[data.classSlug] || '#e0a94c';
  const skillTreeSteps = activeVariant?.skillTreeSteps || [];
  const activeSkillStep = skillTreeSteps[skillStepIdx] || skillTreeSteps[0] || null;
  const paragonSteps = activeVariant?.paragonSteps || [];
  const activeParagonStep = paragonSteps[paragonStepIdx] || paragonSteps[0] || null;
  const warPlans = activeVariant?.warPlans || [];
  const activeWarPlan = warPlans[warPlanIdx] || warPlans[0] || null;
  const anyVariantHasParagon = data.variants.some((v) => (v.paragonSteps?.length || 0) > 0);

  const renderBoardSelectors = (extraGroup?: React.ReactNode) => {
    const showProgression = data.variants.length > 1;
    if (!showProgression && !extraGroup) return null;
    return (
      <div className="board-selectors-bar">
        {showProgression && (
          <div className="board-selector-group">
            <span className="board-selector-label">{tr(lang, 'Progresión:', 'Progression:')}</span>
            {data.variants.map((v, i) => (
              <button
                key={`${v.name}-${i}`}
                className={`step-pill ${i === variantIdx ? 'active' : ''}`}
                onClick={() => setVariantIdx(i)}
              >
                {v.name}
              </button>
            ))}
          </div>
        )}
        {extraGroup}
      </div>
    );
  };
  const hasMercenary = Boolean(
    activeVariant?.mercenary?.primary || activeVariant?.mercenary?.reinforcement
  );
  const hasWarPlansOrSeasonal = Boolean(
    warPlans.length > 0 ||
    (activeVariant?.seasonalMechanics && activeVariant.seasonalMechanics.length > 0) ||
    (data.extraGuideSections && data.extraGuideSections.length > 0)
  );

  const allVariantGear = activeVariant
    ? [...activeVariant.gear, ...activeVariant.talisman]
    : [];
  const totalVariantSlots = allVariantGear.length;

  const getItemStatus = (item: ResolvedGearItem): FarmItemStatus =>
    getGearItemStatus(farmingTracker, data.slug, variantIdx, item);
  const isItemInFarmList = (item: ResolvedGearItem): boolean =>
    isGearItemInFarmList(farmingTracker, data.slug, variantIdx, item);

  let gearObtainedCount = 0;
  let gearMaxedCount = 0;
  let gearPendingCount = 0;
  for (const item of allVariantGear) {
    const st = getItemStatus(item);
    if (st === 'maxed') {
      gearMaxedCount += 1;
      gearObtainedCount += 1;
    } else if (st === 'obtained') {
      gearObtainedCount += 1;
    } else {
      gearPendingCount += 1;
    }
  }
  const gearObtainedOnlyCount = gearObtainedCount - gearMaxedCount;
  const gearMaxedPct = totalVariantSlots > 0 ? Math.round((gearMaxedCount / totalVariantSlots) * 100) : 0;
  const gearObtainedOnlyPct =
    totalVariantSlots > 0 ? Math.round((gearObtainedOnlyCount / totalVariantSlots) * 100) : 0;

  const buildVariantMeta = activeVariant
    ? {
        slug: data.slug,
        url: data.url,
        title: data.title,
        classSlug: data.classSlug,
        variantIdx,
        variantName: activeVariant.name,
        totalSlots: totalVariantSlots,
        itemKeys: allVariantGear.map((g) => makeBuildItemKey(data.slug, g)),
      }
    : null;

  const filterGearItems = (items: ResolvedGearItem[]) => {
    if (gearStatusFilter === 'all') return items;
    return items.filter((item) => getItemStatus(item) === gearStatusFilter);
  };
  const filteredMainGear = activeVariant ? filterGearItems(activeVariant.gear) : [];
  const filteredTalisman = activeVariant ? filterGearItems(activeVariant.talisman) : [];

  return (
    <div>
      <div className="detail-header">
        <div className="detail-header-top">
          <div>
            <button
              className="btn btn-ghost"
              style={{ padding: '4px 8px', marginBottom: 8, marginLeft: -8 }}
              onClick={onBack}
            >
              <ArrowLeft size={14} /> {tr(lang, 'Volver a Tier Lists', 'Back to Tier Lists')}
            </button>
            <h1 className="detail-title">{data.title}</h1>
            <div className="detail-badges">
              <span className="meta-badge" style={{ borderColor: classColor, color: classColor }}>
                {getClassLabel(lang, data.classSlug) || data.className}
              </span>
              {data.season && <span className="meta-badge gold">{data.season}</span>}
              <span className="meta-badge">
                <User size={12} /> {data.author}
              </span>
              <span className="meta-badge">
                <Calendar size={12} /> {tr(lang, 'Actualizada:', 'Updated:')}{' '}
                {data.modifiedIso || tr(lang, 'Reciente', 'Recent')}
              </span>
            </div>
          </div>

          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button
              className={`btn ${isFavorite ? 'btn-gold' : ''}`}
              onClick={() => onToggleFavorite(data.slug)}
            >
              <Star size={14} fill={isFavorite ? 'currentColor' : 'none'} />
              {isFavorite ? tr(lang, 'Favorita', 'Favorited') : tr(lang, 'Guardar', 'Save')}
            </button>
            {data.plannerUrl && (
              <button className="btn" onClick={() => onOpenExternal(data.plannerUrl!)}>
                <Compass size={14} /> {tr(lang, 'Planner Maxroll', 'Maxroll Planner')}
              </button>
            )}
            <button className="btn btn-gold" onClick={() => onOpenExternal(data.url)}>
              <ExternalLink size={14} /> {tr(lang, 'Guía en Maxroll', 'Maxroll Guide')}
            </button>
          </div>
        </div>

        {data.variants.length > 0 && (
          <div className="variant-tabs">
            <span style={{ fontSize: 12, color: '#706980', fontWeight: 700, marginRight: 4 }}>
              {tr(lang, 'PROGRESIÓN:', 'PROGRESSION:')}
            </span>
            {data.variants.map((v, idx) => (
              <button
                key={`${v.name}-${idx}`}
                className={`variant-pill ${variantIdx === idx ? 'active' : ''}`}
                onClick={() => setVariantIdx(idx)}
              >
                {v.name}
              </button>
            ))}
          </div>
        )}
      </div>

      {activeVariant ? (
        <>
          <div ref={subnavSentinelRef} className="detail-subnav-sentinel" aria-hidden="true" />
          <div className={`detail-subnav ${subnavStuck ? 'is-stuck' : ''}`}>
            <button
              className={`subnav-btn ${section === 'overview' ? 'active' : ''}`}
              onClick={() => selectSection('overview')}
            >
              <Swords size={14} /> {tr(lang, 'Habilidades & Árbol', 'Skills & Tree')}
            </button>
            <button
              className={`subnav-btn ${section === 'gear' ? 'active' : ''}`}
              onClick={() => selectSection('gear')}
            >
              <Shield size={14} /> {tr(lang, 'Equipo', 'Gear')} ({activeVariant.gear.length})
              {gearObtainedCount > 0 && (
                <span className={`subnav-progress-pill ${gearMaxedCount === totalVariantSlots && totalVariantSlots > 0 ? 'maxed' : 'obtained'}`}>
                  {gearMaxedCount === totalVariantSlots && totalVariantSlots > 0
                    ? `★ ${gearMaxedCount}/${totalVariantSlots}`
                    : `✓ ${gearObtainedCount}/${totalVariantSlots}`}
                </span>
              )}
            </button>
            <button
              className={`subnav-btn subnav-scanner-btn ${section === 'scanner' ? 'active' : ''}`}
              onClick={() => selectSection('scanner')}
            >
              <Camera size={14} /> {tr(lang, 'Analizar Objeto', 'Scan Item')}
              {scannerStatus?.hotkey && scannerStatus?.hotkeyEnabled !== false && (
                <span className="subnav-hotkey-tag">
                  {formatAcceleratorLabel(scannerStatus.hotkey, lang)}
                </span>
              )}
            </button>
            <button
              className={`subnav-btn ${section === 'paragon' ? 'active' : ''}`}
              onClick={() => selectSection('paragon')}
            >
              <Hexagon size={14} /> {tr(lang, 'Paragón', 'Paragon')} {activeParagonStep ? `(${activeParagonStep.boards.length})` : ''}
            </button>
            <button
              className={`subnav-btn ${section === 'mercenary' ? 'active' : ''}`}
              onClick={() => selectSection('mercenary')}
            >
              <Users size={14} /> {tr(lang, 'Mercenarios', 'Mercenaries')}
            </button>
            {hasWarPlansOrSeasonal && (
              <button
                className={`subnav-btn ${section === 'warplans_season' ? 'active' : ''}`}
                onClick={() => selectSection('warplans_season')}
              >
                <Flame size={14} />{' '}
                {warPlans.length > 0
                  ? `${tr(lang, 'Planes de Guerra', 'War Plans')} (${warPlans.length})`
                  : tr(lang, 'Temporada', 'Seasonal')}
              </button>
            )}
            <button
              className={`subnav-btn ${section === 'aspects_stats' ? 'active' : ''}`}
              onClick={() => selectSection('aspects_stats')}
            >
              <BarChart3 size={14} /> {tr(lang, 'Aspectos', 'Aspects')} ({activeVariant.aspectsSummary.length}) & Stats
            </button>
            <button
              className={`subnav-btn ${section === 'notes' ? 'active' : ''}`}
              onClick={() => selectSection('notes')}
            >
              <BookOpen size={14} /> {tr(lang, 'Notas, FAQs & Cambios', 'Notes, FAQs & Changelog')}
              {data.translatingNotes && <Loader2 size={12} className="spin" color="#e0a94c" />}
            </button>
          </div>

          {section === 'overview' && (
            <>
              <div className="section-card">
                <div className="section-title">
                  <Swords size={16} /> {tr(lang, 'Barra de Habilidades', 'Skill Bar')} ({activeVariant.name})
                </div>
                {activeVariant.skillBar.length > 0 ? (
                  <div className="skills-grid">
                    {activeVariant.skillBar.map((sk, idx) => (
                      <div key={`${sk.id}-${idx}`} className="skill-card">
                        {sk.iconUrl ? (
                          <img src={sk.iconUrl} alt={sk.name} className="skill-icon" loading="lazy" decoding="async" />
                        ) : (
                          <div
                            className="skill-icon"
                            style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}
                          >
                            <Sparkles size={18} color="#e0a94c" />
                          </div>
                        )}
                        <div style={{ minWidth: 0 }}>
                          <div className="skill-name">
                            {sk.name}
                            {sk.ranks ? (
                              <span style={{ color: '#e0a94c', fontSize: 12, marginLeft: 6 }}>
                                {tr(lang, 'Rango', 'Rank')} {sk.ranks}
                              </span>
                            ) : null}
                          </div>
                          {sk.category && <div className="skill-cat">{sk.category}</div>}
                          {sk.description && <div className="skill-desc">{sk.description}</div>}
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div style={{ color: '#706980', fontSize: 13 }}>
                    {tr(lang, 'Sin habilidades configuradas en esta variante.', 'No skills configured in this variant.')}
                  </div>
                )}
              </div>

              {activeSkillStep && (
                <div className="section-card">
                  <div className="section-header-row" style={{ marginBottom: 12 }}>
                    <div className="section-title" style={{ marginBottom: 0 }}>
                      <Sparkles size={16} /> {tr(lang, 'Árbol de Habilidades', 'Skill Tree')} ({activeSkillStep.totalPoints}{' '}
                      {tr(lang, 'puntos', 'points')})
                    </div>
                    <div className="step-pills">
                      {skillTreeSteps.length > 1 &&
                        skillTreeSteps.map((st, idx) => (
                          <button
                            key={`${st.name}-${idx}`}
                            className={`step-pill ${skillStepIdx === idx ? 'active' : ''}`}
                            onClick={() => setSkillStepIdx(idx)}
                          >
                            {st.name}
                          </button>
                        ))}
                      {activeSkillStep.graph && (
                        <>
                          <button
                            className={`step-pill ${skillView === 'interactive' ? 'active' : ''}`}
                            onClick={() => setSkillView('interactive')}
                          >
                            <Network size={12} /> {tr(lang, 'Árbol interactivo', 'Interactive Tree')}
                          </button>
                          <button
                            className={`step-pill ${skillView === 'list' ? 'active' : ''}`}
                            onClick={() => setSkillView('list')}
                          >
                            <LayoutGrid size={12} /> {tr(lang, 'Lista', 'List')}
                          </button>
                        </>
                      )}
                    </div>
                  </div>

                  {skillView === 'interactive' && activeSkillStep.graph ? (
                    <InteractiveNodeTree
                      graph={activeSkillStep.graph}
                      height={680}
                      lang={lang}
                      title={`${tr(lang, 'Árbol de Habilidades', 'Skill Tree')} · ${activeVariant.name}`}
                      selectorsBar={renderBoardSelectors(
                        skillTreeSteps.length > 1 ? (
                          <div className="board-selector-group">
                            <span className="board-selector-label">{tr(lang, 'Paso:', 'Step:')}</span>
                            {skillTreeSteps.map((st, idx) => (
                              <button
                                key={`${st.name}-${idx}`}
                                className={`step-pill ${skillStepIdx === idx ? 'active' : ''}`}
                                onClick={() => setSkillStepIdx(idx)}
                              >
                                {st.name}
                              </button>
                            ))}
                          </div>
                        ) : undefined
                      )}
                    />
                  ) : (
                    <>
                      {activeSkillStep.actives.length > 0 && (
                        <div style={{ marginTop: 10 }}>
                          <div className="subsection-label">
                            {tr(lang, 'Habilidades Activas y Mejoras', 'Active Skills & Upgrades')} ({activeSkillStep.actives.length})
                          </div>
                          <div className="skills-grid">
                            {activeSkillStep.actives.map((node) => (
                              <div key={node.id} className="skill-card" style={{ flexDirection: 'column', gap: 8 }}>
                                <div style={{ display: 'flex', gap: 11 }}>
                                  {node.iconUrl ? (
                                    <img src={node.iconUrl} alt={node.name} className="skill-icon" loading="lazy" decoding="async" />
                                  ) : (
                                    <div className="skill-icon" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                                      <Swords size={16} color="#e0a94c" />
                                    </div>
                                  )}
                                  <div style={{ minWidth: 0, flex: 1 }}>
                                    <div className="skill-name">
                                      {node.name}
                                      <span className="rank-badge">
                                        {node.ranks}{node.maxRanks ? `/${node.maxRanks}` : ''}
                                      </span>
                                    </div>
                                    {node.category && <div className="skill-cat">{node.category}</div>}
                                    {node.description && <div className="skill-desc">{node.description}</div>}
                                  </div>
                                </div>
                                {node.upgrades && node.upgrades.length > 0 && (
                                  <div className="upgrade-list">
                                    {node.upgrades.map((up) => (
                                      <div key={up.id} className="upgrade-chip">
                                        <span className="upgrade-name">
                                          ✦ {up.name}{up.ranks > 1 ? ` (${up.ranks})` : ''}
                                        </span>
                                        {up.description && <span className="upgrade-desc">{up.description}</span>}
                                      </div>
                                    ))}
                                  </div>
                                )}
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      {activeSkillStep.passives.length > 0 && (
                        <div style={{ marginTop: 16 }}>
                          <div className="subsection-label">
                            {tr(lang, 'Habilidades Pasivas', 'Passive Skills')} ({activeSkillStep.passives.length})
                          </div>
                          <div className="skills-grid">
                            {activeSkillStep.passives.map((node) => (
                              <div key={node.id} className="skill-card">
                                {node.iconUrl ? (
                                  <img src={node.iconUrl} alt={node.name} className="skill-icon" loading="lazy" decoding="async" />
                                ) : (
                                  <div className="skill-icon" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                                    <Sparkles size={16} color="#38bdf8" />
                                  </div>
                                )}
                                <div style={{ minWidth: 0 }}>
                                  <div className="skill-name">
                                    {node.name}
                                    <span className="rank-badge passive">
                                      {node.ranks}{node.maxRanks ? `/${node.maxRanks}` : ''}
                                    </span>
                                  </div>
                                  {node.description && <div className="skill-desc">{node.description}</div>}
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </>
                  )}
                </div>
              )}

              {(activeVariant.enchants.length > 0 || (activeVariant.classMechanics && activeVariant.classMechanics.length > 0)) && (
                <div className="section-card">
                  <div className="section-title">
                    <Sparkles size={16} /> {tr(lang, 'Mecánica de Clase', 'Class Mechanic')}
                  </div>
                  {activeVariant.enchants.length > 0 && (
                    <div className="skills-grid" style={{ marginBottom: activeVariant.classMechanics?.length ? 14 : 0 }}>
                      {activeVariant.enchants.map((sk, idx) => (
                        <div key={`ench-${sk.id}-${idx}`} className="skill-card">
                          {sk.iconUrl && <img src={sk.iconUrl} alt={sk.name} className="skill-icon" loading="lazy" decoding="async" />}
                          <div>
                            <div className="skill-name">{sk.name}</div>
                            {sk.description && <div className="skill-desc">{sk.description}</div>}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                  {activeVariant.classMechanics?.map((grp) => (
                    <div key={grp.id} style={{ marginBottom: 10 }}>
                      <div className="subsection-label">{grp.title}</div>
                      <div className="skills-grid">
                        {grp.entries.map((entry, idx) => (
                          <div key={`${grp.id}-${idx}`} className="skill-card">
                            {entry.iconUrl && <img src={entry.iconUrl} alt={entry.name} className="skill-icon" loading="lazy" decoding="async" />}
                            <div>
                              <div className="skill-name">{entry.name}</div>
                              {entry.description && <div className="skill-desc">{entry.description}</div>}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {data.introText && (
                <div className="section-card">
                  <div className="section-title">
                    <BookOpen size={16} /> {tr(lang, 'Introducción de la Build', 'Build Introduction')}
                  </div>
                  <div className="prose-block">{data.introText}</div>
                </div>
              )}

              {data.summaryText && (
                <div className="section-card">
                  <div className="section-title">
                    <Sparkles size={16} /> {tr(lang, 'Resumen Final', 'Summary')}
                  </div>
                  <div className="prose-block">{data.summaryText}</div>
                </div>
              )}
            </>
          )}

          {section === 'gear' && (
            <>
              <div className="section-card">
                <div className="section-header-row" style={{ marginBottom: 10 }}>
                  <div className="section-title" style={{ marginBottom: 0 }}>
                    <Shield size={16} /> {tr(lang, 'Equipamiento Principal', 'Main Equipment')} — {activeVariant.name}
                  </div>
                  <div className="step-pills">
                    <button
                      className={`step-pill ${gearView === 'cards' ? 'active' : ''}`}
                      onClick={() => setGearView('cards')}
                    >
                      <LayoutGrid size={12} /> {tr(lang, 'Tarjetas de Equipo', 'Gear Cards')}
                    </button>
                    <button
                      className={`step-pill ${gearView === 'priority' ? 'active' : ''}`}
                      onClick={() => setGearView('priority')}
                    >
                      <BarChart3 size={12} /> {tr(lang, 'Prioridad por Ranura', 'Stat Priority')}
                    </button>
                  </div>
                </div>

                {renderBoardSelectors()}

                {totalVariantSlots > 0 && (
                  <div className="build-farm-bar">
                    <div className="build-farm-progress-col">
                      <div className="build-farm-progress-head">
                        <span className="build-farm-title">{tr(lang, 'PROGRESO DE EQUIPO', 'GEAR PROGRESS')}</span>
                        <span className="build-farm-counts">
                          <strong style={{ color: '#4ade80' }}>
                            ✓ {gearObtainedCount}/{totalVariantSlots} {tr(lang, 'obtenidos', 'obtained')}
                          </strong>
                          <span>·</span>
                          <strong style={{ color: '#fbbf24' }}>
                            ★ {gearMaxedCount} {tr(lang, 'maxeados', 'maxed')}
                          </strong>
                          {gearPendingCount > 0 && (
                            <>
                              <span>·</span>
                              <span style={{ color: '#a8a2b5' }}>
                                {gearPendingCount} {tr(lang, 'pendientes', 'pending')}
                              </span>
                            </>
                          )}
                        </span>
                      </div>
                      <div className="farm-progress-track">
                        <div className="farm-progress-seg maxed" style={{ width: `${gearMaxedPct}%` }} />
                        <div className="farm-progress-seg obtained" style={{ width: `${gearObtainedOnlyPct}%` }} />
                      </div>
                    </div>

                    <div className="build-farm-actions">
                      {gearPendingCount > 0 && (
                        <button
                          type="button"
                          className="btn btn-gold"
                          style={{ padding: '6px 11px', fontSize: 12 }}
                          onClick={() =>
                            onAddPendingBuildGear(data, variantIdx, activeVariant.name, allVariantGear)
                          }
                          title={tr(
                            lang,
                            'Enviar todas las piezas pendientes de esta variante a tu Lista de Farmeo',
                            'Send all pending items from this variant to your Farming Checklist'
                          )}
                        >
                          <Plus size={13} /> {tr(lang, 'Enviar pendientes a Farmeo', 'Send pending to List')} ({gearPendingCount})
                        </button>
                      )}
                      <button
                        type="button"
                        className="btn"
                        style={{ padding: '6px 11px', fontSize: 12 }}
                        onClick={onGoToFarmingList}
                      >
                        <ClipboardList size={13} /> {tr(lang, 'Lista de Farmeo', 'Farming Checklist')}
                      </button>
                    </div>
                  </div>
                )}

                <div className="gear-filter-row">
                  <button
                    type="button"
                    className={`filter-pill ${gearStatusFilter === 'all' ? 'active' : ''}`}
                    onClick={() => setGearStatusFilter('all')}
                  >
                    {tr(lang, 'Todas', 'All')} ({totalVariantSlots})
                  </button>
                  <button
                    type="button"
                    className={`filter-pill ${gearStatusFilter === 'pending' ? 'active' : ''}`}
                    onClick={() => setGearStatusFilter('pending')}
                  >
                    {tr(lang, 'Pendientes', 'Pending')} ({gearPendingCount})
                  </button>
                  <button
                    type="button"
                    className={`filter-pill farm-pill-obtained ${gearStatusFilter === 'obtained' ? 'active' : ''}`}
                    onClick={() => setGearStatusFilter('obtained')}
                  >
                    <Check size={12} /> {tr(lang, 'Obtenidos', 'Obtained')} ({gearObtainedOnlyCount})
                  </button>
                  <button
                    type="button"
                    className={`filter-pill farm-pill-maxed ${gearStatusFilter === 'maxed' ? 'active' : ''}`}
                    onClick={() => setGearStatusFilter('maxed')}
                  >
                    <Crown size={12} /> {tr(lang, 'Maxeados', 'Maxed')} ({gearMaxedCount})
                  </button>
                </div>

                <div className="gear-legend-bar">
                  <span className="gear-legend-title">{tr(lang, 'LEYENDA:', 'LEGEND:')}</span>
                  <span className="gear-legend-item mw">
                    <strong>↑ {tr(lang, 'Maximización', 'Masterworking')}</strong>{' '}
                    {tr(lang, 'afijo prioritario al maximizar', 'affix to prioritize when masterworking')}
                  </span>
                  <span className="gear-legend-item temp">
                    <strong>⚒ {tr(lang, 'Templado', 'Tempering')}</strong> {tr(lang, 'afijo templado', 'tempered affix')}
                  </span>
                  <span className="gear-legend-item ga">
                    <strong>★ {tr(lang, 'Superior', 'Greater')}</strong> {tr(lang, 'afijo superior (GA)', 'greater affix (GA)')}
                  </span>
                  <span className="gear-legend-item obtained">
                    <strong>✓ {tr(lang, 'Obtenido', 'Obtained')}</strong> {tr(lang, 'pieza conseguida', 'item owned')}
                  </span>
                  <span className="gear-legend-item maxed">
                    <strong>♛ {tr(lang, 'Maxeado', 'Maxed')}</strong>{' '}
                    {tr(lang, 'pieza perfecta / maximizada', 'perfected / masterworked item')}
                  </span>
                </div>

                {filteredMainGear.length === 0 ? (
                  <div style={{ padding: '20px 12px', textAlign: 'center', color: '#a8a2b5', fontSize: 13 }}>
                    {tr(
                      lang,
                      'No hay piezas de equipamiento principal con este filtro.',
                      'No main equipment items match this filter.'
                    )}
                  </div>
                ) : gearView === 'cards' ? (
                  <div className="gear-grid">
                    {filteredMainGear.map((item) => {
                      const itemKey = makeBuildItemKey(data.slug, item);
                      const legacyKey = makeGearKey(data.slug, variantIdx, item.slotId);
                      return (
                        <GearItemCard
                          key={item.slotId}
                          item={item}
                          farmStatus={getItemStatus(item)}
                          inFarmList={isItemInFarmList(item)}
                          lang={lang}
                          onSetStatus={(st) =>
                            buildVariantMeta && onSetGearStatus(itemKey, legacyKey, st, buildVariantMeta)
                          }
                          onToggleFarmList={() =>
                            onToggleBuildGearTask(data, variantIdx, activeVariant.name, allVariantGear, item)
                          }
                          onFindFarmSource={onFindFarmSource}
                        />
                      );
                    })}
                  </div>
                ) : (
                  <div className="stat-priority-grid">
                    {filteredMainGear.map((item) => {
                      const itemKey = makeBuildItemKey(data.slug, item);
                      const legacyKey = makeGearKey(data.slug, variantIdx, item.slotId);
                      return (
                        <GearPriorityCard
                          key={`prio-${item.slotId}`}
                          item={item}
                          farmStatus={getItemStatus(item)}
                          inFarmList={isItemInFarmList(item)}
                          lang={lang}
                          onSetStatus={(st) =>
                            buildVariantMeta && onSetGearStatus(itemKey, legacyKey, st, buildVariantMeta)
                          }
                          onToggleFarmList={() =>
                            onToggleBuildGearTask(data, variantIdx, activeVariant.name, allVariantGear, item)
                          }
                        />
                      );
                    })}
                  </div>
                )}
              </div>

              {activeVariant.talisman.length > 0 && filteredTalisman.length > 0 && (
                <div className="section-card">
                  <div className="section-title">
                    <Gem size={16} /> {tr(lang, 'Talismán, Sellos y Amuletos', 'Talisman, Seals & Charms')} ({filteredTalisman.length})
                  </div>
                  <div className="gear-grid">
                    {filteredTalisman.map((item) => {
                      const itemKey = makeBuildItemKey(data.slug, item);
                      const legacyKey = makeGearKey(data.slug, variantIdx, item.slotId);
                      return (
                        <GearItemCard
                          key={item.slotId}
                          item={item}
                          farmStatus={getItemStatus(item)}
                          inFarmList={isItemInFarmList(item)}
                          lang={lang}
                          onSetStatus={(st) =>
                            buildVariantMeta && onSetGearStatus(itemKey, legacyKey, st, buildVariantMeta)
                          }
                          onToggleFarmList={() =>
                            onToggleBuildGearTask(data, variantIdx, activeVariant.name, allVariantGear, item)
                          }
                          onFindFarmSource={onFindFarmSource}
                        />
                      );
                    })}
                  </div>
                </div>
              )}
            </>
          )}

          {section === 'scanner' && (
            <ItemScannerView
              build={data}
              variantIdx={variantIdx}
              lang={lang}
              scannerStatus={scannerStatus}
              capturing={scannerCapturing}
              latestCapture={latestScanCapture}
              captureSeq={scanCaptureSeq}
              onSelectVariant={setVariantIdx}
              onCaptureNow={onCaptureScreenNow}
              onAnalyzeImage={onAnalyzeItemImage}
              onChangeHotkey={onChangeScannerHotkey}
              onToggleHotkeyEnabled={onToggleScannerHotkeyEnabled}
              onMarkGearStatus={(item, st) => {
                if (!buildVariantMeta) return;
                const itemKey = makeBuildItemKey(data.slug, item);
                const legacyKey = makeGearKey(data.slug, variantIdx, item.slotId);
                onSetGearStatus(itemKey, legacyKey, st, buildVariantMeta);
              }}
              getGearStatus={getItemStatus}
              onFindFarmSource={onFindFarmSource}
            />
          )}

          {section === 'paragon' && (
            <>
              {activeParagonStep || anyVariantHasParagon ? (
                <div className="section-card">
                  <div className="section-header-row" style={{ marginBottom: 12 }}>
                    <div>
                      <div className="section-title" style={{ marginBottom: 4 }}>
                        <Hexagon size={16} /> {tr(lang, 'Tableros de Paragón', 'Paragon Boards')} — {activeVariant.name}
                      </div>
                      <div style={{ fontSize: 12.5, color: '#a8a2b5' }}>
                        <strong>{activeParagonStep?.boards.length || 0}</strong> {tr(lang, 'tableros', 'boards')} ·{' '}
                        <strong>{activeParagonStep?.totalPoints || 0}</strong> {tr(lang, 'puntos asignados', 'points spent')}
                        <span className="paragon-legend">
                          <span><i style={{ background: '#c084fc' }} />{tr(lang, 'Glifo', 'Glyph')}</span>
                          <span><i style={{ background: '#f97316' }} />{tr(lang, 'Legendario', 'Legendary')}</span>
                          <span><i style={{ background: '#facc15' }} />{tr(lang, 'Raro', 'Rare')}</span>
                          <span><i style={{ background: '#38bdf8' }} />{tr(lang, 'Mágico', 'Magic')}</span>
                        </span>
                      </div>
                    </div>
                    <div className="step-pills">
                      {paragonSteps.length > 1 &&
                        paragonSteps.map((st, idx) => (
                          <button
                            key={`${st.name}-${idx}`}
                            className={`step-pill ${paragonStepIdx === idx ? 'active' : ''}`}
                            onClick={() => setParagonStepIdx(idx)}
                          >
                            {st.name}
                          </button>
                        ))}
                      <button
                        className={`step-pill ${paragonView === 'interactive' ? 'active' : ''}`}
                        onClick={() => setParagonView('interactive')}
                      >
                        <Network size={12} /> {tr(lang, 'Tablero interactivo', 'Interactive Board')}
                      </button>
                      <button
                        className={`step-pill ${paragonView === 'cards' ? 'active' : ''}`}
                        onClick={() => setParagonView('cards')}
                      >
                        <LayoutGrid size={12} /> {tr(lang, 'Resumen por tablero', 'Board Summary')}
                      </button>
                    </div>
                  </div>

                  {paragonView === 'interactive' ? (
                    <>
                      <InteractiveParagonBoard
                        boards={activeParagonStep?.boards || []}
                        lang={lang}
                        title={`${tr(lang, 'Tableros de Paragón', 'Paragon Boards')} · ${activeVariant.name}`}
                        selectorsBar={renderBoardSelectors(
                          paragonSteps.length > 1 ? (
                            <div className="board-selector-group">
                              <span className="board-selector-label">{tr(lang, 'Paso:', 'Step:')}</span>
                              {paragonSteps.map((st, idx) => (
                                <button
                                  key={`${st.name}-${idx}`}
                                  className={`step-pill ${paragonStepIdx === idx ? 'active' : ''}`}
                                  onClick={() => setParagonStepIdx(idx)}
                                >
                                  {st.name}
                                </button>
                              ))}
                            </div>
                          ) : undefined
                        )}
                      />

                      {activeParagonStep && activeParagonStep.boards.length > 0 && (
                        <div className="paragon-summary-strip">
                          {activeParagonStep.boards.map((board) => (
                            <div key={`sum-${board.id}-${board.order}`} className="paragon-summary-chip">
                              <div className="paragon-board-order">
                                #{board.order} {board.name} · {board.pointsSpent} pts
                              </div>
                              {board.glyph && (
                                <div className="paragon-glyph-head" style={{ marginTop: 4 }}>
                                  {board.glyph.iconUrl && (
                                    <img
                                      src={board.glyph.iconUrl}
                                      alt={board.glyph.name}
                                      className="paragon-glyph-icon"
                                      loading="lazy"
                                      decoding="async"
                                    />
                                  )}
                                  <div className="paragon-glyph-name">
                                    {board.glyph.name}
                                    <span className="rank-badge">
                                      {tr(lang, 'Niv.', 'Lvl')} {board.glyph.level}
                                    </span>
                                  </div>
                                </div>
                              )}
                              {board.legendaryNode?.allocated && (
                                <div style={{ fontSize: 11.5, color: '#fdba74', fontWeight: 700, marginTop: 4 }}>
                                  ★ {board.legendaryNode.name}
                                </div>
                              )}
                            </div>
                          ))}
                        </div>
                      )}
                    </>
                  ) : (
                    <div className="paragon-boards-grid">
                      {(activeParagonStep?.boards || []).map((board) => (
                        <div key={`${board.id}-${board.order}`} className="paragon-board-card">
                          <div className="paragon-board-top">
                            <div>
                              <div className="paragon-board-order">
                                {tr(lang, 'Tablero', 'Board')} #{board.order} · {board.pointsSpent} pts
                              </div>
                              <div className="paragon-board-name">{board.name}</div>
                            </div>
                          </div>

                          <div className="paragon-board-body">
                            <ParagonMiniMap board={board} />

                            <div className="paragon-board-info">
                              {board.glyph && (
                                <div className="paragon-glyph-box">
                                  <div className="paragon-glyph-head">
                                    {board.glyph.iconUrl && (
                                      <img
                                        src={board.glyph.iconUrl}
                                        alt={board.glyph.name}
                                        className="paragon-glyph-icon"
                                        loading="lazy"
                                        decoding="async"
                                      />
                                    )}
                                    <div className="paragon-glyph-name">
                                      {tr(lang, 'Glifo:', 'Glyph:')} {board.glyph.name}
                                      <span className="rank-badge">
                                        {tr(lang, 'Niv.', 'Lvl')} {board.glyph.level}
                                      </span>
                                    </div>
                                  </div>
                                  {board.glyph.effects.length > 0 && (
                                    <ul className="paragon-effects-list">
                                      {board.glyph.effects.slice(0, 3).map((eff, eIdx) => (
                                        <li key={eIdx}>{eff}</li>
                                      ))}
                                    </ul>
                                  )}
                                </div>
                              )}

                              {board.legendaryNode && (
                                <div className={`paragon-leg-box ${board.legendaryNode.allocated ? 'allocated' : ''}`}>
                                  <div className="paragon-leg-name">
                                    ★ {tr(lang, 'Nodo Legendario:', 'Legendary Node:')} {board.legendaryNode.name}
                                    {!board.legendaryNode.allocated && (
                                      <span style={{ fontSize: 11, color: '#706980', marginLeft: 6 }}>
                                        ({tr(lang, 'No asignado', 'Not allocated')})
                                      </span>
                                    )}
                                  </div>
                                  {board.legendaryNode.description && (
                                    <div className="paragon-leg-desc">{board.legendaryNode.description}</div>
                                  )}
                                </div>
                              )}

                              {board.rareNodes.length > 0 && (
                                <div className="paragon-rares-row">
                                  <span style={{ fontSize: 11, color: '#a8a2b5', fontWeight: 700 }}>
                                    {tr(lang, 'Nodos raros:', 'Rare nodes:')}
                                  </span>
                                  {board.rareNodes.map((rn) => (
                                    <span key={rn} className="paragon-rare-chip">{rn}</span>
                                  ))}
                                </div>
                              )}
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ) : (
                <div className="section-card">
                  <div className="section-title">
                    <Hexagon size={16} /> {tr(lang, 'Paragón', 'Paragon')}
                  </div>
                  <div style={{ fontSize: 13, color: '#706980' }}>
                    {tr(
                      lang,
                      'Esta variante no incluye configuración de tableros Paragón en el planner.',
                      'This variant has no Paragon board setup in the planner.'
                    )}
                  </div>
                </div>
              )}

              {activeVariant.notes.paragon && (
                <div className="section-card">
                  <div className="section-title">
                    <BookOpen size={16} /> {tr(lang, 'Notas de Paragón', 'Paragon Notes')}
                  </div>
                  <div className="prose-block">{activeVariant.notes.paragon}</div>
                </div>
              )}
            </>
          )}

          {section === 'mercenary' && (
            <>
              {hasMercenary ? (
                <>
                  {activeVariant.mercenary.primary && (
                    <div className="section-card">
                      <div className="section-header-row" style={{ marginBottom: 12 }}>
                        <div>
                          <div className="merc-role-label">
                            {tr(lang, 'MERCENARIO CONTRATADO', 'HIRED MERCENARY')}
                          </div>
                          <div className="section-title" style={{ marginBottom: 0 }}>
                            <Users size={16} /> {activeVariant.mercenary.primary}
                          </div>
                        </div>
                        {activeVariant.mercenary.primaryGraph && (
                          <div className="step-pills">
                            <button
                              className={`step-pill ${mercView === 'interactive' ? 'active' : ''}`}
                              onClick={() => setMercView('interactive')}
                            >
                              <Network size={12} /> {tr(lang, 'Árbol interactivo', 'Interactive Tree')}
                            </button>
                            <button
                              className={`step-pill ${mercView === 'list' ? 'active' : ''}`}
                              onClick={() => setMercView('list')}
                            >
                              <LayoutGrid size={12} /> {tr(lang, 'Lista', 'List')}
                            </button>
                          </div>
                        )}
                      </div>

                      {mercView === 'interactive' && activeVariant.mercenary.primaryGraph ? (
                        <InteractiveNodeTree
                          graph={activeVariant.mercenary.primaryGraph}
                          height={540}
                          lang={lang}
                          title={`${tr(lang, 'Mercenario', 'Mercenary')} · ${activeVariant.mercenary.primary || tr(lang, 'Principal', 'Primary')}`}
                          selectorsBar={renderBoardSelectors()}
                        />
                      ) : activeVariant.mercenary.primaryTree && activeVariant.mercenary.primaryTree.length > 0 ? (
                        <div className="skills-grid">
                          {activeVariant.mercenary.primaryTree.map((sk, idx) => (
                            <div key={`${sk.id}-${idx}`} className="skill-card">
                              {sk.iconUrl && (
                                <img src={sk.iconUrl} alt={sk.name} className="skill-icon" loading="lazy" decoding="async" />
                              )}
                              <div style={{ minWidth: 0 }}>
                                <div className="skill-name">{sk.name}</div>
                                {sk.category && <div className="skill-cat">{sk.category}</div>}
                                {sk.description && <div className="skill-desc">{sk.description}</div>}
                              </div>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <div style={{ fontSize: 12.5, color: '#706980' }}>
                          {tr(lang, 'Sin árbol específico asignado en esta variante.', 'No specific tree assigned in this variant.')}
                        </div>
                      )}
                    </div>
                  )}

                  {activeVariant.mercenary.reinforcement && (
                    <div className="section-card">
                      <div className="merc-role-label">
                        {tr(lang, 'MERCENARIO DE REFUERZO', 'REINFORCEMENT MERCENARY')}
                      </div>
                      <div className="section-title" style={{ marginBottom: 8 }}>
                        <Sparkles size={16} /> {activeVariant.mercenary.reinforcement}
                      </div>
                      {activeVariant.mercenary.reinforcementTrigger && (
                        <div className="meta-badge gold" style={{ marginBottom: 12 }}>
                          {tr(lang, 'Condición de activación:', 'Trigger condition:')}{' '}
                          <strong>{activeVariant.mercenary.reinforcementTrigger}</strong>
                        </div>
                      )}
                      {activeVariant.mercenary.reinforcementSkill && (
                        <div className="skill-card" style={{ maxWidth: 680 }}>
                          {activeVariant.mercenary.reinforcementSkill.iconUrl && (
                            <img
                              src={activeVariant.mercenary.reinforcementSkill.iconUrl}
                              alt={activeVariant.mercenary.reinforcementSkill.name}
                              className="skill-icon"
                              loading="lazy"
                              decoding="async"
                            />
                          )}
                          <div style={{ minWidth: 0 }}>
                            <div className="skill-name">{activeVariant.mercenary.reinforcementSkill.name}</div>
                            {activeVariant.mercenary.reinforcementSkill.description && (
                              <div className="skill-desc">{activeVariant.mercenary.reinforcementSkill.description}</div>
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </>
              ) : (
                <div className="section-card">
                  <div className="section-title">
                    <Users size={16} /> {tr(lang, 'Mercenarios', 'Mercenaries')}
                  </div>
                  <div style={{ fontSize: 13, color: '#706980' }}>
                    {tr(lang, 'Sin mercenarios configurados en esta variante.', 'No mercenaries configured in this variant.')}
                  </div>
                </div>
              )}
            </>
          )}

          {section === 'warplans_season' && (
            <>
              {warPlans.length > 0 && activeWarPlan && (
                <div className="section-card">
                  <div className="section-header-row" style={{ marginBottom: 12 }}>
                    <div className="section-title" style={{ marginBottom: 0 }}>
                      <Flame size={16} /> {tr(lang, 'Planes de Guerra', 'War Plans')} — {activeWarPlan.title} ({activeWarPlan.totalPoints} pts)
                    </div>
                    <div className="step-pills">
                      <button
                        className={`step-pill ${warPlanView === 'interactive' ? 'active' : ''}`}
                        onClick={() => setWarPlanView('interactive')}
                      >
                        <Network size={12} /> {tr(lang, 'Árbol interactivo', 'Interactive Tree')}
                      </button>
                      <button
                        className={`step-pill ${warPlanView === 'list' ? 'active' : ''}`}
                        onClick={() => setWarPlanView('list')}
                      >
                        <LayoutGrid size={12} /> {tr(lang, 'Lista', 'List')}
                      </button>
                    </div>
                  </div>

                  <div className="warplan-tabs">
                    {warPlans.map((wp, idx) => (
                      <button
                        key={wp.id}
                        className={`warplan-pill ${warPlanIdx === idx ? 'active' : ''}`}
                        onClick={() => setWarPlanIdx(idx)}
                      >
                        {wp.iconUrl && (
                          <img src={wp.iconUrl} alt={wp.title} className="warplan-pill-icon" loading="lazy" decoding="async" />
                        )}
                        <span>{wp.title}</span>
                        <span className="chip-count">({wp.totalPoints})</span>
                      </button>
                    ))}
                  </div>

                  {warPlanView === 'interactive' ? (
                    <InteractiveNodeTree
                      graph={activeWarPlan}
                      height={540}
                      lang={lang}
                      title={`${tr(lang, 'Plan de Guerra', 'War Plan')} · ${activeWarPlan.title}`}
                      selectorsBarFullscreenOnly
                      selectorsBar={renderBoardSelectors(
                        warPlans.length > 1 ? (
                          <div className="board-selector-group">
                            <span className="board-selector-label">Plan:</span>
                            {warPlans.map((wp, idx) => (
                              <button
                                key={wp.id}
                                className={`step-pill ${warPlanIdx === idx ? 'active' : ''}`}
                                onClick={() => setWarPlanIdx(idx)}
                              >
                                {wp.title} ({wp.totalPoints})
                              </button>
                            ))}
                          </div>
                        ) : undefined
                      )}
                    />
                  ) : (
                    <div className="skills-grid" style={{ marginTop: 12 }}>
                      {activeWarPlan.nodes
                        .filter((n) => n.ranks > 0 && n.kind !== 'root')
                        .sort((a, b) => b.ranks - a.ranks)
                        .map((node) => (
                          <div key={node.key} className="skill-card">
                            {node.iconUrl && (
                              <img src={node.iconUrl} alt={node.name} className="skill-icon" loading="lazy" decoding="async" />
                            )}
                            <div style={{ minWidth: 0 }}>
                              <div className="skill-name">
                                {node.name}
                                <span className="rank-badge">
                                  {node.maxRanks ? `${node.ranks}/${node.maxRanks}` : `×${node.ranks}`}
                                </span>
                              </div>
                              {node.description && <div className="skill-desc">{node.description}</div>}
                            </div>
                          </div>
                        ))}
                    </div>
                  )}
                </div>
              )}

              {activeVariant.seasonalMechanics && activeVariant.seasonalMechanics.length > 0 && (
                <div className="section-card">
                  <div className="section-title">
                    <Sparkles size={16} /> {tr(lang, 'Mecánicas de Temporada', 'Seasonal Mechanics')} ({activeVariant.seasonalMechanics.length})
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                    {activeVariant.seasonalMechanics.map((grp) => (
                      <div key={grp.id}>
                        <div className="subsection-label">
                          {grp.subtitle ? `${grp.subtitle} · ` : ''}{grp.title}
                        </div>
                        <div className="skills-grid">
                          {grp.entries.map((entry, idx) => (
                            <div key={`${grp.id}-${idx}`} className="skill-card">
                              {entry.iconUrl && (
                                <img src={entry.iconUrl} alt={entry.name} className="skill-icon" loading="lazy" decoding="async" />
                              )}
                              <div style={{ minWidth: 0 }}>
                                <div className="skill-name">
                                  {entry.name}
                                  {entry.ranks && entry.ranks > 1 ? (
                                    <span className="rank-badge">×{entry.ranks}</span>
                                  ) : null}
                                </div>
                                {entry.description && <div className="skill-desc">{entry.description}</div>}
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {data.extraGuideSections && data.extraGuideSections.length > 0 && (
                <>
                  {data.translatingNotes && (
                    <div className="translating-banner">
                      <Loader2 size={14} className="spin" color="#e0a94c" />
                      <span>
                        {tr(
                          lang,
                          'Traduciendo secciones de temporada al español en segundo plano...',
                          'Translating seasonal sections in background...'
                        )}
                      </span>
                    </div>
                  )}
                  {data.extraGuideSections.map((sec, idx) => (
                    <div key={`extra-${idx}`} className="section-card">
                      <div className="section-title"><Flame size={16} /> {sec.heading}</div>
                      <div className="prose-block">{sec.text}</div>
                    </div>
                  ))}
                </>
              )}
            </>
          )}

          {section === 'aspects_stats' && (
            <>
              <div className="section-card">
                <div className="section-title">
                  <Sparkles size={16} /> {tr(lang, 'Aspectos y Poderes Únicos Requeridos', 'Required Aspects & Unique Powers')} ({activeVariant.name})
                </div>
                <div className="gear-grid">
                  {activeVariant.aspectsSummary.map((entry, idx) => (
                    <div key={idx} className="gear-card rarity-legendary">
                      <div className="gear-slot-label">{entry.slotName}</div>
                      <div className="gear-aspect-title" style={{ fontSize: 14 }}>
                        {entry.aspect.name}
                      </div>
                      <div className="gear-aspect-desc">{entry.aspect.description}</div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="section-card">
                <div className="section-title">
                  <BarChart3 size={16} /> {tr(lang, 'Prioridad de Estadísticas (Frecuencia en Equipo)', 'Stat Priority (Gear Frequency)')}
                </div>
                <div className="stats-grid">
                  {activeVariant.statPriorities.map((st) => (
                    <div key={st.name} className="stat-card">
                      <div className="stat-top">
                        <span className="stat-name">{st.name}</span>
                        <span className="stat-count">
                          {st.count} {st.count === 1 ? tr(lang, 'pieza', 'slot') : tr(lang, 'piezas', 'slots')}
                        </span>
                      </div>
                      <div className="stat-slots">{st.slots.join(' · ')}</div>
                    </div>
                  ))}
                </div>
              </div>
            </>
          )}

          {section === 'notes' && (
            <>
              {data.translatingNotes && (
                <div className="translating-banner">
                  <Loader2 size={14} className="spin" color="#e0a94c" />
                  <span>
                    {tr(
                      lang,
                      'Traduciendo notas y FAQs al español en segundo plano...',
                      'Translating notes and FAQs in background...'
                    )}
                  </span>
                </div>
              )}
              {activeVariant.notes.equipment && (
                <div className="section-card">
                  <div className="section-title">{tr(lang, 'Notas de Equipamiento', 'Equipment Notes')}</div>
                  <div className="prose-block">{activeVariant.notes.equipment}</div>
                </div>
              )}
              {activeVariant.notes.skills && (
                <div className="section-card">
                  <div className="section-title">{tr(lang, 'Notas de Habilidades', 'Skills Notes')}</div>
                  <div className="prose-block">{activeVariant.notes.skills}</div>
                </div>
              )}
              {activeVariant.notes.paragon && (
                <div className="section-card">
                  <div className="section-title">{tr(lang, 'Notas de Paragón', 'Paragon Notes')}</div>
                  <div className="prose-block">{activeVariant.notes.paragon}</div>
                </div>
              )}
              {activeVariant.faqs.length > 0 && (
                <div className="section-card">
                  <div className="section-title">{tr(lang, 'Preguntas Frecuentes (FAQ)', 'Frequently Asked Questions (FAQ)')}</div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                    {activeVariant.faqs.map((faq, idx) => (
                      <div key={idx} className="changelog-entry">
                        <div className="changelog-date">{faq.title}</div>
                        <div className="prose-block">{faq.answer}</div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
              {data.changelog.length > 0 && (
                <div className="section-card">
                  <div className="section-title">{tr(lang, 'Historial de Cambios', 'Changelog')}</div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                    {data.changelog.map((c, idx) => (
                      <div key={idx} className="changelog-entry">
                        <div className="changelog-date">{c.date}</div>
                        <div className="prose-block">{c.text}</div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}
        </>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {data.translatingNotes && (
            <div className="translating-banner">
              <Loader2 size={14} className="spin" color="#e0a94c" />
              <span>
                {tr(
                  lang,
                  'Traduciendo contenido de la guía al español en segundo plano...',
                  'Translating guide content in background...'
                )}
              </span>
            </div>
          )}
          {data.fallbackSections.map((sec, idx) => (
            <div key={idx} className="section-card">
              <div className="section-title">{sec.heading}</div>
              <div className="prose-block">{sec.text}</div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
