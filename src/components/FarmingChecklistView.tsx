import React, { useMemo, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Circle,
  ClipboardList,
  Crosshair,
  Crown,
  Flame,
  Hammer,
  Hexagon,
  Package,
  Plus,
  RotateCcw,
  Search,
  Shield,
  Skull,
  Sparkles,
  Trash2,
  ArrowUpRight,
} from 'lucide-react';
import {
  FarmItemStatus,
  FarmTaskCategory,
  FarmingTask,
  FarmingTrackerState,
  TrackedBuildVariantMeta,
} from '../types/maxroll';
import { CLASS_COLORS } from './BuildCard';
import { getBuildVariantCounts } from '../utils/farmingTracker';

interface FarmingChecklistViewProps {
  tracker: FarmingTrackerState;
  onSetTaskStatus: (taskId: string, status: FarmItemStatus) => void;
  onAddCustomTask: (input: {
    title: string;
    category: FarmTaskCategory;
    source?: string;
    notes?: string;
  }) => void;
  onRemoveTask: (taskId: string) => void;
  onClearCompleted: (onlyMaxed?: boolean) => void;
  onResetBuildVariant: (slug: string, variantIdx: number) => void;
  onOpenBuildRef: (ref: {
    slug: string;
    url: string;
    title: string;
    classSlug: string;
  }) => void;
  onFindFarmSource: (query: string) => void;
}

const CATEGORY_META: Record<
  FarmTaskCategory,
  { label: string; color: string; icon: React.ReactNode }
> = {
  gear: { label: 'Equipo / Único', color: '#e0a94c', icon: <Shield size={13} /> },
  boss: { label: 'Jefe de Guarida', color: '#f87171', icon: <Skull size={13} /> },
  glyph: { label: 'Foso / Glifos', color: '#c084fc', icon: <Hexagon size={13} /> },
  crafting: { label: 'Templado / Maximización', color: '#fb923c', icon: <Hammer size={13} /> },
  materials: { label: 'Materiales / Susurros', color: '#38bdf8', icon: <Package size={13} /> },
  custom: { label: 'Personalizada', color: '#a8a2b5', icon: <Sparkles size={13} /> },
};

const QUICK_TEMPLATES: {
  title: string;
  category: FarmTaskCategory;
  source: string;
}[] = [
  {
    title: 'Subir Glifos principales al nivel 46',
    category: 'glyph',
    source: 'El Foso (The Pit)',
  },
  {
    title: 'Farmear Obducita para Maximización (12/12)',
    category: 'crafting',
    source: 'Hordas Infernales / Mazmorras de Pesadilla',
  },
  {
    title: 'Rotación de Jefes de Guarida (Únicos / Míticos)',
    category: 'boss',
    source: 'Duriel / Andariel / Belial',
  },
  {
    title: 'Farmear llaves y materiales de invocación',
    category: 'materials',
    source: 'Mareas Infernales / Susurros',
  },
  {
    title: 'Conseguir Runas y Gemas Reales de la build',
    category: 'gear',
    source: 'Inframundo de Kurast / Jefes',
  },
];

