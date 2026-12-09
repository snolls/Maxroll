import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ZoomIn, ZoomOut, Maximize2, Minimize2, Crosshair, Expand } from 'lucide-react';
import { GameLanguage, ResolvedParagonBoard, ResolvedParagonBoardCell } from '../types/maxroll';
import { tr } from '../i18n/ui';

interface InteractiveParagonBoardProps {
  boards: ResolvedParagonBoard[];
  title?: string;
  selectorsBar?: React.ReactNode;
  lang?: GameLanguage;
}

interface HoveredNodeInfo {
  board: ResolvedParagonBoard;
  cell: ResolvedParagonBoardCell;
  clientX: number;
  clientY: number;
}

const TILE_PX = 64; // Native Maxroll Paragon tile size (21 * 64 = 1344px per board)

function getKindLabels(lang: GameLanguage): Record<ResolvedParagonBoardCell['kind'], { label: string; color: string }> {
  return {
    start: { label: tr(lang, 'Nodo Inicial', 'Start Node'), color: '#f5c76b' },
    normal: { label: tr(lang, 'Nodo Normal', 'Normal Node'), color: '#d6d0e4' },
    magic: { label: tr(lang, 'Nodo Mágico', 'Magic Node'), color: '#60a5fa' },
    rare: { label: tr(lang, 'Nodo Raro', 'Rare Node'), color: '#facc15' },
    legendary: { label: tr(lang, 'Nodo Legendario', 'Legendary Node'), color: '#fb923c' },
    socket: { label: tr(lang, 'Engarce de Glifo', 'Glyph Socket'), color: '#c084fc' },
    gate: { label: tr(lang, 'Portal de Tablero', 'Board Attachment Gate'), color: '#f8fafc' },
  };
}

function getNodeClasses(cell: ResolvedParagonBoardCell): string {
  const parts = ['d4orig-node'];
  if (cell.active) parts.push('d4orig-active');
  if (cell.kind === 'magic') parts.push('d4orig-r2');
  else if (cell.kind === 'rare') parts.push('d4orig-r3');
  else if (cell.kind === 'legendary') parts.push('d4orig-r4');
  else if (cell.kind === 'gate') parts.push('d4orig-gate');
  else if (cell.kind === 'start') parts.push('d4orig-start');
  else if (cell.kind === 'socket') parts.push('d4orig-socket');
  return parts.join(' ');
}

interface ComputedBoard {
  board: ResolvedParagonBoard;
  originX: number;
  originY: number;
  sizePx: number;
  activeEdges: { x1: number; y1: number; x2: number; y2: number }[];
  socketCell?: ResolvedParagonBoardCell;
  glyphRadiusTiles: number;
}

const ParagonBoardsScene: React.FC<{
  computedBoards: ComputedBoard[];
  onHoverCell: (info: HoveredNodeInfo | null) => void;
  onPinCell: (info: HoveredNodeInfo) => void;
}> = React.memo(({ computedBoards, onHoverCell, onPinCell }) => {
  return (
    <>
      {computedBoards.map(({ board, originX, originY, sizePx, activeEdges, socketCell, glyphRadiusTiles }) => {
        const glyphRadiusPx = (glyphRadiusTiles + 0.5) * TILE_PX;
        return (
          <div
            key={`${board.id}-${board.order}`}
            className="d4orig-paragon-board"
            style={{
              left: originX,
              top: originY,
              width: sizePx,
              height: sizePx,
            }}
          >
            {/* Floating Board Title Banner */}
            <div className="d4orig-board-banner">
              #{board.order} · {board.name} <span>({board.pointsSpent} pts)</span>
            </div>

            {/* Active path & Glyph radius lightweight SVG layer */}
            <svg
              className="d4orig-paragon-overlay-svg"
              width={sizePx}
              height={sizePx}
              viewBox={`0 0 ${sizePx} ${sizePx}`}
            >
              {socketCell && board.glyph && (
                <circle
                  cx={socketCell.x * TILE_PX + TILE_PX / 2}
                  cy={socketCell.y * TILE_PX + TILE_PX / 2}
                  r={glyphRadiusPx}
                  fill="rgba(168, 85, 247, 0.14)"
                  stroke="rgba(192, 132, 252, 0.65)"
                  strokeWidth={4}
                  strokeDasharray="14 10"
                />
              )}
              {activeEdges.map((e, i) => (
                <line
                  key={i}
                  x1={e.x1}
                  y1={e.y1}
                  x2={e.x2}
                  y2={e.y2}
                  stroke="#dc2626"
                  strokeWidth={9}
                  strokeLinecap="round"
                  opacity={0.9}
                />
              ))}
            </svg>

            {/* Official Blizzard Paragon Tiles */}
            {board.cells.map((cell, cIdx) => {
              const handleEnter = (ev: React.MouseEvent) =>
                onHoverCell({ board, cell, clientX: ev.clientX, clientY: ev.clientY });
              const handleMove = (ev: React.MouseEvent) =>
                onHoverCell({ board, cell, clientX: ev.clientX, clientY: ev.clientY });
              const handleLeave = () => onHoverCell(null);
              const handleClick = (ev: React.MouseEvent) => {
                ev.stopPropagation();
                onPinCell({ board, cell, clientX: ev.clientX, clientY: ev.clientY });
              };

              return (
                <div
                  key={cIdx}
                  className={getNodeClasses(cell)}
                  style={{ left: cell.x * TILE_PX, top: cell.y * TILE_PX }}
                  onMouseEnter={handleEnter}
                  onMouseMove={handleMove}
                  onMouseLeave={handleLeave}
                  onClick={handleClick}
                >
                  <div className="d4orig-frame" />
                  {cell.kind === 'socket' ? (
                    board.glyph?.iconUrl ? (
                      <div
                        className="d4orig-glyph"
                        style={{ backgroundImage: `url(${board.glyph.iconUrl})` }}
                      />
                    ) : (
                      <div className="d4orig-empty-socket" />
                    )
                  ) : cell.iconIdx !== undefined ? (
                    <div
                      className="d4orig-icon"
                      style={{ backgroundPositionX: `${-cell.iconIdx * 40}px` }}
                    />
                  ) : null}
                </div>
              );
            })}
          </div>
        );
      })}
    </>
  );
});

