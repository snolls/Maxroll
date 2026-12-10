import React, { useEffect, useState } from 'react';
import {
  BookOpen,
  Camera,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  Crown,
  Flame,
  Globe,
  Hammer,
  Hexagon,
  Keyboard,
  Shield,
  Skull,
  Sparkles,
  Swords,
  Trophy,
  Wand2,
  X,
} from 'lucide-react';
import { GameLanguage } from '../types/maxroll';
import { formatAcceleratorLabel } from './ItemScannerView';
import { tr } from '../i18n/ui';

export interface GuideQuickActions {
  onGoTierLists: () => void;
  onGoBosses: () => void;
  onGoFarming: () => void;
  onOpenHotkeyModal: () => void;
}

export interface WhatsNewItem {
  version: string; // semver when introduced, e.g. '1.0.29'
  icon: 'scanner' | 'swords' | 'mouse' | 'guide' | 'farm';
  titleEs: string;
  titleEn: string;
  descEs: string;
  descEn: string;
  guideStep?: number;
  actionKind?: 'hotkey' | 'farming' | 'bosses' | 'tierlists';
  actionLabelEs?: string;
  actionLabelEn?: string;
}

/**
 * Versioned user-facing feature highlights.
 * On app updates, ONLY entries newer than the user's last seen version appear automatically.
 */
export const WHATS_NEW_ITEMS: WhatsNewItem[] = [
  {
    version: '1.0.29',
    icon: 'scanner',
    titleEs: 'Analizador de Objetos en vivo (OCR 100% local)',
    titleEn: 'Live Item Scanner (100% Local OCR)',
    descEs:
      'Pulsa tu atajo sobre cualquier objeto en Diablo IV para ver al instante si quedártelo, qué cambiar en el Ocultista, Templados, Aspecto, calidad real de rolls (con Calidad 25, Afijos Superiores ★ y objetos Horádricos ✦) y etiquetas claras (CLAVE / MAXIMIZAR / TEMPLADO / HORÁDRICO / NO SIRVE).',
    descEn:
      'Press your hotkey over any item in Diablo IV to get an instant keep/enchant/salvage verdict, step-by-step NPC craft plan, Quality-25 / Greater Affix (★) / Horadric (✦) support, and clear badges.',
    guideStep: 3,
  },
  {
    version: '1.0.29',
    icon: 'swords',
    titleEs: 'Comparador automático Equipado vs Bolsa',
    titleEn: 'Automatic Equipped vs Bag Comparator',
    descEs:
      'Al pasar el ratón por la bolsa con el comparador de Diablo IV abierto, escanea los dos objetos a la vez y compara su potencial real tras craftear para decirte directamente cuál es mejor.',
    descEn:
      'Hovering a bag item with Diablo IV Compare Mode open scans both tooltips together and compares true crafted potential to tell you which piece wins.',
    guideStep: 3,
  },
  {
    version: '1.0.29',
    icon: 'mouse',
    titleEs: 'Cualquier tecla, combinación o botón del ratón',
    titleEn: 'Any Key, Combo, or Mouse Button Binding',
    descEs:
      'Configura cualquier tecla del teclado, teclado numérico o botón del ratón (Botón Central, Lateral 4/5 o Alt+Clic) desde la barra superior.',
    descEn:
      'Bind any keyboard key, numpad key, combo, or mouse button (Middle, Mouse 4/5, Alt+Click) directly from the top bar.',
    actionKind: 'hotkey',
    actionLabelEs: 'Configurar tecla o botón',
    actionLabelEn: 'Configure key or button',
  },
  {
    version: '1.0.29',
    icon: 'guide',
    titleEs: 'Guía Interactiva siempre disponible',
    titleEn: 'Always-Available Interactive Guide',
    descEs:
      'Accede en cualquier momento desde el botón "? Guía" de la barra superior para consultar demos interactivas de todos los módulos.',
    descEn:
      'Open "? Guide" in the top bar anytime for interactive demos of every module.',
  },
];

export function compareSemverSimple(a: string, b: string): number {
  const pa = a.replace(/^v/i, '').split('.').map((n) => parseInt(n, 10) || 0);
  const pb = b.replace(/^v/i, '').split('.').map((n) => parseInt(n, 10) || 0);
  for (let i = 0; i < 3; i++) {
    const d = (pa[i] || 0) - (pb[i] || 0);
    if (d !== 0) return d;
  }
  return 0;
}

