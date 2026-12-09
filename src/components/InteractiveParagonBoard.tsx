import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ZoomIn, ZoomOut, Maximize2, Crosshair } from 'lucide-react';
import { ResolvedParagonBoard, ResolvedParagonBoardCell } from '../types/maxroll';

interface InteractiveParagonBoardProps {
  boards: ResolvedParagonBoard[];
}

interface HoveredNodeInfo {
  board: ResolvedParagonBoard;
  cell: ResolvedParagonBoardCell;
  clientX: number;
  clientY: number;
}

const CELL_STEP = 22;
const BOARD_GAP = 16; // small visual margin between 21x21 boards

const KIND_LABELS: Record<ResolvedParagonBoardCell['kind'], { label: string; color: string }> = {
  normal: { label: 'Nodo Normal', color: '#cbd5e1' },
  magic: { label: 'Nodo Mágico', color: '#38bdf8' },
  rare: { label: 'Nodo Raro', color: '#facc15' },
  legendary: { label: 'Nodo Legendario', color: '#f97316' },
  socket: { label: 'Engarce de Glifo', color: '#c084fc' },
  gate: { label: 'Portal de Tablero', color: '#f8fafc' },
};

const CELL_STYLE: Record<
  ResolvedParagonBoardCell['kind'],
  { activeFill: string; activeStroke: string; inactiveFill: string; inactiveStroke: string }
> = {
  normal: {
    activeFill: '#c9c2d6',
    activeStroke: '#ef4444',
    inactiveFill: '#1e1a29',
    inactiveStroke: '#38324a',
  },
  magic: {
    activeFill: '#38bdf8',
    activeStroke: '#bae6fd',
    inactiveFill: '#15273a',
    inactiveStroke: '#254a6b',
  },
  rare: {
    activeFill: '#facc15',
    activeStroke: '#fef08a',
    inactiveFill: '#322914',
    inactiveStroke: '#635124',
  },
  legendary: {
    activeFill: '#f97316',
    activeStroke: '#fed7aa',
    inactiveFill: '#3a1f12',
    inactiveStroke: '#7c3f1d',
  },
  socket: {
    activeFill: '#9333ea',
    activeStroke: '#e9d5ff',
    inactiveFill: '#2c1742',
    inactiveStroke: '#6b21a8',
  },
  gate: {
    activeFill: '#f8fafc',
    activeStroke: '#f59e0b',
    inactiveFill: '#242131',
    inactiveStroke: '#524c66',
  },
};

interface ComputedBoard {
  board: ResolvedParagonBoard;
  originX: number;
  originY: number;
  widthPx: number;
  heightPx: number;
  activeEdges: { x1: number; y1: number; x2: number; y2: number }[];
  socketCell?: ResolvedParagonBoardCell;
  glyphRadiusTiles: number;
}

