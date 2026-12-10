import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ZoomIn, ZoomOut, Maximize2, Minimize2, Filter, Expand } from 'lucide-react';
import { GameLanguage, ResolvedTreeGraph, ResolvedTreeGraphNode } from '../types/maxroll';
import { tr } from '../i18n/ui';

interface InteractiveNodeTreeProps {
  graph: ResolvedTreeGraph;
  height?: number;
  defaultAllocatedOnly?: boolean;
  title?: string;
  selectorsBar?: React.ReactNode;
  selectorsBarFullscreenOnly?: boolean;
  lang?: GameLanguage;
}

interface HoveredTreeNode {
  node: ResolvedTreeGraphNode;
  clientX: number;
  clientY: number;
}

// Exact Maxroll/Blizzard coordinate projection onto the 2560x5120 bg-<class>.webp canvas
const SKILL_CANVAS_W = 2560;
const SKILL_CANVAS_H = 5120;
const BLIZZ_SCALE_X = 0.1299629623;
const BLIZZ_SCALE_Y = 0.2437424455;
const BLIZZ_OFFSET_X = 1277.46;
const BLIZZ_OFFSET_Y = 2558.42;

function getKindMeta(lang: GameLanguage): Record<ResolvedTreeGraphNode['kind'], { label: string; color: string }> {
  return {
    root: { label: tr(lang, 'Núcleo', 'Cluster'), color: '#f5c76b' },
    active: { label: tr(lang, 'Habilidad Activa', 'Active Skill'), color: '#fb923c' },
    upgrade: { label: tr(lang, 'Mejora / Modificador', 'Upgrade / Modifier'), color: '#e0a94c' },
    passive: { label: tr(lang, 'Habilidad Pasiva', 'Passive Skill'), color: '#60a5fa' },
  };
}

const CLASS_BG_URLS: Record<string, string> = {
  barbarian: 'https://assets-ng.maxroll.gg/d4-tools/static/media/bg-barbarian.84d5d99b.webp',
  druid: 'https://assets-ng.maxroll.gg/d4-tools/static/media/bg-druid.398ff31a.webp',
  necromancer: 'https://assets-ng.maxroll.gg/d4-tools/static/media/bg-necromancer.dbf5f90b.webp',
  paladin: 'https://assets-ng.maxroll.gg/d4-tools/static/media/bg-paladin.068c82b8.webp',
  rogue: 'https://assets-ng.maxroll.gg/d4-tools/static/media/bg-rogue.7467680f.webp',
  sorcerer: 'https://assets-ng.maxroll.gg/d4-tools/static/media/bg-sorcerer.0edde011.webp',
  spiritborn: 'https://assets-ng.maxroll.gg/d4-tools/static/media/bg-spiritborn.e5cc383f.webp',
  warlock: 'https://assets-ng.maxroll.gg/d4-tools/static/media/bg-warlock.58c6a647.webp',
};

function getTreeNodeClass(node: ResolvedTreeGraphNode, theme: 'skill' | 'mercenary' | 'warplan'): string {
  const isActive = node.ranks > 0;
  const parts = ['d4orig-tree-node'];
  if (isActive) parts.push('d4orig-active');

  if (node.nodeStyle) {
    parts.push(`d4orig-${node.nodeStyle}`);
    return parts.join(' ');
  }

  if (theme === 'mercenary') {
    if (node.kind === 'root') parts.push('d4orig-merc-root');
    else if (node.kind === 'active') parts.push('d4orig-merc-skill');
    else parts.push('d4orig-merc-passive');
  } else if (theme === 'warplan') {
    if (node.kind === 'root') parts.push('d4orig-root');
    else if (node.kind === 'upgrade') parts.push('d4orig-war-choice');
    else parts.push('d4orig-war');
  } else {
    if (node.kind === 'root') parts.push('d4orig-root-v2');
    else if (node.kind === 'active') parts.push('d4orig-skill-v2');
    else if (node.kind === 'upgrade') parts.push('d4orig-mod');
    else parts.push('d4orig-passive');
  }
  return parts.join(' ');
}

