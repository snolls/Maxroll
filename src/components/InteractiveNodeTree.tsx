import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ZoomIn, ZoomOut, Maximize2, Filter } from 'lucide-react';
import { ResolvedTreeGraph, ResolvedTreeGraphNode } from '../types/maxroll';

interface InteractiveNodeTreeProps {
  graph: ResolvedTreeGraph;
  height?: number;
  defaultAllocatedOnly?: boolean;
}

interface HoveredTreeNode {
  node: ResolvedTreeGraphNode;
  clientX: number;
  clientY: number;
}

const KIND_META: Record<ResolvedTreeGraphNode['kind'], { label: string; color: string; radius: number }> = {
  root: { label: 'Núcleo', color: '#f5c76b', radius: 22 },
  active: { label: 'Habilidad Activa', color: '#f97316', radius: 22 },
  upgrade: { label: 'Mejora / Modificador', color: '#e0a94c', radius: 17 },
  passive: { label: 'Habilidad Pasiva', color: '#38bdf8', radius: 17 },
};

const TreeSvgScene: React.FC<{
  nodes: ResolvedTreeGraphNode[];
  edges: { pathD: string; active: boolean }[];
  onHoverNode: (info: HoveredTreeNode | null) => void;
  onPinNode: (info: HoveredTreeNode) => void;
}> = React.memo(({ nodes, edges, onHoverNode, onPinNode }) => {
  return (
    <>
      <g style={{ pointerEvents: 'none' }}>
        {edges.map((e, idx) => (
          <path
            key={idx}
            d={e.pathD}
            fill="none"
            stroke={e.active ? '#e0a94c' : '#352f47'}
            strokeWidth={e.active ? 3.5 : 1.6}
            strokeLinecap="round"
            strokeLinejoin="round"
            opacity={e.active ? 0.92 : 0.55}
          />
        ))}
      </g>

      {nodes.map((node) => {
        const meta = KIND_META[node.kind] || KIND_META.passive;
        const isActive = node.ranks > 0 || node.kind === 'root';
        const r = meta.radius;

        const handleEnter = (ev: React.MouseEvent) =>
          onHoverNode({ node, clientX: ev.clientX, clientY: ev.clientY });
        const handleMove = (ev: React.MouseEvent) =>
          onHoverNode({ node, clientX: ev.clientX, clientY: ev.clientY });
        const handleLeave = () => onHoverNode(null);
        const handleClick = (ev: React.MouseEvent) => {
          ev.stopPropagation();
          onPinNode({ node, clientX: ev.clientX, clientY: ev.clientY });
        };

        const stroke = isActive ? meta.color : '#47405c';
        const fill = isActive ? '#1c1728' : '#110e19';

        return (
          <g
            key={node.key}
            transform={`translate(${node.x}, ${node.y})`}
            className="tree-node-hit"
            opacity={isActive ? 1 : 0.48}
            onMouseEnter={handleEnter}
            onMouseMove={handleMove}
            onMouseLeave={handleLeave}
            onClick={handleClick}
          >
            {node.kind === 'active' ? (
              <rect
                x={-r}
                y={-r}
                width={r * 2}
                height={r * 2}
                rx={6}
                fill={fill}
                stroke={stroke}
                strokeWidth={isActive ? 2.6 : 1.4}
              />
            ) : node.kind === 'upgrade' ? (
              <polygon
                points={`0,${-r - 2} ${r + 2},0 0,${r + 2} ${-r - 2},0`}
                fill={fill}
                stroke={stroke}
                strokeWidth={isActive ? 2.4 : 1.3}
              />
            ) : (
              <circle
                cx={0}
                cy={0}
                r={r}
                fill={fill}
                stroke={stroke}
                strokeWidth={isActive ? 2.4 : 1.3}
              />
            )}

            {node.iconUrl ? (
              <image
                href={node.iconUrl}
                x={-r + 4}
                y={-r + 4}
                width={(r - 4) * 2}
                height={(r - 4) * 2}
                preserveAspectRatio="xMidYMid slice"
                style={{ pointerEvents: 'none' }}
              />
            ) : (
              <text
                x={0}
                y={4}
                textAnchor="middle"
                fill={isActive ? meta.color : '#8b829e'}
                fontSize={10.5}
                fontWeight={800}
                style={{ pointerEvents: 'none', userSelect: 'none' }}
              >
                {node.name.slice(0, 3).toUpperCase()}
              </text>
            )}

            {/* Rank pill */}
            {node.ranks > 0 && node.kind !== 'root' && (
              <g transform={`translate(0, ${r + 8})`} style={{ pointerEvents: 'none' }}>
                <rect x={-18} y={-8} width={36} height={15} rx={4} fill="#0c0a12" stroke={meta.color} strokeWidth={1} />
                <text
                  x={0}
                  y={3}
                  textAnchor="middle"
                  fill="#f5c76b"
                  fontSize={9.5}
                  fontWeight={800}
                >
                  {node.maxRanks ? `${node.ranks}/${node.maxRanks}` : `${node.ranks}`}
                </text>
              </g>
            )}

            {/* Short name label below allocated nodes */}
            {isActive && (
              <text
                x={0}
                y={node.ranks > 0 && node.kind !== 'root' ? r + 27 : r + 15}
                textAnchor="middle"
                fill="#f3f1f6"
                fontSize={10}
                fontWeight={700}
                style={{
                  pointerEvents: 'none',
                  userSelect: 'none',
                  paintOrder: 'stroke',
                  stroke: '#0a090d',
                  strokeWidth: 3,
                }}
              >
                {node.name.length > 22 ? `${node.name.slice(0, 20)}…` : node.name}
              </text>
            )}
          </g>
        );
      })}
    </>
  );
});