const ParagonSvgScene: React.FC<{
  computedBoards: ComputedBoard[];
  onHoverCell: (info: HoveredNodeInfo | null) => void;
  onPinCell: (info: HoveredNodeInfo) => void;
}> = React.memo(({ computedBoards, onHoverCell, onPinCell }) => {
  return (
    <>
      {computedBoards.map(({ board, originX, originY, widthPx, heightPx, activeEdges, socketCell, glyphRadiusTiles }) => {
        const glyphRadiusPx = (glyphRadiusTiles + 0.45) * CELL_STEP;
        return (
          <g key={`${board.id}-${board.order}`} transform={`translate(${originX}, ${originY})`}>
            {/* Board frame */}
            <rect
              x={-8}
              y={-8}
              width={widthPx + 16}
              height={heightPx + 16}
              rx={12}
              fill="rgba(16, 13, 24, 0.92)"
              stroke="rgba(224, 169, 76, 0.25)"
              strokeWidth={1.5}
            />

            {/* Board header label */}
            <g transform={`translate(${widthPx / 2}, -16)`}>
              <rect
                x={-110}
                y={-13}
                width={220}
                height={22}
                rx={6}
                fill="#161221"
                stroke="rgba(224, 169, 76, 0.45)"
                strokeWidth={1}
              />
              <text
                x={0}
                y={2}
                textAnchor="middle"
                fill="#f5c76b"
                fontSize={11.5}
                fontWeight={800}
                style={{ pointerEvents: 'none', userSelect: 'none' }}
              >
                #{board.order} · {board.name} ({board.pointsSpent} pts)
              </text>
            </g>

            {/* Glyph radius highlight */}
            {socketCell && board.glyph && (
              <g style={{ pointerEvents: 'none' }}>
                <circle
                  cx={socketCell.x * CELL_STEP + CELL_STEP / 2}
                  cy={socketCell.y * CELL_STEP + CELL_STEP / 2}
                  r={glyphRadiusPx}
                  fill="rgba(168, 85, 247, 0.11)"
                  stroke="rgba(192, 132, 252, 0.45)"
                  strokeWidth={1.5}
                  strokeDasharray="5 4"
                />
              </g>
            )}

            {/* Active connecting edges */}
            <g style={{ pointerEvents: 'none' }}>
              {activeEdges.map((e, i) => (
                <line
                  key={i}
                  x1={e.x1}
                  y1={e.y1}
                  x2={e.x2}
                  y2={e.y2}
                  stroke="#dc2626"
                  strokeWidth={3.2}
                  strokeLinecap="round"
                  opacity={0.85}
                />
              ))}
            </g>

            {/* Board cells */}
            {board.cells.map((cell, cIdx) => {
              const cx = cell.x * CELL_STEP + CELL_STEP / 2;
              const cy = cell.y * CELL_STEP + CELL_STEP / 2;
              const st = CELL_STYLE[cell.kind] || CELL_STYLE.normal;
              const fill = cell.active ? st.activeFill : st.inactiveFill;
              const stroke = cell.active ? st.activeStroke : st.inactiveStroke;

              const handleEnter = (ev: React.MouseEvent) => {
                onHoverCell({ board, cell, clientX: ev.clientX, clientY: ev.clientY });
              };
              const handleMove = (ev: React.MouseEvent) => {
                onHoverCell({ board, cell, clientX: ev.clientX, clientY: ev.clientY });
              };
              const handleLeave = () => onHoverCell(null);
              const handleClick = (ev: React.MouseEvent) => {
                ev.stopPropagation();
                onPinCell({ board, cell, clientX: ev.clientX, clientY: ev.clientY });
              };

              if (cell.kind === 'socket') {
                return (
                  <g
                    key={cIdx}
                    className="paragon-node-hit"
                    onMouseEnter={handleEnter}
                    onMouseMove={handleMove}
                    onMouseLeave={handleLeave}
                    onClick={handleClick}
                  >
                    <polygon
                      points={`${cx},${cy - 10} ${cx + 10},${cy} ${cx},${cy + 10} ${cx - 10},${cy}`}
                      fill={fill}
                      stroke={stroke}
                      strokeWidth={2}
                    />
                    {board.glyph?.iconUrl && (
                      <image
                        href={board.glyph.iconUrl}
                        x={cx - 7}
                        y={cy - 7}
                        width={14}
                        height={14}
                        style={{ pointerEvents: 'none' }}
                      />
                    )}
                  </g>
                );
              }

              if (cell.kind === 'legendary') {
                return (
                  <g
                    key={cIdx}
                    className="paragon-node-hit"
                    onMouseEnter={handleEnter}
                    onMouseMove={handleMove}
                    onMouseLeave={handleLeave}
                    onClick={handleClick}
                  >
                    <polygon
                      points={`${cx},${cy - 10} ${cx + 10},${cy} ${cx},${cy + 10} ${cx - 10},${cy}`}
                      fill={fill}
                      stroke={stroke}
                      strokeWidth={cell.active ? 2.2 : 1.4}
                    />
                    <circle cx={cx} cy={cy} r={3} fill={cell.active ? '#fff7ed' : '#9a3412'} />
                  </g>
                );
              }

              if (cell.kind === 'rare') {
                return (
                  <polygon
                    key={cIdx}
                    className="paragon-node-hit"
                    points={`${cx},${cy - 8.5} ${cx + 8.5},${cy} ${cx},${cy + 8.5} ${cx - 8.5},${cy}`}
                    fill={fill}
                    stroke={stroke}
                    strokeWidth={cell.active ? 1.8 : 1.1}
                    onMouseEnter={handleEnter}
                    onMouseMove={handleMove}
                    onMouseLeave={handleLeave}
                    onClick={handleClick}
                  />
                );
              }

              if (cell.kind === 'gate') {
                return (
                  <circle
                    key={cIdx}
                    className="paragon-node-hit"
                    cx={cx}
                    cy={cy}
                    r={6.5}
                    fill={fill}
                    stroke={stroke}
                    strokeWidth={cell.active ? 2 : 1.2}
                    onMouseEnter={handleEnter}
                    onMouseMove={handleMove}
                    onMouseLeave={handleLeave}
                    onClick={handleClick}
                  />
                );
              }

              const r = cell.kind === 'magic' ? 7 : 5.5;
              return (
                <rect
                  key={cIdx}
                  className="paragon-node-hit"
                  x={cx - r}
                  y={cy - r}
                  width={r * 2}
                  height={r * 2}
                  rx={cell.kind === 'magic' ? 3 : 2}
                  fill={fill}
                  stroke={stroke}
                  strokeWidth={cell.active ? 1.6 : 0.9}
                  onMouseEnter={handleEnter}
                  onMouseMove={handleMove}
                  onMouseLeave={handleLeave}
                  onClick={handleClick}
                />
              );
            })}
          </g>
        );
      })}
    </>
  );
});