const TreeGraphScene: React.FC<{
  nodes: ResolvedTreeGraphNode[];
  edges: { pathD: string; active: boolean }[];
  theme: 'skill' | 'mercenary' | 'warplan';
  classBgUrl?: string;
  svgBounds: { minX: number; minY: number; width: number; height: number };
  onHoverNode: (info: HoveredTreeNode | null) => void;
  onPinNode: (info: HoveredTreeNode) => void;
}> = React.memo(({ nodes, edges, theme, classBgUrl, svgBounds, onHoverNode, onPinNode }) => {
  return (
    <>
      {/* Original 2560x5120 Blizzard Skill Tree artwork positioned INSIDE transform layer for 1:1 node alignment */}
      {theme === 'skill' && classBgUrl && (
        <div
          className="d4orig-skill-backdrop-plate"
          style={{
            width: SKILL_CANVAS_W,
            height: SKILL_CANVAS_H,
            backgroundImage: `url(${classBgUrl})`,
          }}
        />
      )}

      <svg
        className="d4orig-tree-edges-svg"
        style={{
          left: svgBounds.minX,
          top: svgBounds.minY,
          width: svgBounds.width,
          height: svgBounds.height,
        }}
        viewBox={`${svgBounds.minX} ${svgBounds.minY} ${svgBounds.width} ${svgBounds.height}`}
      >
        {edges.map((e, idx) => (
          <path
            key={idx}
            d={e.pathD}
            fill="none"
            stroke={e.active ? '#b91c1c' : '#3a3448'}
            strokeWidth={e.active ? 9 : 4}
            strokeLinecap="round"
            strokeLinejoin="round"
            opacity={e.active ? 0.95 : 0.58}
          />
        ))}
        {edges
          .filter((e) => e.active)
          .map((e, idx) => (
            <path
              key={`glow-${idx}`}
              d={e.pathD}
              fill="none"
              stroke="#ef4444"
              strokeWidth={3}
              strokeLinecap="round"
              strokeLinejoin="round"
              opacity={0.9}
            />
          ))}
      </svg>

      {nodes.map((node) => {
        const isJoint = node.nodeStyle === 'joint';
        const isActive = node.ranks > 0;
        const handleEnter = (ev: React.MouseEvent) => {
          if (isJoint || !node.name) return;
          onHoverNode({ node, clientX: ev.clientX, clientY: ev.clientY });
        };
        const handleMove = (ev: React.MouseEvent) => {
          if (isJoint || !node.name) return;
          onHoverNode({ node, clientX: ev.clientX, clientY: ev.clientY });
        };
        const handleLeave = () => onHoverNode(null);
        const handleClick = (ev: React.MouseEvent) => {
          if (isJoint || !node.name) return;
          ev.stopPropagation();
          onPinNode({ node, clientX: ev.clientX, clientY: ev.clientY });
        };

        return (
          <div
            key={node.key}
            className={getTreeNodeClass(node, theme)}
            style={{ left: node.x, top: node.y }}
            onMouseEnter={handleEnter}
            onMouseMove={handleMove}
            onMouseLeave={handleLeave}
            onClick={handleClick}
          >
            {!isJoint && (
              node.iconUrl ? (
                <div
                  className="d4orig-tree-icon"
                  style={{ backgroundImage: `url(${node.iconUrl})` }}
                />
              ) : node.kind !== 'root' ? (
                <div className="d4orig-tree-icon d4orig-tree-fallback">
                  {node.name.slice(0, 3).toUpperCase()}
                </div>
              ) : null
            )}

            {!isJoint && node.nodeStyle === 'root-v2' && node.name && (
              <div className="d4orig-root-label">{node.name}</div>
            )}

            {!isJoint && node.ranks > 0 && node.kind !== 'root' && (
              <div className="d4orig-tree-rank">
                {node.maxRanks ? `${node.ranks}/${node.maxRanks}` : `${node.ranks}`}
              </div>
            )}

            {!isJoint && isActive && theme !== 'skill' && node.name && (
              <div className="d4orig-tree-label">
                {node.name.length > 24 ? `${node.name.slice(0, 22)}…` : node.name}
              </div>
            )}
          </div>
        );
      })}
    </>
  );
});