export const InteractiveNodeTree: React.FC<InteractiveNodeTreeProps> = ({
  graph,
  height = 540,
  defaultAllocatedOnly = false,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [allocatedOnly, setAllocatedOnly] = useState(defaultAllocatedOnly);
  const [transform, setTransform] = useState({ x: 0, y: 0, scale: 0.7 });
  const [dragging, setDragging] = useState(false);
  const dragOriginRef = useRef({ mx: 0, my: 0, tx: 0, ty: 0 });
  const [hovered, setHovered] = useState<HoveredTreeNode | null>(null);
  const [pinned, setPinned] = useState<HoveredTreeNode | null>(null);

  // Normalize Blizzard coordinates (typically -4500..4500) to crisp SVG pixel coordinates
  const { scaledNodes, scaledEdges, bounds, allocatedBounds } = useMemo(() => {
    const rawNodes = graph.nodes;
    if (rawNodes.length === 0) {
      return {
        scaledNodes: [] as ResolvedTreeGraphNode[],
        scaledEdges: [] as { pathD: string; active: boolean }[],
        bounds: { minX: 0, minY: 0, width: 400, height: 300 },
        allocatedBounds: { minX: 0, minY: 0, width: 400, height: 300 },
      };
    }

    // Determine natural spacing so nodes never overlap (target ~78px between nearest neighbors)
    const coordScale = 0.22;

    const byKey = new Map<string, ResolvedTreeGraphNode>();
    const allNodes: ResolvedTreeGraphNode[] = rawNodes.map((n) => {
      const sn: ResolvedTreeGraphNode = {
        ...n,
        x: Math.round(n.x * coordScale),
        y: Math.round(n.y * coordScale),
      };
      byKey.set(sn.key, sn);
      return sn;
    });

    const visibleKeys = new Set<string>();
    if (allocatedOnly) {
      for (const n of allNodes) {
        if (n.ranks > 0 || n.kind === 'root') visibleKeys.add(n.key);
      }
      // Include immediate neighbors of active edges so tree structure stays connected
      for (const e of graph.edges) {
        if (e.active) {
          visibleKeys.add(e.from);
          visibleKeys.add(e.to);
        }
      }
    } else {
      for (const n of allNodes) visibleKeys.add(n.key);
    }

    const filteredNodes = allNodes.filter((n) => visibleKeys.has(n.key));
    const filteredEdges: { pathD: string; active: boolean }[] = [];

    for (const e of graph.edges) {
      if (!visibleKeys.has(e.from) || !visibleKeys.has(e.to)) continue;
      const a = byKey.get(e.from);
      const b = byKey.get(e.to);
      if (!a || !b) continue;
      let d = `M ${a.x} ${a.y}`;
      if (e.corners && e.corners.length > 0) {
        for (const c of e.corners) {
          d += ` L ${Math.round(c.x * coordScale)} ${Math.round(c.y * coordScale)}`;
        }
      }
      d += ` L ${b.x} ${b.y}`;
      filteredEdges.push({ pathD: d, active: e.active });
    }

    const computeBox = (list: ResolvedTreeGraphNode[]) => {
      let minX = Infinity;
      let minY = Infinity;
      let maxX = -Infinity;
      let maxY = -Infinity;
      for (const n of list) {
        minX = Math.min(minX, n.x - 60);
        minY = Math.min(minY, n.y - 50);
        maxX = Math.max(maxX, n.x + 60);
        maxY = Math.max(maxY, n.y + 65);
      }
      if (!Number.isFinite(minX)) return { minX: 0, minY: 0, width: 400, height: 300 };
      return { minX, minY, width: Math.max(200, maxX - minX), height: Math.max(160, maxY - minY) };
    };

    const allocOnly = filteredNodes.filter((n) => n.ranks > 0 || n.kind === 'root');
    return {
      scaledNodes: filteredNodes,
      scaledEdges: filteredEdges,
      bounds: computeBox(filteredNodes),
      allocatedBounds: computeBox(allocOnly.length > 0 ? allocOnly : filteredNodes),
    };
  }, [graph, allocatedOnly]);

  const fitBox = useCallback((box: { minX: number; minY: number; width: number; height: number }) => {
    const el = containerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const pad = 28;
    const scaleX = (rect.width - pad * 2) / Math.max(1, box.width);
    const scaleY = (rect.height - pad * 2) / Math.max(1, box.height);
    const scale = Math.max(0.22, Math.min(1.25, Math.min(scaleX, scaleY)));
    const cx = box.minX + box.width / 2;
    const cy = box.minY + box.height / 2;
    setTransform({
      scale,
      x: rect.width / 2 - cx * scale,
      y: rect.height / 2 - cy * scale,
    });
  }, []);

  useEffect(() => {
    const raf = requestAnimationFrame(() => {
      // For huge skill trees, initially frame allocated branch nicely; for small trees frame everything
      fitBox(graph.nodes.length > 60 && !allocatedOnly ? allocatedBounds : bounds);
    });
    return () => cancelAnimationFrame(raf);
  }, [fitBox, bounds, allocatedBounds, graph.id, graph.nodes.length, allocatedOnly]);

  const handleWheel = (e: React.WheelEvent) => {
    e.preventDefault();
    const el = containerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const mx = e.clientX - rect.left;
    const my = e.clientY - rect.top;
    const factor = e.deltaY < 0 ? 1.15 : 0.87;
    setTransform((prev) => {
      const nextScale = Math.max(0.18, Math.min(2.5, prev.scale * factor));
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
      const nextScale = Math.max(0.18, Math.min(2.5, prev.scale * mult));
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
    const left = Math.min(winW - 350, Math.max(12, activeTooltip.clientX + 16));
    const top = Math.min(winH - 260, Math.max(12, activeTooltip.clientY + 14));
    return { left, top };
  }, [activeTooltip]);

  return (
    <div className="interactive-board-shell">
      <div className="interactive-toolbar">
        <div className="interactive-focus-pills">
          <button
            className={`step-pill ${allocatedOnly ? 'active' : ''}`}
            onClick={() => setAllocatedOnly((v) => !v)}
          >
            <Filter size={12} /> {allocatedOnly ? 'Mostrando solo asignados' : 'Ver solo asignados'}
          </button>
          <button className="step-pill" onClick={() => fitBox(allocatedBounds)}>
            Centrar asignados
          </button>
          <button className="step-pill" onClick={() => fitBox(bounds)}>
            <Maximize2 size={12} /> Ajustar todo
          </button>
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
        style={{ height }}
        onWheel={handleWheel}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={handleMouseUp}
      >
        <svg className="interactive-svg-root" width="100%" height="100%">
          <g transform={`translate(${transform.x}, ${transform.y}) scale(${transform.scale})`}>
            <TreeSvgScene
              nodes={scaledNodes}
              edges={scaledEdges}
              onHoverNode={setHovered}
              onPinNode={setPinned}
            />
          </g>
        </svg>

        <div className="canvas-hint">
          Arrastra para mover · Rueda para zoom · Pasa el cursor sobre cualquier nodo para ver su descripción
        </div>
      </div>

      {activeTooltip && tooltipStyle && (
        <div className="d4-floating-tooltip" style={tooltipStyle}>
          <div className="d4-tt-header">
            {activeTooltip.node.iconUrl && (
              <img src={activeTooltip.node.iconUrl} alt={activeTooltip.node.name} className="d4-tt-icon" />
            )}
            <div>
              <div
                className="d4-tt-rarity"
                style={{ color: KIND_META[activeTooltip.node.kind]?.color }}
              >
                {KIND_META[activeTooltip.node.kind]?.label}
                {activeTooltip.node.category ? ` · ${activeTooltip.node.category}` : ''}
              </div>
              <div className="d4-tt-title">
                {activeTooltip.node.name}
                {activeTooltip.node.ranks > 0 && activeTooltip.node.kind !== 'root' && (
                  <span className="rank-badge">
                    {activeTooltip.node.ranks}
                    {activeTooltip.node.maxRanks ? `/${activeTooltip.node.maxRanks}` : ''}
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className={`d4-tt-status ${activeTooltip.node.ranks > 0 ? 'active' : ''}`}>
            {activeTooltip.node.ranks > 0 || activeTooltip.node.kind === 'root'
              ? '● Asignado en esta build'
              : '○ No asignado'}
          </div>

          {activeTooltip.node.description && (
            <div className="d4-tt-desc">{activeTooltip.node.description}</div>
          )}
        </div>
      )}
    </div>
  );
};