export const FarmingChecklistView: React.FC<FarmingChecklistViewProps> = ({
  tracker,
  onSetTaskStatus,
  onAddCustomTask,
  onRemoveTask,
  onClearCompleted,
  onResetBuildVariant,
  onOpenBuildRef,
  onFindFarmSource,
}) => {
  const [titleInput, setTitleInput] = useState('');
  const [categoryInput, setCategoryInput] = useState<FarmTaskCategory>('gear');
  const [sourceInput, setSourceInput] = useState('');
  const [notesInput, setNotesInput] = useState('');

  const [statusFilter, setStatusFilter] = useState<'all' | FarmItemStatus>('all');
  const [categoryFilter, setCategoryFilter] = useState<'all' | FarmTaskCategory>('all');
  const [buildFilter, setBuildFilter] = useState<string>('all');
  const [search, setSearch] = useState('');

  const stats = useMemo(() => {
    let pending = 0;
    let obtained = 0;
    let maxed = 0;
    for (const t of tracker.tasks) {
      if (t.status === 'maxed') maxed += 1;
      else if (t.status === 'obtained') obtained += 1;
      else pending += 1;
    }
    const total = tracker.tasks.length;
    const obtainedTotal = obtained + maxed;
    return { total, pending, obtained, maxed, obtainedTotal };
  }, [tracker.tasks]);

  const trackedBuildCards = useMemo(() => {
    const list: {
      key: string;
      meta: TrackedBuildVariantMeta;
      obtained: number;
      maxed: number;
      total: number;
      linkedTasksCount: number;
    }[] = [];

    for (const [key, meta] of Object.entries(tracker.trackedBuilds)) {
      const counts = getBuildVariantCounts(tracker, meta.slug, meta.variantIdx);
      const linkedTasksCount = tracker.tasks.filter(
        (t) =>
          t.buildRef &&
          t.buildRef.slug === meta.slug &&
          t.buildRef.variantIdx === meta.variantIdx
      ).length;
      if (counts.obtained > 0 || linkedTasksCount > 0) {
        list.push({
          key,
          meta,
          obtained: counts.obtained,
          maxed: counts.maxed,
          total: Math.max(counts.total, counts.obtained, linkedTasksCount),
          linkedTasksCount,
        });
      }
    }
    return list.sort((a, b) => b.meta.updatedAt - a.meta.updatedAt);
  }, [tracker]);

  const uniqueBuildsInTasks = useMemo(() => {
    const map = new Map<string, { slug: string; title: string }>();
    for (const t of tracker.tasks) {
      if (t.buildRef && !map.has(t.buildRef.slug)) {
        map.set(t.buildRef.slug, { slug: t.buildRef.slug, title: t.buildRef.title });
      }
    }
    return Array.from(map.values());
  }, [tracker.tasks]);

  const filteredTasks = useMemo(() => {
    const q = search.trim().toLowerCase();
    return tracker.tasks.filter((t) => {
      if (statusFilter !== 'all' && t.status !== statusFilter) return false;
      if (categoryFilter !== 'all' && t.category !== categoryFilter) return false;
      if (buildFilter !== 'all' && t.buildRef?.slug !== buildFilter) return false;
      if (q) {
        const hay = `${t.title} ${t.source || ''} ${t.notes || ''} ${t.slotName || ''} ${t.buildRef?.title || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [tracker.tasks, statusFilter, categoryFilter, buildFilter, search]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!titleInput.trim()) return;
    onAddCustomTask({
      title: titleInput,
      category: categoryInput,
      source: sourceInput,
      notes: notesInput,
    });
    setTitleInput('');
    setSourceInput('');
    setNotesInput('');
  };

  const maxedPct = stats.total > 0 ? Math.round((stats.maxed / stats.total) * 100) : 0;
  const obtainedOnlyPct = stats.total > 0 ? Math.round((stats.obtained / stats.total) * 100) : 0;

  return (
    <div>
      <div className="tier-header-card">
        <div className="tier-header-top">
          <div>
            <h1 className="tier-title">Lista de Farmeo & Progreso de Builds</h1>
            <div className="tier-meta-row">
              <span className="tier-meta-item">
                <ClipboardList size={13} color="#e0a94c" />
                <strong>{stats.pending}</strong> pendientes
              </span>
              <span className="tier-meta-item" style={{ color: '#4ade80' }}>
                <CheckCircle2 size={13} />
                <strong>{stats.obtained}</strong> obtenidos
              </span>
              <span className="tier-meta-item" style={{ color: '#fbbf24' }}>
                <Crown size={13} />
                <strong>{stats.maxed}</strong> maxeados
              </span>
              <span className="tier-meta-item">
                Total: <strong>{stats.total}</strong> tareas
              </span>
            </div>
          </div>

          <div className="farm-status-legend">
            <span className="farm-legend-pill pending">
              <Circle size={11} /> Pendiente
            </span>
            <span className="farm-legend-pill obtained">
              <Check size={12} /> Obtenido
            </span>
            <span className="farm-legend-pill maxed">
              <Crown size={12} /> Obtenido · Maxeado
            </span>
          </div>
        </div>

        <p className="tier-intro">
          Organiza tus objetivos de farmeo y marca cada objeto como <strong>Obtenido</strong> (verde) o{' '}
          <strong>Maxeado</strong> (dorado). Cualquier pieza añadida desde una Build queda sincronizada
          automáticamente en ambas vistas.
        </p>

        {stats.total > 0 && (
          <div className="farm-progress-wrap" style={{ marginTop: 12 }}>
            <div className="farm-progress-track">
              <div
                className="farm-progress-seg maxed"
                style={{ width: `${maxedPct}%` }}
                title={`Maxeados: ${stats.maxed}`}
              />
              <div
                className="farm-progress-seg obtained"
                style={{ width: `${obtainedOnlyPct}%` }}
                title={`Obtenidos: ${stats.obtained}`}
              />
            </div>
            <span className="farm-progress-label">
              {stats.obtainedTotal}/{stats.total} completadas ({stats.maxed} maxeadas)
            </span>
          </div>
        )}
      </div>

      {trackedBuildCards.length > 0 && (
        <div className="section-card">
          <div className="section-header-row" style={{ marginBottom: 12 }}>
            <div className="section-title" style={{ marginBottom: 0 }}>
              <Flame size={16} /> Progreso de Builds en Seguimiento ({trackedBuildCards.length})
            </div>
            {buildFilter !== 'all' && (
              <button className="btn btn-ghost" onClick={() => setBuildFilter('all')}>
                Mostrar todas las builds
              </button>
            )}
          </div>

          <div className="tracked-builds-grid">
            {trackedBuildCards.map(({ key, meta, obtained, maxed, total }) => {
              const color = CLASS_COLORS[meta.classSlug] || '#e0a94c';
              const maxP = total > 0 ? Math.round((maxed / total) * 100) : 0;
              const obtOnlyP = total > 0 ? Math.round(((obtained - maxed) / total) * 100) : 0;
              const isSelected = buildFilter === meta.slug;

              return (
                <div
                  key={key}
                  className={`tracked-build-card ${isSelected ? 'selected' : ''}`}
                  style={{ borderLeftColor: color }}
                >
                  <div className="tracked-build-head">
                    <div style={{ minWidth: 0, flex: 1 }}>
                      <div className="tracked-build-title" title={meta.title}>
                        {meta.title}
                      </div>
                      <div className="tracked-build-sub">
                        <span>{meta.variantName || 'Variante'}</span>
                        <span>·</span>
                        <span style={{ color: '#4ade80', fontWeight: 700 }}>
                          ✓ {obtained}/{total || '?'}
                        </span>
                        <span style={{ color: '#fbbf24', fontWeight: 700 }}>
                          ★ {maxed} max
                        </span>
                      </div>
                    </div>
                    <div style={{ display: 'flex', gap: 5, flexShrink: 0 }}>
                      <button
                        className="btn btn-ghost"
                        style={{ padding: '4px 8px', fontSize: 11.5 }}
                        onClick={() =>
                          onOpenBuildRef({
                            slug: meta.slug,
                            url: meta.url,
                            title: meta.title,
                            classSlug: meta.classSlug,
                          })
                        }
                        title="Abrir esta build"
                      >
                        Abrir <ArrowUpRight size={12} />
                      </button>
                      <button
                        className="btn btn-ghost"
                        style={{ padding: '4px 6px' }}
                        onClick={() => onResetBuildVariant(meta.slug, meta.variantIdx)}
                        title="Reiniciar progreso de esta variante"
                      >
                        <RotateCcw size={12} />
                      </button>
                    </div>
                  </div>

                  <div className="farm-progress-track small">
                    <div className="farm-progress-seg maxed" style={{ width: `${maxP}%` }} />
                    <div className="farm-progress-seg obtained" style={{ width: `${obtOnlyP}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      <div className="section-card">
        <div className="section-title">
          <Plus size={16} /> Añadir objetivo a la Lista de Farmeo
        </div>

        <form className="farm-add-form" onSubmit={handleSubmit}>
          <input
            type="text"
            className="farm-input farm-input-main"
            placeholder="¿Qué quieres farmear? (ej: Corona de Harlequín, 50 Acero viviente, Glifo al 46...)"
            value={titleInput}
            onChange={(e) => setTitleInput(e.target.value)}
          />
          <select
            className="farm-select"
            value={categoryInput}
            onChange={(e) => setCategoryInput(e.target.value as FarmTaskCategory)}
          >
            {(Object.keys(CATEGORY_META) as FarmTaskCategory[]).map((cat) => (
              <option key={cat} value={cat}>
                {CATEGORY_META[cat].label}
              </option>
            ))}
          </select>
          <input
            type="text"
            className="farm-input"
            placeholder="Dónde farmear (ej: Duriel, El Foso...)"
            value={sourceInput}
            onChange={(e) => setSourceInput(e.target.value)}
          />
          <input
            type="text"
            className="farm-input"
            placeholder="Nota (ej: Buscar GA en CDR)"
            value={notesInput}
            onChange={(e) => setNotesInput(e.target.value)}
          />
          <button type="submit" className="btn btn-gold" disabled={!titleInput.trim()}>
            <Plus size={14} /> Añadir
          </button>
        </form>

        <div className="farm-templates-row">
          <span className="farm-templates-label">Plantillas rápidas D4:</span>
          {QUICK_TEMPLATES.map((tpl) => (
            <button
              key={tpl.title}
              type="button"
              className="farm-template-chip"
              onClick={() =>
                onAddCustomTask({
                  title: tpl.title,
                  category: tpl.category,
                  source: tpl.source,
                })
              }
            >
              <Plus size={11} /> {tpl.title}
            </button>
          ))}
        </div>
      </div>

      <div className="filters-bar">
        <div className="filters-row">
          <div className="search-box" style={{ maxWidth: 340 }}>
            <Search size={14} />
            <input
              type="text"
              className="search-input"
              placeholder="Filtrar tareas, objetos, jefes o builds..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          <button
            className={`filter-pill ${statusFilter === 'all' ? 'active' : ''}`}
            onClick={() => setStatusFilter('all')}
          >
            Todas ({stats.total})
          </button>
          <button
            className={`filter-pill ${statusFilter === 'pending' ? 'active' : ''}`}
            onClick={() => setStatusFilter('pending')}
          >
            <Circle size={12} /> Pendientes ({stats.pending})
          </button>
          <button
            className={`filter-pill farm-pill-obtained ${statusFilter === 'obtained' ? 'active' : ''}`}
            onClick={() => setStatusFilter('obtained')}
          >
            <Check size={12} /> Obtenidos ({stats.obtained})
          </button>
          <button
            className={`filter-pill farm-pill-maxed ${statusFilter === 'maxed' ? 'active' : ''}`}
            onClick={() => setStatusFilter('maxed')}
          >
            <Crown size={12} /> Maxeados ({stats.maxed})
          </button>

          {stats.obtainedTotal > 0 && (
            <div style={{ marginLeft: 'auto', display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              {stats.maxed > 0 && (
                <button
                  className="btn btn-ghost"
                  style={{ fontSize: 12, padding: '5px 10px' }}
                  onClick={() => onClearCompleted(true)}
                  title="Quitar de la lista las tareas ya maxeadas (mantiene el estado en tus builds)"
                >
                  <Trash2 size={12} /> Limpiar maxeadas
                </button>
              )}
              <button
                className="btn btn-ghost"
                style={{ fontSize: 12, padding: '5px 10px' }}
                onClick={() => onClearCompleted(false)}
                title="Quitar de la lista todas las tareas obtenidas y maxeadas"
              >
                <Trash2 size={12} /> Limpiar completadas
              </button>
            </div>
          )}
        </div>

        <div className="filters-row">
          <button
            className={`class-chip ${categoryFilter === 'all' ? 'active' : ''}`}
            onClick={() => setCategoryFilter('all')}
          >
            Todas las categorías
          </button>
          {(Object.keys(CATEGORY_META) as FarmTaskCategory[]).map((cat) => (
            <button
              key={cat}
              className={`class-chip ${categoryFilter === cat ? 'active' : ''}`}
              onClick={() => setCategoryFilter(categoryFilter === cat ? 'all' : cat)}
            >
              <span style={{ color: CATEGORY_META[cat].color, display: 'inline-flex' }}>
                {CATEGORY_META[cat].icon}
              </span>
              {CATEGORY_META[cat].label}
            </button>
          ))}

          {uniqueBuildsInTasks.length > 0 && (
            <>
              <span style={{ color: '#474258', margin: '0 4px' }}>|</span>
              <button
                className={`class-chip ${buildFilter === 'all' ? 'active' : ''}`}
                onClick={() => setBuildFilter('all')}
              >
                Todas las builds
              </button>
              {uniqueBuildsInTasks.map((b) => (
                <button
                  key={b.slug}
                  className={`class-chip ${buildFilter === b.slug ? 'active' : ''}`}
                  onClick={() => setBuildFilter(buildFilter === b.slug ? 'all' : b.slug)}
                >
                  {b.title}
                </button>
              ))}
            </>
          )}
        </div>
      </div>

      {filteredTasks.length === 0 ? (
        <div className="center-state">
          <ClipboardList size={34} color="#e0a94c" />
          <div style={{ fontSize: 15.5, fontWeight: 700, color: '#f3f1f6' }}>
            {tracker.tasks.length === 0
              ? 'Tu Lista de Farmeo está vacía'
              : 'No hay tareas que coincidan con este filtro'}
          </div>
          <div style={{ fontSize: 12.5, maxWidth: 480, textAlign: 'center' }}>
            {tracker.tasks.length === 0
              ? 'Añade tareas personalizadas arriba, usa una plantilla rápida o entra en cualquier Build o Jefe de Guarida y pulsa "+ Farmeo" en las piezas que necesites.'
              : 'Prueba a cambiar el filtro de estado o limpiar el texto de búsqueda.'}
          </div>
        </div>
      ) : (
        <div className="farm-tasks-list">
          {filteredTasks.map((task) => (
            <FarmTaskRow
              key={task.id}
              task={task}
              onSetStatus={(st) => onSetTaskStatus(task.id, st)}
              onRemove={() => onRemoveTask(task.id)}
              onOpenBuildRef={onOpenBuildRef}
              onFindFarmSource={onFindFarmSource}
            />
          ))}
        </div>
      )}
    </div>
  );
};

const FarmTaskRow: React.FC<{
  task: FarmingTask;
  onSetStatus: (status: FarmItemStatus) => void;
  onRemove: () => void;
  onOpenBuildRef: (ref: { slug: string; url: string; title: string; classSlug: string }) => void;
  onFindFarmSource: (query: string) => void;
}> = React.memo(({ task, onSetStatus, onRemove, onOpenBuildRef, onFindFarmSource }) => {
  const catMeta = CATEGORY_META[task.category] || CATEGORY_META.custom;
  const rarityClass = task.rarity ? `rarity-${task.rarity}` : '';

  return (
    <div className={`farm-task-row status-${task.status}`}>
      <div className="farm-task-left">
        {task.iconUrl ? (
          <img src={task.iconUrl} alt={task.title} className={`farm-task-icon ${rarityClass}`} loading="lazy" />
        ) : (
          <div className="farm-task-icon-fallback" style={{ color: catMeta.color }}>
            {catMeta.icon}
          </div>
        )}

        <div className="farm-task-body">
          <div className="farm-task-title-line">
            <span className={`farm-task-title ${rarityClass}`}>{task.title}</span>
            {task.status === 'obtained' && (
              <span className="status-badge-inline obtained">
                <Check size={11} /> Obtenido
              </span>
            )}
            {task.status === 'maxed' && (
              <span className="status-badge-inline maxed">
                <Crown size={11} /> Maxeado
              </span>
            )}
            {task.slotName && <span className="farm-meta-chip">{task.slotName}</span>}
            <span className="farm-meta-chip" style={{ color: catMeta.color }}>
              {catMeta.label}
            </span>
          </div>

          <div className="farm-task-subline">
            {task.buildRef && (
              <button
                type="button"
                className="farm-link-chip build"
                onClick={() =>
                  onOpenBuildRef({
                    slug: task.buildRef!.slug,
                    url: task.buildRef!.url,
                    title: task.buildRef!.title,
                    classSlug: task.buildRef!.classSlug,
                  })
                }
                title="Ir a esta build"
              >
                <Flame size={11} />
                {task.buildRef.title} · {task.buildRef.variantName}
              </button>
            )}

            {task.source && (
              <button
                type="button"
                className="farm-link-chip source"
                onClick={() => onFindFarmSource(task.itemNid ? task.title : task.source!)}
                title="Buscar en Jefes & Target Farming"
              >
                <Crosshair size={11} />
                {task.source}
              </button>
            )}

            {task.notes && <span className="farm-task-note">{task.notes}</span>}
          </div>
        </div>
      </div>

      <div className="farm-task-actions">
        <div className="farm-status-toggle" role="group" aria-label="Estado de farmeo">
          <button
            type="button"
            className={`farm-st-btn pending ${task.status === 'pending' ? 'active' : ''}`}
            onClick={() => onSetStatus('pending')}
            title="Marcar como pendiente"
          >
            <Circle size={12} />
            <span>Pendiente</span>
          </button>
          <button
            type="button"
            className={`farm-st-btn obtained ${task.status === 'obtained' ? 'active' : ''}`}
            onClick={() => onSetStatus(task.status === 'obtained' ? 'pending' : 'obtained')}
            title="Marcar como obtenido"
          >
            <Check size={13} />
            <span>Obtenido</span>
          </button>
          <button
            type="button"
            className={`farm-st-btn maxed ${task.status === 'maxed' ? 'active' : ''}`}
            onClick={() => onSetStatus(task.status === 'maxed' ? 'pending' : 'maxed')}
            title="Marcar como obtenido y maxeado (GA / Maximización perfecta)"
          >
            <Crown size={12} />
            <span>Maxeado</span>
          </button>
        </div>

        <button
          type="button"
          className="farm-delete-btn"
          onClick={onRemove}
          title="Eliminar de la lista de farmeo"
          aria-label="Eliminar tarea"
        >
          <Trash2 size={14} />
        </button>
      </div>
    </div>
  );
});