export const InteractiveParagonBoard: React.FC<InteractiveParagonBoardProps> = ({ boards }) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [transform, setTransform] = useState({ x: 0, y: 0, scale: 0.65 });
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
      const widthPx = w * CELL_STEP;
      const heightPx = w * CELL_STEP;
      const stride = widthPx + BOARD_GAP * 2;
      const originX = board.posX * stride;
      const originY = board.posY * stride;

      minX = Math.min(minX, originX - 20);
      minY = Math.min(minY, originY - 40);
      maxX = Math.max(maxX, originX + widthPx + 20);
      maxY = Math.max(maxY, originY + heightPx + 20);

      // Build orthogonal active edges for glowing path
      const activeSet = new Set<string>();
      let socketCell: ResolvedParagonBoardCell | undefined;
      for (const c of board.cells) {
        if (c.active) activeSet.add(`${c.x},${c.y}`);
        if (c.kind === 'socket') socketCell = c;
      }
      const activeEdges: { x1: number; y1: number; x2: number; y2: number }[] = [];
      for (const c of board.cells) {
        if (!c.active) continue;
        const x1 = c.x * CELL_STEP + CELL_STEP / 2;
        const y1 = c.y * CELL_STEP + CELL_STEP / 2;
        if (activeSet.has(`${c.x + 1},${c.y}`)) {
          activeEdges.push({ x1, y1, x2: x1 + CELL_STEP, y2: y1 });
        }
        if (activeSet.has(`${c.x},${c.y + 1}`)) {
          activeEdges.push({ x1, y1, x2: x1, y2: y1 + CELL_STEP });
        }
      }

      const lvl = board.glyph?.level ?? 0;
      const glyphRadiusTiles = lvl >= 46 ? 5 : lvl >= 15 ? 4 : 3;

      list.push({
        board,
        originX,
        originY,
        widthPx,
        heightPx,
        activeEdges,
        socketCell,
        glyphRadiusTiles,
      });
    }

    if (!Number.isFinite(minX)) {
      minX = 0;
      minY = 0;
      maxX = 500;
      maxY = 500;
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
    const scale = Math.max(0.22, Math.min(1.15, Math.min(scaleX, scaleY)));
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
      const pad = 42;
      const scaleX = (rect.width - pad * 2) / (target.widthPx + 30);
      const scaleY = (rect.height - pad * 2) / (target.heightPx + 50);
      const scale = Math.max(0.45, Math.min(1.45, Math.min(scaleX, scaleY)));
      const cx = target.originX + target.widthPx / 2;
      const cy = target.originY + target.heightPx / 2;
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
    const raf = requestAnimationFrame(() => fitAll());
    return () => cancelAnimationFrame(raf);
  }, [fitAll]);

  const handleWheel = (e: React.WheelEvent) => {
    e.preventDefault();
    const el = containerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const mx = e.clientX - rect.left;
    const my = e.clientY - rect.top;
    const factor = e.deltaY < 0 ? 1.14 : 0.88;
    setTransform((prev) => {
      const nextScale = Math.max(0.2, Math.min(2.4, prev.scale * factor));
      const ratio = nextScale / prev.scale;
      return {
        scale: nextScale,
        x: mx - (mx - prev.x) * ratio,
        y: my - (my - prev.y) * ratio,
      };
    });
  };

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
      const nextScale = Math.max(0.2, Math.min(2.4, prev.scale * mult));
      const ratio = nextScale / prev.scale;
      return {
        scale: nextScale,
        x: cx - (cx - prev.x) * ratio,
        y: cy - (cy - prev.y) * ratio,
      };
    });
  };

  const activeTooltip = hovered || pinned;

  // Keep tooltip safely inside viewport
  const tooltipStyle = useMemo<React.CSSProperties | undefined>(() => {
    if (!activeTooltip) return undefined;
    const winW = typeof window !== 'undefined' ? window.innerWidth : 1280;
    const winH = typeof window !== 'undefined' ? window.innerHeight : 800;
    const left = Math.min(winW - 320, Math.max(12, activeTooltip.clientX + 16));
    const top = Math.min(winH - 220, Math.max(12, activeTooltip.clientY + 14));
    return { left, top };
  }, [activeTooltip]);

  return (
    <div className="interactive-board-shell">
      <div className="interactive-toolbar">
        <div className="interactive-focus-pills">
          <button
            className={`step-pill ${focusedOrder === null ? 'active' : ''}`}
            onClick={fitAll}
          >
            <Maximize2 size={12} /> Vista completa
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

        <div className="interactive-zoom-controls">
          <button className="btn btn-ghost" style={{ padding: '4px 8px' }} onClick={() => zoomStep(0.82)} title="Alejar">
            <ZoomOut size={14} />
          </button>
          <span className="zoom-readout">{Math.round(transform.scale * 100)}%</span>
          <button className="btn btn-ghost" style={{ padding: '4px 8px' }} onClick={() => zoomStep(1.22)} title="Acercar">
            <ZoomIn size={14} />
          </button>
        </div>
      </div>

      <div
        ref={containerRef}
        className={`interactive-canvas-viewport ${dragging ? 'dragging' : ''}`}
        onWheel={handleWheel}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={handleMouseUp}
      >
        <svg className="interactive-svg-root" width="100%" height="100%">
          <g transform={`translate(${transform.x}, ${transform.y}) scale(${transform.scale})`}>
            <ParagonSvgScene
              computedBoards={computedBoards}
              onHoverCell={setHovered}
              onPinCell={setPinned}
            />
          </g>
        </svg>

        <div className="canvas-hint">
          Arrastra para mover · Rueda del ratón para zoom · Pasa el cursor sobre cualquier nodo
        </div>
      </div>

      {activeTooltip && tooltipStyle && (
        <div
          className={`d4-floating-tooltip kind-${activeTooltip.cell.kind}`}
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
                style={{ color: KIND_LABELS[activeTooltip.cell.kind]?.color }}
              >
                {KIND_LABELS[activeTooltip.cell.kind]?.label} · Tablero #{activeTooltip.board.order} ({activeTooltip.board.name})
              </div>
              <div className="d4-tt-title">
                {activeTooltip.cell.name || KIND_LABELS[activeTooltip.cell.kind]?.label}
              </div>
            </div>
          </div>

          <div className={`d4-tt-status ${activeTooltip.cell.active ? 'active' : ''}`}>
            {activeTooltip.cell.active ? '● Nodo asignado' : '○ No asignado'}
          </div>

          {activeTooltip.cell.stats && activeTooltip.cell.stats.length > 0 && (
            <ul className="d4-tt-stats">
              {activeTooltip.cell.stats.map((st, idx) => (
                <li key={idx}>{st}</li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
};
