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
  GameLanguage,
  TrackedBuildVariantMeta,
} from '../types/maxroll';
import { CLASS_COLORS } from './BuildCard';
import { getBuildVariantCounts } from '../utils/farmingTracker';
import { tr } from '../i18n/ui';

interface FarmingChecklistViewProps {
  tracker: FarmingTrackerState;
  lang: GameLanguage;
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

function getCategoryMeta(lang: GameLanguage): Record<
  FarmTaskCategory,
  { label: string; color: string; icon: React.ReactNode }
> {
  return {
    gear: { label: tr(lang, 'Equipo / Único', 'Gear / Unique'), color: '#e0a94c', icon: <Shield size={13} /> },
    boss: { label: tr(lang, 'Jefe de Guarida', 'Lair Boss'), color: '#f87171', icon: <Skull size={13} /> },
    glyph: { label: tr(lang, 'Foso / Glifos', 'Pit / Glyphs'), color: '#c084fc', icon: <Hexagon size={13} /> },
    crafting: { label: tr(lang, 'Templado / Maximización', 'Tempering / Masterworking'), color: '#fb923c', icon: <Hammer size={13} /> },
    materials: { label: tr(lang, 'Materiales / Susurros', 'Materials / Whispers'), color: '#38bdf8', icon: <Package size={13} /> },
    custom: { label: tr(lang, 'Personalizada', 'Custom'), color: '#a8a2b5', icon: <Sparkles size={13} /> },
  };
}

function getQuickTemplates(lang: GameLanguage): {
  title: string;
  category: FarmTaskCategory;
  source: string;
}[] {
  return [
    {
      title: tr(lang, 'Subir Glifos principales al nivel 46', 'Level core Glyphs to 46'),
      category: 'glyph',
      source: tr(lang, 'El Foso (The Pit)', 'The Pit'),
    },
    {
      title: tr(lang, 'Farmear Obducita para Maximización (12/12)', 'Farm Obducite for Masterworking (12/12)'),
      category: 'crafting',
      source: tr(lang, 'Hordas Infernales / Mazmorras de Pesadilla', 'Infernal Hordes / Nightmare Dungeons'),
    },
    {
      title: tr(lang, 'Rotación de Jefes de Guarida (Únicos / Míticos)', 'Lair Boss Rotation (Uniques / Mythics)'),
      category: 'boss',
      source: 'Duriel / Andariel / Belial',
    },
    {
      title: tr(lang, 'Farmear llaves y materiales de invocación', 'Farm summoning keys & boss materials'),
      category: 'materials',
      source: tr(lang, 'Mareas Infernales / Susurros', 'Helltides / Whispers'),
    },
    {
      title: tr(lang, 'Conseguir Runas y Gemas Reales de la build', 'Craft Runes & Royal Gems for build'),
      category: 'gear',
      source: tr(lang, 'Inframundo de Kurast / Jefes', 'Kurast Undercity / Bosses'),
    },
  ];
}

export const FarmingChecklistView: React.FC<FarmingChecklistViewProps> = ({
  tracker,
  lang,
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

  const categoryMeta = useMemo(() => getCategoryMeta(lang), [lang]);
  const quickTemplates = useMemo(() => getQuickTemplates(lang), [lang]);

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
            <h1 className="tier-title">
              {tr(lang, 'Lista de Farmeo & Progreso de Builds', 'Farming Checklist & Build Progress')}
            </h1>
            <div className="tier-meta-row">
              <span className="tier-meta-item">
                <ClipboardList size={13} color="#e0a94c" />
                <strong>{stats.pending}</strong> {tr(lang, 'pendientes', 'pending')}
              </span>
              <span className="tier-meta-item" style={{ color: '#4ade80' }}>
                <CheckCircle2 size={13} />
                <strong>{stats.obtained}</strong> {tr(lang, 'obtenidos', 'obtained')}
              </span>
              <span className="tier-meta-item" style={{ color: '#fbbf24' }}>
                <Crown size={13} />
                <strong>{stats.maxed}</strong> {tr(lang, 'maxeados', 'maxed')}
              </span>
              <span className="tier-meta-item">
                {tr(lang, 'Total:', 'Total:')} <strong>{stats.total}</strong> {tr(lang, 'tareas', 'tasks')}
              </span>
            </div>
          </div>

          <div className="farm-status-legend">
            <span className="farm-legend-pill pending">
              <Circle size={11} /> {tr(lang, 'Pendiente', 'Pending')}
            </span>
            <span className="farm-legend-pill obtained">
              <Check size={12} /> {tr(lang, 'Obtenido', 'Obtained')}
            </span>
            <span className="farm-legend-pill maxed">
              <Crown size={12} /> {tr(lang, 'Obtenido · Maxeado', 'Obtained · Maxed')}
            </span>
          </div>
        </div>

        <p className="tier-intro">
          {lang === 'enus' ? (
            <>
              Organize your farming goals and mark each item as <strong>Obtained</strong> (green) or{' '}
              <strong>Maxed</strong> (gold). Any gear added from a Build stays synced automatically across both views.
            </>
          ) : (
            <>
              Organiza tus objetivos de farmeo y marca cada objeto como <strong>Obtenido</strong> (verde) o{' '}
              <strong>Maxeado</strong> (dorado). Cualquier pieza añadida desde una Build queda sincronizada
              automáticamente en ambas vistas.
            </>
          )}
        </p>

        {stats.total > 0 && (
          <div className="farm-progress-wrap" style={{ marginTop: 12 }}>
            <div className="farm-progress-track">
              <div
                className="farm-progress-seg maxed"
                style={{ width: `${maxedPct}%` }}
                title={`${tr(lang, 'Maxeados:', 'Maxed:')} ${stats.maxed}`}
              />
              <div
                className="farm-progress-seg obtained"
                style={{ width: `${obtainedOnlyPct}%` }}
                title={`${tr(lang, 'Obtenidos:', 'Obtained:')} ${stats.obtained}`}
              />
            </div>
            <span className="farm-progress-label">
              {stats.obtainedTotal}/{stats.total} {tr(lang, 'completadas', 'completed')} ({stats.maxed}{' '}
              {tr(lang, 'maxeadas', 'maxed')})
            </span>
          </div>
        )}
      </div>

      {trackedBuildCards.length > 0 && (
        <div className="section-card">
          <div className="section-header-row" style={{ marginBottom: 12 }}>
            <div className="section-title" style={{ marginBottom: 0 }}>
              <Flame size={16} />{' '}
              {tr(lang, 'Progreso de Builds en Seguimiento', 'Tracked Builds Progress')} ({trackedBuildCards.length})
            </div>
            {buildFilter !== 'all' && (
              <button className="btn btn-ghost" onClick={() => setBuildFilter('all')}>
                {tr(lang, 'Mostrar todas las builds', 'Show all builds')}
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
                        <span>{meta.variantName || tr(lang, 'Variante', 'Variant')}</span>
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
                        title={tr(lang, 'Abrir esta build', 'Open this build')}
                      >
                        {tr(lang, 'Abrir', 'Open')} <ArrowUpRight size={12} />
                      </button>
                      <button
                        className="btn btn-ghost"
                        style={{ padding: '4px 6px' }}
                        onClick={() => onResetBuildVariant(meta.slug, meta.variantIdx)}
                        title={tr(lang, 'Reiniciar progreso de esta variante', 'Reset progress for this variant')}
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
          <Plus size={16} /> {tr(lang, 'Añadir objetivo a la Lista de Farmeo', 'Add goal to Farming Checklist')}
        </div>

        <form className="farm-add-form" onSubmit={handleSubmit}>
          <input
            type="text"
            className="farm-input farm-input-main"
            placeholder={tr(
              lang,
              '¿Qué quieres farmear? (ej: Corona de Harlequín, 50 Acero viviente, Glifo al 46...)',
              'What do you want to farm? (e.g. Harlequin Crest, 50 Living Steel, Glyph to 46...)'
            )}
            value={titleInput}
            onChange={(e) => setTitleInput(e.target.value)}
          />
          <select
            className="farm-select"
            value={categoryInput}
            onChange={(e) => setCategoryInput(e.target.value as FarmTaskCategory)}
          >
            {(Object.keys(categoryMeta) as FarmTaskCategory[]).map((cat) => (
              <option key={cat} value={cat}>
                {categoryMeta[cat].label}
              </option>
            ))}
          </select>
          <input
            type="text"
            className="farm-input"
            placeholder={tr(lang, 'Dónde farmear (ej: Duriel, El Foso...)', 'Where to farm (e.g. Duriel, The Pit...)')}
            value={sourceInput}
            onChange={(e) => setSourceInput(e.target.value)}
          />
          <input
            type="text"
            className="farm-input"
            placeholder={tr(lang, 'Nota (ej: Buscar GA en CDR)', 'Note (e.g. Look for GA on CDR)')}
            value={notesInput}
            onChange={(e) => setNotesInput(e.target.value)}
          />
          <button type="submit" className="btn btn-gold" disabled={!titleInput.trim()}>
            <Plus size={14} /> {tr(lang, 'Añadir', 'Add')}
          </button>
        </form>

        <div className="farm-templates-row">
          <span className="farm-templates-label">
            {tr(lang, 'Plantillas rápidas D4:', 'Quick D4 templates:')}
          </span>
          {quickTemplates.map((tpl) => (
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
              placeholder={tr(lang, 'Filtrar tareas, objetos, jefes o builds...', 'Filter tasks, items, bosses or builds...')}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          <button
            className={`filter-pill ${statusFilter === 'all' ? 'active' : ''}`}
            onClick={() => setStatusFilter('all')}
          >
            {tr(lang, 'Todas', 'All')} ({stats.total})
          </button>
          <button
            className={`filter-pill ${statusFilter === 'pending' ? 'active' : ''}`}
            onClick={() => setStatusFilter('pending')}
          >
            <Circle size={12} /> {tr(lang, 'Pendientes', 'Pending')} ({stats.pending})
          </button>
          <button
            className={`filter-pill farm-pill-obtained ${statusFilter === 'obtained' ? 'active' : ''}`}
            onClick={() => setStatusFilter('obtained')}
          >
            <Check size={12} /> {tr(lang, 'Obtenidos', 'Obtained')} ({stats.obtained})
          </button>
          <button
            className={`filter-pill farm-pill-maxed ${statusFilter === 'maxed' ? 'active' : ''}`}
            onClick={() => setStatusFilter('maxed')}
          >
            <Crown size={12} /> {tr(lang, 'Maxeados', 'Maxed')} ({stats.maxed})
          </button>

          {stats.obtainedTotal > 0 && (
            <div style={{ marginLeft: 'auto', display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              {stats.maxed > 0 && (
                <button
                  className="btn btn-ghost"
                  style={{ fontSize: 12, padding: '5px 10px' }}
                  onClick={() => onClearCompleted(true)}
                  title={tr(
                    lang,
                    'Quitar de la lista las tareas ya maxeadas (mantiene el estado en tus builds)',
                    'Remove maxed tasks from list (keeps status on your builds)'
                  )}
                >
                  <Trash2 size={12} /> {tr(lang, 'Limpiar maxeadas', 'Clear maxed')}
                </button>
              )}
              <button
                className="btn btn-ghost"
                style={{ fontSize: 12, padding: '5px 10px' }}
                onClick={() => onClearCompleted(false)}
                title={tr(
                  lang,
                  'Quitar de la lista todas las tareas obtenidas y maxeadas',
                  'Remove all obtained and maxed tasks from list'
                )}
              >
                <Trash2 size={12} /> {tr(lang, 'Limpiar completadas', 'Clear completed')}
              </button>
            </div>
          )}
        </div>

        <div className="filters-row">
          <button
            className={`class-chip ${categoryFilter === 'all' ? 'active' : ''}`}
            onClick={() => setCategoryFilter('all')}
          >
            {tr(lang, 'Todas las categorías', 'All categories')}
          </button>
          {(Object.keys(categoryMeta) as FarmTaskCategory[]).map((cat) => (
            <button
              key={cat}
              className={`class-chip ${categoryFilter === cat ? 'active' : ''}`}
              onClick={() => setCategoryFilter(categoryFilter === cat ? 'all' : cat)}
            >
              <span style={{ color: categoryMeta[cat].color, display: 'inline-flex' }}>
                {categoryMeta[cat].icon}
              </span>
              {categoryMeta[cat].label}
            </button>
          ))}

          {uniqueBuildsInTasks.length > 0 && (
            <>
              <span style={{ color: '#474258', margin: '0 4px' }}>|</span>
              <button
                className={`class-chip ${buildFilter === 'all' ? 'active' : ''}`}
                onClick={() => setBuildFilter('all')}
              >
                {tr(lang, 'Todas las builds', 'All builds')}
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
              ? tr(lang, 'Tu Lista de Farmeo está vacía', 'Your Farming Checklist is empty')
              : tr(lang, 'No hay tareas que coincidan con este filtro', 'No tasks match this filter')}
          </div>
          <div style={{ fontSize: 12.5, maxWidth: 480, textAlign: 'center' }}>
            {tracker.tasks.length === 0
              ? tr(
                  lang,
                  'Añade tareas personalizadas arriba, usa una plantilla rápida o entra en cualquier Build o Jefe de Guarida y pulsa "+ Farmeo" en las piezas que necesites.',
                  'Add custom tasks above, use a quick template, or open any Build or Lair Boss and click "+ Farm" on the items you need.'
                )
              : tr(
                  lang,
                  'Prueba a cambiar el filtro de estado o limpiar el texto de búsqueda.',
                  'Try changing the status filter or clearing the search box.'
                )}
          </div>
        </div>
      ) : (
        <div className="farm-tasks-list">
          {filteredTasks.map((task) => (
            <FarmTaskRow
              key={task.id}
              task={task}
              lang={lang}
              categoryMeta={categoryMeta}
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
  lang: GameLanguage;
  categoryMeta: Record<FarmTaskCategory, { label: string; color: string; icon: React.ReactNode }>;
  onSetStatus: (status: FarmItemStatus) => void;
  onRemove: () => void;
  onOpenBuildRef: (ref: { slug: string; url: string; title: string; classSlug: string }) => void;
  onFindFarmSource: (query: string) => void;
}> = React.memo(({ task, lang, categoryMeta, onSetStatus, onRemove, onOpenBuildRef, onFindFarmSource }) => {
  const catMeta = categoryMeta[task.category] || categoryMeta.custom;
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
                <Check size={11} /> {tr(lang, 'Obtenido', 'Obtained')}
              </span>
            )}
            {task.status === 'maxed' && (
              <span className="status-badge-inline maxed">
                <Crown size={11} /> {tr(lang, 'Maxeado', 'Maxed')}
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
                title={tr(lang, 'Ir a esta build', 'Go to this build')}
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
                title={tr(lang, 'Buscar en Jefes & Target Farming', 'Search in Bosses & Target Farming')}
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
        <div className="farm-status-toggle" role="group" aria-label={tr(lang, 'Estado de farmeo', 'Farming status')}>
          <button
            type="button"
            className={`farm-st-btn pending ${task.status === 'pending' ? 'active' : ''}`}
            onClick={() => onSetStatus('pending')}
            title={tr(lang, 'Marcar como pendiente', 'Mark as pending')}
          >
            <Circle size={12} />
            <span>{tr(lang, 'Pendiente', 'Pending')}</span>
          </button>
          <button
            type="button"
            className={`farm-st-btn obtained ${task.status === 'obtained' ? 'active' : ''}`}
            onClick={() => onSetStatus(task.status === 'obtained' ? 'pending' : 'obtained')}
            title={tr(lang, 'Marcar como obtenido', 'Mark as obtained')}
          >
            <Check size={13} />
            <span>{tr(lang, 'Obtenido', 'Obtained')}</span>
          </button>
          <button
            type="button"
            className={`farm-st-btn maxed ${task.status === 'maxed' ? 'active' : ''}`}
            onClick={() => onSetStatus(task.status === 'maxed' ? 'pending' : 'maxed')}
            title={tr(lang, 'Marcar como obtenido y maxeado (GA / Maximización perfecta)', 'Mark as obtained & maxed (GA / Masterworked)')}
          >
            <Crown size={12} />
            <span>{tr(lang, 'Maxeado', 'Maxed')}</span>
          </button>
        </div>

        <button
          type="button"
          className="farm-delete-btn"
          onClick={onRemove}
          title={tr(lang, 'Eliminar de la lista de farmeo', 'Remove from farming checklist')}
          aria-label={tr(lang, 'Eliminar tarea', 'Remove task')}
        >
          <Trash2 size={14} />
        </button>
      </div>
    </div>
  );
});