export const InteractiveNodeTree: React.FC<InteractiveNodeTreeProps> = ({
  graph,
  height = 560,
  defaultAllocatedOnly = false,
  title,
  selectorsBar,
  selectorsBarFullscreenOnly = false,
  lang = 'eses',
}) => {
  const kindMeta = useMemo(() => getKindMeta(lang), [lang]);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [allocatedOnly, setAllocatedOnly] = useState(defaultAllocatedOnly);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [transform, setTransform] = useState({ x: 0, y: 0, scale: 0.45 });
  const [dragging, setDragging] = useState(false);
  const dragOriginRef = useRef({ mx: 0, my: 0, tx: 0, ty: 0 });
  const [hovered, setHovered] = useState<HoveredTreeNode | null>(null);
  const [pinned, setPinned] = useState<HoveredTreeNode | null>(null);

  const theme: 'skill' | 'mercenary' | 'warplan' = graph.theme || 'skill';
  const classBgUrl =
    theme === 'skill' && graph.classSlug && CLASS_BG_URLS[graph.classSlug]
      ? CLASS_BG_URLS[graph.classSlug]
      : undefined;

  const { scaledNodes, scaledEdges, bounds, allocatedBounds, svgBounds } = useMemo(() => {
    const rawNodes = graph.nodes;
    if (rawNodes.length === 0) {
      const empty = { minX: 0, minY: 0, width: 600, height: 400 };
      return {
        scaledNodes: [] as ResolvedTreeGraphNode[],
        scaledEdges: [] as { pathD: string; active: boolean }[],
        bounds: empty,
        allocatedBounds: empty,
        svgBounds: empty,
      };
    }

    const projectX = (rawX: number) => Math.round((rawX * BLIZZ_SCALE_X + BLIZZ_OFFSET_X) * 10) / 10;
    const projectY = (rawY: number) => Math.round((rawY * BLIZZ_SCALE_Y + BLIZZ_OFFSET_Y) * 10) / 10;

    const byKey = new Map<string, ResolvedTreeGraphNode>();
    const allNodes: ResolvedTreeGraphNode[] = rawNodes.map((n) => {
      const sn: ResolvedTreeGraphNode = {
        ...n,
        x: projectX(n.x),
        y: projectY(n.y),
      };
      byKey.set(sn.key, sn);
      return sn;
    });

    const visibleKeys = new Set<string>();
    if (allocatedOnly) {
      for (const n of allNodes) {
        if (n.ranks > 0 || (n.kind === 'root' && n.nodeStyle !== 'joint')) visibleKeys.add(n.key);
      }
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
          d += ` L ${projectX(c.x)} ${projectY(c.y)}`;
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
        minX = Math.min(minX, n.x - 130);
        minY = Math.min(minY, n.y - 130);
        maxX = Math.max(maxX, n.x + 130);
        maxY = Math.max(maxY, n.y + 150);
      }
      if (!Number.isFinite(minX)) return { minX: 0, minY: 0, width: 600, height: 400 };
      return { minX, minY, width: Math.max(300, maxX - minX), height: Math.max(240, maxY - minY) };
    };

    const allocOnly = filteredNodes.filter((n) => n.ranks > 0 && n.nodeStyle !== 'joint');
    const fullBox = computeBox(filteredNodes);
    const svgBox =
      theme === 'skill'
        ? { minX: 0, minY: 0, width: SKILL_CANVAS_W, height: SKILL_CANVAS_H }
        : fullBox;

    return {
      scaledNodes: filteredNodes,
      scaledEdges: filteredEdges,
      bounds: fullBox,
      allocatedBounds: computeBox(allocOnly.length > 0 ? allocOnly : filteredNodes),
      svgBounds: svgBox,
    };
  }, [graph, allocatedOnly, theme]);

  const fitBox = useCallback((box: { minX: number; minY: number; width: number; height: number }) => {
    const el = containerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const pad = 28;
    const scaleX = (rect.width - pad * 2) / Math.max(1, box.width);
    const scaleY = (rect.height - pad * 2) / Math.max(1, box.height);
    const scale = Math.max(0.18, Math.min(1.25, Math.min(scaleX, scaleY)));
    const cx = box.minX + box.width / 2;
    const cy = box.minY + box.height / 2;
    setTransform({
      scale,
      x: rect.width / 2 - cx * scale,
      y: rect.height / 2 - cy * scale,
    });
  }, []);

  // Fit the full 2560px official gothic canvas edge-to-edge across the viewport width (1:1 aspect ratio), anchored at TOP
  const fitSkillTop = useCallback(() => {
    const el = containerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    if (rect.width < 100 || rect.height < 100) return;
    const scale = Math.max(0.42, Math.min(1.45, rect.width / SKILL_CANVAS_W));
    const cx = SKILL_CANVAS_W / 2;
    const topY = bounds.minY;
    setTransform({
      scale,
      x: rect.width / 2 - cx * scale,
      y: 22 - topY * scale,
    });
  }, [bounds]);

  useEffect(() => {
    const raf = requestAnimationFrame(() => {
      if (theme === 'skill' && !allocatedOnly) {
        fitSkillTop();
      } else {
        fitBox(bounds);
      }
    });
    return () => cancelAnimationFrame(raf);
  }, [fitBox, fitSkillTop, bounds, graph.id, theme, allocatedOnly, isFullscreen]);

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

  // Native non-passive wheel listener so zooming NEVER scrolls the main app page!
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
        const nextScale = Math.max(0.15, Math.min(2.0, prev.scale * factor));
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
      const nextScale = Math.max(0.15, Math.min(2.0, prev.scale * mult));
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
    const ttW = 340;
    const ttH = 260;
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
      {selectorsBar && (!selectorsBarFullscreenOnly || isFullscreen) ? selectorsBar : null}
      <div className="interactive-toolbar">
        <div className="interactive-focus-pills">
          {isFullscreen && (
            <span className="fullscreen-board-title">
              {title || graph.title || tr(lang, 'Tablero Interactivo', 'Interactive Board')}
            </span>
          )}
          <button
            className={`step-pill ${allocatedOnly ? 'active' : ''}`}
            onClick={() => setAllocatedOnly((v) => !v)}
          >
            <Filter size={12} />{' '}
            {allocatedOnly
              ? tr(lang, 'Mostrando solo asignados', 'Showing allocated only')
              : tr(lang, 'Ver solo asignados', 'Allocated only')}
          </button>
          <button className="step-pill" onClick={() => (theme === 'skill' ? fitSkillTop() : fitBox(allocatedBounds))}>
            {theme === 'skill'
              ? tr(lang, 'Ajustar al ancho (arriba)', 'Fit width (top)')
              : tr(lang, 'Centrar asignados', 'Center allocated')}
          </button>
          <button className="step-pill" onClick={() => fitBox(bounds)}>
            <Maximize2 size={12} /> {tr(lang, 'Ver árbol completo', 'Fit full tree')}
          </button>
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
        className={`interactive-canvas-viewport d4orig-tree-viewport ${theme === 'skill' ? 'skill-canvas' : 'gothic-canvas'} ${dragging ? 'dragging' : ''}`}
        style={isFullscreen ? undefined : { height }}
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
          <TreeGraphScene
            nodes={scaledNodes}
            edges={scaledEdges}
            theme={theme}
            classBgUrl={classBgUrl}
            svgBounds={svgBounds}
            onHoverNode={setHovered}
            onPinNode={setPinned}
          />
        </div>

        <div className="canvas-hint">
          {tr(
            lang,
            'Arrastra para mover · Rueda para zoom · Pasa el cursor sobre cualquier nodo para ver su descripción',
            'Drag to pan · Scroll to zoom · Hover any node to view its description'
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
          <div className="d4-floating-tooltip d4orig-tooltip" style={tooltipStyle}>
            <div className="d4-tt-header">
              {activeTooltip.node.iconUrl && (
                <img src={activeTooltip.node.iconUrl} alt={activeTooltip.node.name} className="d4-tt-icon" />
              )}
              <div>
                <div
                  className="d4-tt-rarity"
                  style={{ color: kindMeta[activeTooltip.node.kind]?.color }}
                >
                  {kindMeta[activeTooltip.node.kind]?.label}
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
                ? tr(lang, '● Asignado en esta build', '● Allocated in this build')
                : tr(lang, '○ No asignado', '○ Not allocated')}
            </div>

            {activeTooltip.node.description && (
              <div className="d4-tt-desc">{activeTooltip.node.description}</div>
            )}
          </div>,
          document.body
        )}
    </>
  );
};