export const InteractiveParagonBoard: React.FC<InteractiveParagonBoardProps> = ({
  boards,
  title,
  selectorsBar,
  lang = 'eses',
}) => {
  const kindLabels = useMemo(() => getKindLabels(lang), [lang]);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [transform, setTransform] = useState({ x: 0, y: 0, scale: 0.25 });
  const [dragging, setDragging] = useState(false);
  const dragOriginRef = useRef({ mx: 0, my: 0, tx: 0, ty: 0 });
  const [hovered, setHovered] = useState<HoveredNodeInfo | null>(null);
  const [pinned, setPinned] = useState<HoveredNodeInfo | null>(null);
  const [focusedOrder, setFocusedOrder] = useState<number | null>(null);

  const { computedBoards, bounds } = useMemo(() => {
    const list: ComputedBoard[] = [];
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;

    for (const board of boards) {
      const w = board.gridWidth || 21;
      const sizePx = w * TILE_PX;
      const originX = board.posX * sizePx;
      const originY = board.posY * sizePx;

      minX = Math.min(minX, originX - 40);
      minY = Math.min(minY, originY - 90);
      maxX = Math.max(maxX, originX + sizePx + 40);
      maxY = Math.max(maxY, originY + sizePx + 40);

      const activeSet = new Set<string>();
      let socketCell: ResolvedParagonBoardCell | undefined;
      for (const c of board.cells) {
        if (c.active) activeSet.add(`${c.x},${c.y}`);
        if (c.kind === 'socket') socketCell = c;
      }
      const activeEdges: { x1: number; y1: number; x2: number; y2: number }[] = [];
      for (const c of board.cells) {
        if (!c.active) continue;
        const x1 = c.x * TILE_PX + TILE_PX / 2;
        const y1 = c.y * TILE_PX + TILE_PX / 2;
        if (activeSet.has(`${c.x + 1},${c.y}`)) {
          activeEdges.push({ x1, y1, x2: x1 + TILE_PX, y2: y1 });
        }
        if (activeSet.has(`${c.x},${c.y + 1}`)) {
          activeEdges.push({ x1, y1, x2: x1, y2: y1 + TILE_PX });
        }
      }

      const lvl = board.glyph?.level ?? 0;
      const glyphRadiusTiles = lvl >= 46 ? 5 : lvl >= 15 ? 4 : 3;

      list.push({
        board,
        originX,
        originY,
        sizePx,
        activeEdges,
        socketCell,
        glyphRadiusTiles,
      });
    }

    if (!Number.isFinite(minX)) {
      minX = 0;
      minY = 0;
      maxX = 1344;
      maxY = 1344;
    }
    return {
      computedBoards: list,
      bounds: { minX, minY, width: maxX - minX, height: maxY - minY },
    };
  }, [boards]);

  const fitAll = useCallback(() => {
    const el = containerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const pad = 28;
    const scaleX = (rect.width - pad * 2) / Math.max(1, bounds.width);
    const scaleY = (rect.height - pad * 2) / Math.max(1, bounds.height);
    const scale = Math.max(0.12, Math.min(1.15, Math.min(scaleX, scaleY)));
    const cx = bounds.minX + bounds.width / 2;
    const cy = bounds.minY + bounds.height / 2;
    setTransform({
      scale,
      x: rect.width / 2 - cx * scale,
      y: rect.height / 2 - cy * scale,
    });
    setFocusedOrder(null);
  }, [bounds]);

  const focusBoard = useCallback(
    (order: number) => {
      const el = containerRef.current;
      const target = computedBoards.find((b) => b.board.order === order);
      if (!el || !target) return;
      const rect = el.getBoundingClientRect();
      const pad = 34;
      const scaleX = (rect.width - pad * 2) / (target.sizePx + 60);
      const scaleY = (rect.height - pad * 2) / (target.sizePx + 100);
      const scale = Math.max(0.24, Math.min(1.25, Math.min(scaleX, scaleY)));
      const cx = target.originX + target.sizePx / 2;
      const cy = target.originY + target.sizePx / 2;
      setTransform({
        scale,
        x: rect.width / 2 - cx * scale,
        y: rect.height / 2 - cy * scale,
      });
      setFocusedOrder(order);
    },
    [computedBoards]
  );

  useEffect(() => {
    const raf = requestAnimationFrame(() => {
      if (focusedOrder !== null) {
        focusBoard(focusedOrder);
      } else {
        fitAll();
      }
    });
    return () => cancelAnimationFrame(raf);
  }, [fitAll, isFullscreen]);

  // Close fullscreen on Escape key
  useEffect(() => {
    if (!isFullscreen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsFullscreen(false);
        setHovered(null);
        setPinned(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isFullscreen]);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      e.stopPropagation();
      const rect = el.getBoundingClientRect();
      const mx = e.clientX - rect.left;
      const my = e.clientY - rect.top;
      const factor = e.deltaY < 0 ? 1.15 : 0.87;
      setTransform((prev) => {
        const nextScale = Math.max(0.1, Math.min(1.8, prev.scale * factor));
        const ratio = nextScale / prev.scale;
        return {
          scale: nextScale,
          x: mx - (mx - prev.x) * ratio,
          y: my - (my - prev.y) * ratio,
        };
      });
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [isFullscreen]);

  const handleMouseDown = (e: React.MouseEvent) => {
    if (e.button !== 0) return;
    setDragging(true);
    setPinned(null);
    dragOriginRef.current = { mx: e.clientX, my: e.clientY, tx: transform.x, ty: transform.y };
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!dragging) return;
    const dx = e.clientX - dragOriginRef.current.mx;
    const dy = e.clientY - dragOriginRef.current.my;
    setTransform((prev) => ({
      ...prev,
      x: dragOriginRef.current.tx + dx,
      y: dragOriginRef.current.ty + dy,
    }));
  };

  const handleMouseUp = () => setDragging(false);

  const zoomStep = (mult: number) => {
    const el = containerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.width / 2;
    const cy = rect.height / 2;
    setTransform((prev) => {
      const nextScale = Math.max(0.1, Math.min(1.8, prev.scale * mult));
      const ratio = nextScale / prev.scale;
      return {
        scale: nextScale,
        x: cx - (cx - prev.x) * ratio,
        y: cy - (cy - prev.y) * ratio,
      };
    });
  };

  const activeTooltip = hovered || pinned;
  const tooltipStyle = useMemo<React.CSSProperties | undefined>(() => {
    if (!activeTooltip) return undefined;
    const winW = typeof window !== 'undefined' ? window.innerWidth : 1280;
    const winH = typeof window !== 'undefined' ? window.innerHeight : 800;
    const ttW = 330;
    const ttH = 220;
    const left =
      activeTooltip.clientX + 18 + ttW > winW
        ? Math.max(12, activeTooltip.clientX - ttW - 16)
        : Math.max(12, activeTooltip.clientX + 18);
    const top =
      activeTooltip.clientY + 14 + ttH > winH
        ? Math.max(12, winH - ttH - 14)
        : Math.max(12, activeTooltip.clientY + 14);
    return { left, top };
  }, [activeTooltip]);

  const toggleFullscreen = () => {
    setHovered(null);
    setPinned(null);
    setIsFullscreen((v) => !v);
  };

  const boardShell = (
    <div className={`interactive-board-shell ${isFullscreen ? 'is-fullscreen' : ''}`}>
      {selectorsBar}
      <div className="interactive-toolbar">
        <div className="interactive-focus-pills">
          {isFullscreen && (
            <span className="fullscreen-board-title">
              {title || tr(lang, 'Tableros de Paragón', 'Paragon Boards')}
            </span>
          )}
          <button
            className={`step-pill ${focusedOrder === null ? 'active' : ''}`}
            onClick={fitAll}
          >
            <Maximize2 size={12} /> {tr(lang, 'Vista completa', 'Fit all')}
          </button>
          {boards.map((b) => (
            <button
              key={`${b.id}-${b.order}`}
              className={`step-pill ${focusedOrder === b.order ? 'active' : ''}`}
              onClick={() => focusBoard(b.order)}
            >
              <Crosshair size={11} /> #{b.order} {b.name}
            </button>
          ))}
        </div>

        <div className="interactive-toolbar-right">
          <div className="interactive-zoom-controls">
            <button
              className="btn btn-ghost"
              style={{ padding: '4px 8px' }}
              onClick={() => zoomStep(0.8)}
              title={tr(lang, 'Alejar', 'Zoom out')}
            >
              <ZoomOut size={14} />
            </button>
            <span className="zoom-readout">{Math.round(transform.scale * 100)}%</span>
            <button
              className="btn btn-ghost"
              style={{ padding: '4px 8px' }}
              onClick={() => zoomStep(1.25)}
              title={tr(lang, 'Acercar', 'Zoom in')}
            >
              <ZoomIn size={14} />
            </button>
          </div>

          <button
            className={`step-pill fullscreen-toggle-btn ${isFullscreen ? 'active' : ''}`}
            onClick={toggleFullscreen}
            title={
              isFullscreen
                ? tr(lang, 'Salir de pantalla completa (Esc)', 'Exit fullscreen (Esc)')
                : tr(lang, 'Ver a pantalla completa', 'View fullscreen')
            }
          >
            {isFullscreen ? (
              <>
                <Minimize2 size={13} /> {tr(lang, 'Salir (Esc)', 'Exit (Esc)')}
              </>
            ) : (
              <>
                <Expand size={13} /> {tr(lang, 'Pantalla completa', 'Fullscreen')}
              </>
            )}
          </button>
        </div>
      </div>

      <div
        ref={containerRef}
        className={`interactive-canvas-viewport d4orig-paragon-viewport ${dragging ? 'dragging' : ''}`}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={handleMouseUp}
      >
        <div
          className="d4orig-transform-layer"
          style={{
            transform: `translate3d(${transform.x}px, ${transform.y}px, 0) scale(${transform.scale})`,
          }}
        >
          <ParagonBoardsScene
            computedBoards={computedBoards}
            onHoverCell={setHovered}
            onPinCell={setPinned}
          />
        </div>

        {boards.length === 0 && (
          <div className="board-empty-overlay">
            <strong>
              {tr(
                lang,
                'Esta variante de progresión no incluye tableros de Paragón.',
                'This progression variant has no Paragon boards.'
              )}
            </strong>
            <span>
              {tr(
                lang,
                'Selecciona otra variante en la barra de Progresión superior (p. ej. Juego medio o Endgame).',
                'Select another variant in the Progression bar above (e.g. Midgame or Endgame).'
              )}
            </span>
          </div>
        )}

        <div className="canvas-hint">
          {tr(
            lang,
            'Arrastra para mover · Rueda del ratón para zoom · Pasa el cursor sobre cualquier nodo',
            'Drag to pan · Scroll to zoom · Hover any node for details'
          )}
          {isFullscreen ? tr(lang, ' · Pulsa Esc para salir', ' · Press Esc to exit') : ''}
        </div>
      </div>
    </div>
  );

  return (
    <>
      {isFullscreen ? createPortal(boardShell, document.body) : boardShell}

      {activeTooltip &&
        tooltipStyle &&
        createPortal(
          <div
            className={`d4-floating-tooltip d4orig-tooltip kind-${activeTooltip.cell.kind}`}
            style={tooltipStyle}
          >
            <div className="d4-tt-header">
              {activeTooltip.cell.kind === 'socket' && activeTooltip.board.glyph?.iconUrl && (
                <img
                  src={activeTooltip.board.glyph.iconUrl}
                  alt={activeTooltip.board.glyph.name}
                  className="d4-tt-icon"
                />
              )}
              <div>
                <div
                  className="d4-tt-rarity"
                  style={{ color: kindLabels[activeTooltip.cell.kind]?.color }}
                >
                  {kindLabels[activeTooltip.cell.kind]?.label} · {tr(lang, 'Tablero', 'Board')} #
                  {activeTooltip.board.order} ({activeTooltip.board.name})
                </div>
                <div className="d4-tt-title">
                  {activeTooltip.cell.name || kindLabels[activeTooltip.cell.kind]?.label}
                </div>
              </div>
            </div>

            <div className={`d4-tt-status ${activeTooltip.cell.active ? 'active' : ''}`}>
              {activeTooltip.cell.active
                ? tr(lang, '● Nodo asignado', '● Allocated node')
                : tr(lang, '○ No asignado', '○ Not allocated')}
            </div>

            {activeTooltip.cell.stats && activeTooltip.cell.stats.length > 0 && (
              <ul className="d4-tt-stats">
                {activeTooltip.cell.stats.map((st, idx) => (
                  <li key={idx}>{st}</li>
                ))}
              </ul>
            )}
          </div>,
          document.body
        )}
    </>
  );
};