export function getNewFeaturesSince(lastSeenVersion: string, currentVersion: string): WhatsNewItem[] {
  return WHATS_NEW_ITEMS.filter(
    (item) =>
      compareSemverSimple(item.version, lastSeenVersion) > 0 &&
      compareSemverSimple(item.version, currentVersion) <= 0
  );
}

interface InteractiveGuideModalProps {
  open: boolean;
  mode: 'full' | 'whats_new';
  currentVersion: string;
  whatsNewItems?: WhatsNewItem[];
  lang: GameLanguage;
  currentHotkey: string;
  initialStep?: number;
  onClose: () => void;
  onSwitchToFullGuide?: () => void;
  actions: GuideQuickActions;
}

type DemoTagKey = 'clave' | 'maximizar' | 'templado' | 'horadrico' | 'nosirve' | 'obtenido' | 'maxeado';

export const InteractiveGuideModal: React.FC<InteractiveGuideModalProps> = ({
  open,
  mode,
  currentVersion,
  whatsNewItems = [],
  lang,
  currentHotkey,
  initialStep = 0,
  onClose,
  onSwitchToFullGuide,
  actions,
}) => {
  const [step, setStep] = useState(initialStep);
  const [selectedTag, setSelectedTag] = useState<DemoTagKey>('clave');
  const [demoGearState, setDemoGearState] = useState<'pending' | 'obtained' | 'maxed'>('pending');

  useEffect(() => {
    if (open) {
      setStep(initialStep);
    }
  }, [open, initialStep]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if (mode === 'full' && e.key === 'ArrowRight') {
        e.preventDefault();
        setStep((s) => Math.min(5, s + 1));
      } else if (mode === 'full' && e.key === 'ArrowLeft') {
        e.preventDefault();
        setStep((s) => Math.max(0, s - 1));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, mode, onClose]);

  if (!open) return null;

  const renderWhatsNewIcon = (icon: WhatsNewItem['icon']) => {
    switch (icon) {
      case 'scanner':
        return <Camera size={16} color="#fde047" />;
      case 'swords':
        return <Swords size={16} color="#4ade80" />;
      case 'mouse':
        return <Keyboard size={16} color="#38bdf8" />;
      case 'farm':
        return <ClipboardList size={16} color="#fb923c" />;
      default:
        return <Sparkles size={16} color="#f5c76b" />;
    }
  };

  if (mode === 'whats_new') {
    const itemsToShow = whatsNewItems.length > 0 ? whatsNewItems : WHATS_NEW_ITEMS;
    return (
      <div className="modal-backdrop" onClick={onClose}>
        <div className="modal-panel guide-modal" onClick={(e) => e.stopPropagation()}>
          <div className="modal-header">
            <div style={{ display: 'flex', alignItems: 'center', gap: 9, fontWeight: 800, fontSize: 16 }}>
              <Sparkles size={18} color="#fde047" />
              <span>
                {tr(
                  lang,
                  `Novedades de Sanctuary Codex v${currentVersion}`,
                  `What’s New in Sanctuary Codex v${currentVersion}`
                )}
              </span>
            </div>
            <button className="btn btn-ghost" style={{ padding: 4 }} onClick={onClose} aria-label={tr(lang, 'Cerrar', 'Close')}>
              <X size={16} />
            </button>
          </div>

          <div className="modal-body guide-modal-body">
            <p className="guide-lead" style={{ marginBottom: 14 }}>
              {tr(
                lang,
                'Estas son las funciones nuevas añadidas en esta actualización:',
                'Here are the new features added in this update:'
              )}
            </p>

            <div className="scanner-steps-list">
              {itemsToShow.map((item, idx) => (
                <div key={`${item.version}-${idx}`} className="scanner-step-card status-todo">
                  <div className="scanner-step-icon">{renderWhatsNewIcon(item.icon)}</div>
                  <div className="scanner-step-body">
                    <div className="scanner-step-head">
                      <span className="scanner-step-badge status-todo">v{item.version}</span>
                      <strong className="scanner-step-title">
                        {tr(lang, item.titleEs, item.titleEn)}
                      </strong>
                    </div>
                    <div className="scanner-step-detail">
                      {tr(lang, item.descEs, item.descEn)}
                    </div>
                    {(item.guideStep !== undefined || item.actionKind) && (
                      <div className="scanner-step-extra" style={{ marginTop: 7 }}>
                        {item.actionKind === 'hotkey' && (
                          <button
                            type="button"
                            className="step-pill active"
                            onClick={() => {
                              onClose();
                              actions.onOpenHotkeyModal();
                            }}
                          >
                            <Keyboard size={12} />{' '}
                            {tr(lang, item.actionLabelEs || 'Configurar', item.actionLabelEn || 'Configure')}
                          </button>
                        )}
                        {item.guideStep !== undefined && onSwitchToFullGuide && (
                          <button
                            type="button"
                            className="step-pill"
                            onClick={() => {
                              setStep(item.guideStep!);
                              onSwitchToFullGuide();
                            }}
                          >
                            <BookOpen size={12} /> {tr(lang, 'Ver tutorial interactivo', 'Open interactive tutorial')}
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="guide-modal-footer">
            {onSwitchToFullGuide ? (
              <button type="button" className="btn" onClick={onSwitchToFullGuide}>
                <BookOpen size={14} /> {tr(lang, 'Ver guía completa (6 pasos)', 'View full guide (6 steps)')}
              </button>
            ) : (
              <span />
            )}
            <button type="button" className="btn btn-gold" onClick={onClose}>
              <Check size={14} /> {tr(lang, '¡Genial, entendido!', 'Got it!')}
            </button>
          </div>
        </div>
      </div>
    );
  }

  const hotkeyLabel = formatAcceleratorLabel(currentHotkey || 'F8', lang);

  const chapters = [
    {
      id: 'tierlists',
      icon: <Trophy size={14} />,
      short: tr(lang, '1. Tier Lists', '1. Tier Lists'),
      title: tr(lang, 'Explora las Tier Lists en vivo y guarda tus favoritas', 'Browse Live Tier Lists & Favorites'),
    },
    {
      id: 'boards',
      icon: <Hexagon size={14} />,
      short: tr(lang, '2. Tableros', '2. Boards'),
      title: tr(lang, 'Guías de Build, Progresión y Tableros Interactivos', 'Build Guides, Progression & Interactive Boards'),
    },
    {
      id: 'gear',
      icon: <Shield size={14} />,
      short: tr(lang, '3. Equipo', '3. Gear'),
      title: tr(lang, 'Maximización (↑), Obtenido y Maxeado sincronizados', 'Masterworking (↑), Obtained & Maxed Sync'),
    },
    {
      id: 'scanner',
      icon: <Camera size={14} />,
      short: tr(lang, '4. Escáner D4', '4. Item Scanner'),
      title: tr(lang, 'Analiza y compara tus objetos en vivo desde Diablo IV', 'Scan & Compare Items Live from Diablo IV'),
    },
    {
      id: 'farming',
      icon: <Skull size={14} />,
      short: tr(lang, '5. Jefes y Farmeo', '5. Bosses & Farm'),
      title: tr(lang, 'Target Farming de Jefes y tu Lista de Farmeo', 'Boss Target Farming & Farming Checklist'),
    },
    {
      id: 'tips',
      icon: <Globe size={14} />,
      short: tr(lang, '6. Idioma y Tips', '6. Lang & Tips'),
      title: tr(lang, 'Idioma oficial ES/EN, Auto-sync y Actualizaciones', 'Official ES/EN Language, Auto-sync & Updates'),
    },
  ];

  const tagExplanations: Record<DemoTagKey, { badge: string; cls: string; desc: string }> = {
    clave: {
      badge: tr(lang, '✓ CLAVE', '✓ CORE'),
      cls: 'kind-bis',
      desc: tr(
        lang,
        'Esta estadística la pide exactamente tu build. Cuantas más tengas en verde y con mayor % de roll, mejor es la pieza.',
        'This stat is directly required by your build. More green core stats with higher roll % means a stronger piece.'
      ),
    },
    maximizar: {
      badge: tr(lang, '↑ MAXIMIZAR', '↑ MASTERWORK'),
      cls: 'kind-masterwork',
      desc: tr(
        lang,
        'Prioridad en naranja: es la estadística donde debes buscar los críticos de Maximización en el Herrero.',
        'Highlighted in orange: aim for your Blacksmith Masterworking crits on this stat.'
      ),
    },
    templado: {
      badge: tr(lang, '⚒ TEMPLADO', '⚒ TEMPER'),
      cls: 'kind-tempered',
      desc: tr(
        lang,
        'Afijo de Templado añadido en el Herrero que coincide con la receta recomendada de tu build.',
        'Tempered affix crafted at the Blacksmith that matches your build recommendation.'
      ),
    },
    horadrico: {
      badge: tr(lang, '✦ HORÁDRICO', '✦ HORADRIC'),
      cls: 'kind-horadric',
      desc: tr(
        lang,
        'Afijo especial de temporada en objetos Horádricos. Es independiente del Templado (puedes aplicar tu Templado aparte en el Herrero).',
        'Special seasonal affix on Horadric items. Tracked separately from your Blacksmith Tempering slot.'
      ),
    },
    nosirve: {
      badge: tr(lang, '✕ NO SIRVE', '✕ UNWANTED'),
      cls: 'kind-extra',
      desc: tr(
        lang,
        'Tu build no usa esta estadística. Si solo tienes 1 en rojo, llévala al Ocultista para reencantarla por la que falta.',
        'Not used by your build. If you only have 1 red stat, take it to the Occultist to enchant it into the missing core stat.'
      ),
    },
    obtenido: {
      badge: tr(lang, '✓ Obtenido', '✓ Obtained'),
      cls: 'demo-obtained',
      desc: tr(
        lang,
        'Marca la pieza en verde cuando ya la tienes equipada o en alijo. Se sincroniza automáticamente entre Inicial, Juego medio y Endgame.',
        'Marks the item green once you own it. Automatically syncs across Starter, Midgame, and Endgame variants.'
      ),
    },
    maxeado: {
      badge: tr(lang, '♛ Maxeado', '♛ Maxed'),
      cls: 'demo-maxed',
      desc: tr(
        lang,
        'Marca la pieza en dorado cuando ya es perfecta (buenos rolls, Templado y Maximización terminada) para ver qué te falta por pulir.',
        'Marks the item gold when fully finished (great rolls, Tempers, and Masterworking done).'
      ),
    },
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-panel guide-modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 9, fontWeight: 800, fontSize: 16 }}>
            <BookOpen size={18} color="#f5c76b" />
            <span>{tr(lang, 'Guía Interactiva de Sanctuary Codex', 'Sanctuary Codex Interactive Guide')}</span>
            <span className="meta-badge gold" style={{ fontSize: 11 }}>
              {step + 1} / {chapters.length}
            </span>
          </div>
          <button className="btn btn-ghost" style={{ padding: 4 }} onClick={onClose} aria-label={tr(lang, 'Cerrar', 'Close')}>
            <X size={16} />
          </button>
        </div>

        {/* Interactive chapter pills */}
        <div className="guide-chapter-bar">
          {chapters.map((ch, idx) => (
            <button
              key={ch.id}
              type="button"
              className={`guide-chapter-pill ${idx === step ? 'active' : idx < step ? 'visited' : ''}`}
              onClick={() => setStep(idx)}
            >
              {ch.icon}
              <span>{ch.short}</span>
            </button>
          ))}
        </div>

        <div className="modal-body guide-modal-body">
          <div className="guide-step-heading">{chapters[step].title}</div>

          {/* STEP 0: TIER LISTS */}
          {step === 0 && (
            <div className="guide-content-stack">
              <p className="guide-lead">
                {tr(
                  lang,
                  'Usa las pestañas superiores (Endgame General, Leveling, Pit & Tower Push, Speedfarming y Bossing) para ver el meta actualizado en directo de Maxroll.gg sin anuncios ni pestañas pesadas.',
                  'Use the top tabs (Endgame General, Leveling, Pit & Tower Push, Speedfarming, Bossing) to browse the live Maxroll.gg meta with zero ads or browser lag.'
                )}
              </p>

              <div className="guide-cards-grid">
                <div className="guide-mini-card">
                  <div className="guide-mini-title">
                    <Sparkles size={14} color="#fde047" /> {tr(lang, 'Filtra en segundos', 'Filter in seconds')}
                  </div>
                  <p>
                    {tr(
                      lang,
                      'Busca por nombre en español o inglés (ej. "Carga con escudo" o "Shield Charge"), filtra por clase o marca Subiendo / Nuevas / Favoritas.',
                      'Search in Spanish or English, filter by class, or filter by Rising / New / Favorites.'
                    )}
                  </p>
                </div>
                <div className="guide-mini-card">
                  <div className="guide-mini-title">
                    <Trophy size={14} color="#fb923c" /> {tr(lang, 'Abre varias builds a la vez', 'Open multiple builds at once')}
                  </div>
                  <p>
                    {tr(
                      lang,
                      'Cada build se abre en su propia pestaña superior para que puedas alternar entre tu build actual y otras sin perder lo que estabas mirando.',
                      'Each build opens in its own top tab so you can jump between builds without losing your spot.'
                    )}
                  </p>
                </div>
              </div>

              <div className="guide-action-bar">
                <button
                  type="button"
                  className="btn btn-gold"
                  onClick={() => {
                    onClose();
                    actions.onGoTierLists();
                  }}
                >
                  <Trophy size={14} /> {tr(lang, 'Ir a Tier Lists ahora', 'Go to Tier Lists now')}
                </button>
              </div>
            </div>
          )}

          {/* STEP 1: BUILD BOARDS */}
          {step === 1 && (
            <div className="guide-content-stack">
              <p className="guide-lead">
                {tr(
                  lang,
                  'Dentro de cualquier build elige primero tu fase de Progresión (Inicial, Juego medio, Endgame o Push): cambiar de fase actualiza automáticamente habilidades, equipo, Paragón, mercenarios y prioridades.',
                  'Inside any build, pick your Progression variant first (Starter, Midgame, Endgame, Push): skills, gear, Paragon, mercenaries, and priorities update instantly.'
                )}
              </p>

              <div className="guide-cards-grid">
                <div className="guide-mini-card">
                  <div className="guide-mini-title">
                    <Hexagon size={14} color="#f5c76b" /> {tr(lang, 'Tableros 1:1 interactivos', 'Interactive 1:1 Boards')}
                  </div>
                  <p>
                    {tr(
                      lang,
                      'Árbol de Habilidades, Paragón, Mercenarios y Planes de Guerra usan los tableros originales. Arrastra para mover, usa la rueda para zoom y pasa el ratón por cualquier nodo para leer su descripción completa.',
                      'Skill Tree, Paragon, Mercenaries, and War Plans use original boards. Drag to pan, scroll to zoom, and hover any node for full descriptions.'
                    )}
                  </p>
                </div>
                <div className="guide-mini-card">
                  <div className="guide-mini-title">
                    <Flame size={14} color="#fb923c" /> {tr(lang, 'Pantalla completa y filtros', 'Fullscreen & Filters')}
                  </div>
                  <p>
                    {tr(
                      lang,
                      'Pulsa "Pantalla completa" en cualquier tablero para inspeccionarlo cómodamente (pulsa Esc para salir) o activa "Ver solo asignados" para centrarte en los puntos activos.',
                      'Click "Fullscreen" on any board (press Esc to exit) or toggle "Assigned only" to focus on active nodes.'
                    )}
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* STEP 2: GEAR & PROGRESS (INTERACTIVE DEMO!) */}
          {step === 2 && (
            <div className="guide-content-stack">
              <p className="guide-lead">
                {tr(
                  lang,
                  'En la pestaña Equipo puedes llevar el control visual de qué piezas ya tienes y cuáles están perfeccionadas. Prueba aquí mismo cómo cambian los botones:',
                  'In the Gear tab you can visually track what you already own vs what is fully maxed. Try clicking the interactive demo buttons below:'
                )}
              </p>

              <div className={`guide-interactive-demo-box state-${demoGearState}`}>
                <div className="guide-demo-item-head">
                  <div>
                    <div className="guide-demo-slot">{tr(lang, 'BOTAS · LEGENDARIO', 'BOOTS · LEGENDARY')}</div>
                    <div className="guide-demo-name">
                      {tr(lang, 'Botas de asunto espinoso', 'Boots of Bristling Aspect')}
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                    <button
                      type="button"
                      className={`gear-st-btn obtained ${demoGearState === 'obtained' ? 'active' : ''}`}
                      onClick={() => setDemoGearState((s) => (s === 'obtained' ? 'pending' : 'obtained'))}
                    >
                      <Check size={12} /> {tr(lang, 'Obtenido', 'Obtained')}
                    </button>
                    <button
                      type="button"
                      className={`gear-st-btn maxed ${demoGearState === 'maxed' ? 'active' : ''}`}
                      onClick={() => setDemoGearState((s) => (s === 'maxed' ? 'pending' : 'maxed'))}
                    >
                      <Crown size={12} /> {tr(lang, 'Maxeado', 'Maxed')}
                    </button>
                  </div>
                </div>
                <div className="guide-demo-caption">
                  {demoGearState === 'pending' &&
                    tr(
                      lang,
                      'Estado: Pendiente — Haz clic en "Obtenido" o "Maxeado" arriba para probar cómo se resalta la tarjeta.',
                      'Status: Pending — Click "Obtained" or "Maxed" above to preview the highlight.'
                    )}
                  {demoGearState === 'obtained' &&
                    tr(
                      lang,
                      '✓ Estado: Obtenido (verde) — Ya tienes la pieza. Se marcará automáticamente también en el resto de variantes (Juego medio, Endgame...) y en Jefes si es un Único.',
                      '✓ Status: Obtained (green) — Synced across all progression variants and Bosses automatically.'
                    )}
                  {demoGearState === 'maxed' &&
                    tr(
                      lang,
                      '♛ Estado: Maxeado (dorado) — Pieza terminada con buenos rolls y Maximización (↑). Tu barra de progreso dual se rellena en oro.',
                      '♛ Status: Maxed (gold) — Finished piece with great rolls and Masterworking (↑).'
                    )}
                </div>
              </div>

              <div className="guide-mini-card">
                <div className="guide-mini-title">
                  <Hammer size={14} color="#fb923c" /> {tr(lang, 'Indicadores clave del equipo', 'Key Gear Indicators')}
                </div>
                <div className="guide-inline-legend">
                  <span><strong style={{ color: '#fb923c' }}>↑ Naranja</strong> = {tr(lang, 'Prioridad al Maximizar en Herrero', 'Masterworking priority')}</span>
                  <span><strong style={{ color: '#38bdf8' }}>⚒ Azul</strong> = {tr(lang, 'Afijo Templado', 'Tempered affix')}</span>
                  <span><strong style={{ color: '#fde047' }}>★ Dorado</strong> = {tr(lang, 'Afijo Superior (GA)', 'Greater Affix (GA)')}</span>
                </div>
              </div>
            </div>
          )}

          {/* STEP 3: LIVE ITEM SCANNER (INTERACTIVE TAG EXPLORER!) */}
          {step === 3 && (
            <div className="guide-content-stack">
              <p className="guide-lead">
                {tr(
                  lang,
                  'El Analizador captura la pantalla bajo demanda de forma 100% local y segura (sin tocar Diablo IV) y te dice al instante si te conviene quedarte el objeto, qué reencantar o si mejora al que llevas equipado.',
                  'The Item Scanner captures a single on-demand frame 100% locally (zero game interaction) and instantly tells you whether to keep, enchant, salvage, or swap an item.'
                )}
              </p>

              <div className="guide-steps-3">
                <div className="guide-step-pill-box">
                  <span className="guide-step-num">1</span>
                  <div>
                    <strong>{tr(lang, 'Elige tu tecla o botón del ratón', 'Pick your key or mouse button')}</strong>
                    <p>
                      {tr(
                        lang,
                        `Atajo actual: ${hotkeyLabel}. Puedes usar cualquier tecla, combinación o botón del ratón (Rueda, Lateral 4/5, Alt+Clic).`,
                        `Current binding: ${hotkeyLabel}. Works with any key, combo, or mouse button (Middle, Mouse 4/5, Alt+Click).`
                      )}
                    </p>
                  </div>
                </div>
                <div className="guide-step-pill-box">
                  <span className="guide-step-num">2</span>
                  <div>
                    <strong>{tr(lang, 'Pasa el ratón en Diablo IV y pulsa', 'Hover in Diablo IV & press')}</strong>
                    <p>
                      {tr(
                        lang,
                        'Si abres tu Bolsa con el comparador (Equipado + Nuevo al lado), escanea AMBOS a la vez y te dice cuál tiene mejor potencial tras craftear.',
                        'Hovering a bag item with Compare Mode open scans BOTH tooltips at once and tells you which has higher crafted potential.'
                      )}
                    </p>
                  </div>
                </div>
                <div className="guide-step-pill-box">
                  <span className="guide-step-num">3</span>
                  <div>
                    <strong>{tr(lang, 'Sigue el Plan paso a paso', 'Follow the Step-by-Step Plan')}</strong>
                    <p>
                      {tr(
                        lang,
                        'Te indica exactamente qué hacer en Ocultista (Reencantar / Aspecto), Herrero (Templado / Calidad) y Joyero, teniendo en cuenta Calidad 25.',
                        'Shows exact actions at the Occultist, Blacksmith, and Jeweler while adjusting roll % for Quality 25.'
                      )}
                    </p>
                  </div>
                </div>
              </div>

              {/* Interactive Tag Meaning Explorer */}
              <div className="guide-mini-card">
                <div className="guide-mini-title">
                  <Wand2 size={14} color="#f5c76b" />{' '}
                  {tr(lang, 'Haz clic en cada etiqueta para ver qué significa:', 'Click any badge to see what it means:')}
                </div>
                <div className="guide-demo-tags-row">
                  {(Object.keys(tagExplanations) as DemoTagKey[]).map((key) => {
                    const item = tagExplanations[key];
                    return (
                      <button
                        key={key}
                        type="button"
                        className={`guide-demo-tag-btn ${item.cls} ${selectedTag === key ? 'active' : ''}`}
                        onClick={() => setSelectedTag(key)}
                      >
                        {item.badge}
                      </button>
                    );
                  })}
                </div>
                <div className="guide-demo-tag-desc">{tagExplanations[selectedTag].desc}</div>
              </div>

              <div className="guide-tip-strip">
                <Swords size={14} color="#fde047" />
                <span>
                  {tr(
                    lang,
                    'Consejo: usa Diablo IV en "Ventana sin bordes". Con 1 solo monitor usa el botón "Capturar en 3s". Si un objeto tiene scroll ("Desplazar hacia abajo"), suelta Shift para verlo completo.',
                    'Tip: run Diablo IV in Windowed Fullscreen. On a single monitor use "Capture in 3s". If a tooltip scrolls, release Shift to capture it cleanly.'
                  )}
                </span>
              </div>

              <div className="guide-action-bar">
                <button
                  type="button"
                  className="btn btn-gold"
                  onClick={() => {
                    onClose();
                    actions.onOpenHotkeyModal();
                  }}
                >
                  <Keyboard size={14} />{' '}
                  {tr(lang, 'Configurar tecla o botón del ratón ahora', 'Configure key or mouse button now')}
                </button>
              </div>
            </div>
          )}

          {/* STEP 4: BOSSES & FARMING CHECKLIST */}
          {step === 4 && (
            <div className="guide-content-stack">
              <p className="guide-lead">
                {tr(
                  lang,
                  'No vuelvas a buscar en Google dónde cae un Único o qué te falta por farmear: todo está conectado entre Builds, Jefes y tu Lista de Farmeo.',
                  'Never Google Unique drop tables again: Builds, Bosses, and your Farming Checklist stay automatically synced.'
                )}
              </p>

              <div className="guide-cards-grid">
                <div className="guide-mini-card">
                  <div className="guide-mini-title">
                    <Skull size={14} color="#f87171" /> {tr(lang, 'Jefes y Target Farming', 'Bosses & Target Farming')}
                  </div>
                  <p>
                    {tr(
                      lang,
                      'Desde cualquier Único/Mítico de tu build pulsa "Farmear en: Jefe" para saltar directo a su guarida, ver qué llave pide y qué otros Únicos suelta.',
                      'Click "Farm at: Boss" on any Unique/Mythic in a build to jump straight to its lair, summon key, and loot table.'
                    )}
                  </p>
                </div>
                <div className="guide-mini-card">
                  <div className="guide-mini-title">
                    <ClipboardList size={14} color="#4ade80" /> {tr(lang, 'Lista de Farmeo en 1 clic', '1-Click Farming Checklist')}
                  </div>
                  <p>
                    {tr(
                      lang,
                      'En el equipo de tu build pulsa "+ Enviar pendientes a Farmeo" para crear tu lista de tareas, añade objetivos propios (glifos, materiales, jefes) y marca Obtenido/Maxeado.',
                      'Click "+ Add pending to Farming" inside any build to queue missing items, add custom tasks, and mark Obtained/Maxed.'
                    )}
                  </p>
                </div>
              </div>

              <div className="guide-action-bar">
                <button
                  type="button"
                  className="btn"
                  onClick={() => {
                    onClose();
                    actions.onGoBosses();
                  }}
                >
                  <Skull size={14} /> {tr(lang, 'Ir a Jefes', 'Go to Bosses')}
                </button>
                <button
                  type="button"
                  className="btn btn-gold"
                  onClick={() => {
                    onClose();
                    actions.onGoFarming();
                  }}
                >
                  <ClipboardList size={14} /> {tr(lang, 'Ir a Lista de Farmeo', 'Go to Farming Checklist')}
                </button>
              </div>
            </div>
          )}

          {/* STEP 5: LANGUAGE & AUTO-UPDATES */}
          {step === 5 && (
            <div className="guide-content-stack">
              <p className="guide-lead">
                {tr(
                  lang,
                  'Sanctuary Codex está pensado para acompañarte siempre en segundo plano con consumo mínimo y traducción oficial al español.',
                  'Sanctuary Codex is designed to run smoothly alongside Diablo IV with minimal overhead and official localization.'
                )}
              </p>

              <div className="guide-cards-grid">
                <div className="guide-mini-card">
                  <div className="guide-mini-title">
                    <Globe size={14} color="#38bdf8" /> {tr(lang, 'Selector ES / EN arriba', 'ES / EN Switcher')}
                  </div>
                  <p>
                    {tr(
                      lang,
                      'Cambia entre español e inglés en cualquier momento desde la esquina superior derecha. Los nombres de objetos, habilidades, glifos y aspectos usan los textos oficiales del juego.',
                      'Switch between Spanish and English anytime in the top-right bar using official in-game names for items, skills, glyphs, and aspects.'
                    )}
                  </p>
                </div>
                <div className="guide-mini-card">
                  <div className="guide-mini-title">
                    <CheckCircle2 size={14} color="#4ade80" /> {tr(lang, 'Siempre actualizada', 'Always Up to Date')}
                  </div>
                  <p>
                    {tr(
                      lang,
                      'Las builds se actualizan automáticamente desde Maxroll (con "Auto-sync pestañas: ON") y la app busca nuevas versiones periódicamente sin cerrar tu pantalla ni borrar tus accesos directos.',
                      'Builds auto-sync from Maxroll and the app checks for updates in the background without losing your open screen.'
                    )}
                  </p>
                </div>
              </div>

              <div className="guide-tip-strip">
                <BookOpen size={14} color="#f5c76b" />
                <span>
                  {tr(
                    lang,
                    'Puedes volver a abrir esta guía cuando quieras pulsando el botón "? Guía" en la barra superior.',
                    'You can reopen this guide anytime by clicking the "? Guide" button in the top bar.'
                  )}
                </span>
              </div>
            </div>
          )}
        </div>

        <div className="guide-modal-footer">
          <button
            type="button"
            className="btn"
            disabled={step === 0}
            onClick={() => setStep((s) => Math.max(0, s - 1))}
          >
            <ChevronLeft size={14} /> {tr(lang, 'Anterior', 'Previous')}
          </button>

          <div className="guide-dots">
            {chapters.map((c, idx) => (
              <button
                key={c.id}
                type="button"
                className={`guide-dot ${idx === step ? 'active' : ''}`}
                onClick={() => setStep(idx)}
                aria-label={c.short}
              />
            ))}
          </div>

          {step < chapters.length - 1 ? (
            <button type="button" className="btn btn-gold" onClick={() => setStep((s) => Math.min(chapters.length - 1, s + 1))}>
              {tr(lang, 'Siguiente', 'Next')} <ChevronRight size={14} />
            </button>
          ) : (
            <button type="button" className="btn btn-gold" onClick={onClose}>
              <Check size={14} /> {tr(lang, '¡Entendido, empezar!', 'Got it, let’s go!')}
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
