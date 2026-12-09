import React, { useDeferredValue, useEffect, useMemo, useState } from 'react';
import {
  Crosshair,
  ExternalLink,
  Flame,
  KeyRound,
  Loader2,
  MapPin,
  Search,
  Shield,
  Skull,
  Sparkles,
  BookOpen,
  Plus,
  Check,
  Crown,
} from 'lucide-react';
import {
  BossLootEntry,
  BossLootItem,
  BossLootTableData,
  FarmItemStatus,
  FarmingTrackerState,
  GameLanguage,
} from '../types/maxroll';
import { CLASS_COLORS } from './BuildCard';
import { CLASS_LABELS_BY_LANG, tr } from '../i18n/ui';

interface BossLootViewProps {
  data: BossLootTableData | null;
  loading: boolean;
  initialSearch?: string;
  farmingTracker: FarmingTrackerState;
  lang: GameLanguage;
  onToggleBossTask: (boss: BossLootEntry, item: BossLootItem) => void;
  onSetTaskStatus: (taskId: string, status: FarmItemStatus) => void;
  onOpenExternal: (url: string) => void;
}

function getCategoryLabels(lang: GameLanguage): Record<BossLootEntry['category'], string> {
  return {
    lair_boss: tr(lang, 'Jefe de Guarida', 'Lair Boss'),
    mythics: tr(lang, 'Míticos Únicos', 'Mythic Uniques'),
    non_boss: tr(lang, 'Drop Mundial / Otros', 'World Drop / Other'),
    seasonal: tr(lang, 'Novedades de Temporada', 'Seasonal Additions'),
  };
}

export const BossLootView: React.FC<BossLootViewProps> = ({
  data,
  loading,
  initialSearch,
  farmingTracker,
  lang,
  onToggleBossTask,
  onSetTaskStatus,
  onOpenExternal,
}) => {
  const [search, setSearch] = useState(initialSearch || '');
  const deferredSearch = useDeferredValue(search);
  const [selectedClass, setSelectedClass] = useState<string>('all');
  const [selectedBossId, setSelectedBossId] = useState<string>('all');
  const [viewMode, setViewMode] = useState<'loot' | 'guides'>('loot');

  const classLabels = CLASS_LABELS_BY_LANG[lang];
  const categoryLabels = useMemo(() => getCategoryLabels(lang), [lang]);

  useEffect(() => {
    if (initialSearch !== undefined) {
      setSearch(initialSearch);
      setSelectedBossId('all');
      setSelectedClass('all');
      setViewMode('loot');
    }
  }, [initialSearch]);

  const filteredBosses = useMemo(() => {
    if (!data) return [];
    const q = deferredSearch.trim().toLowerCase();

    return data.bosses
      .filter((boss) => selectedBossId === 'all' || boss.id === selectedBossId)
      .map((boss) => {
        const bossNameMatches = q
          ? `${boss.name} ${boss.enName || ''}`.toLowerCase().includes(q)
          : false;
        const items = boss.items.filter((item) => {
          if (selectedClass !== 'all') {
            const matchesClass =
              item.classGroup === selectedClass ||
              item.classes.includes(selectedClass) ||
              (selectedClass === 'general' && item.classes.length === 0);
            if (!matchesClass) return false;
          }
          if (q && !bossNameMatches) {
            const hay = `${item.name} ${item.enName} ${item.baseType} ${item.uniquePower}`.toLowerCase();
            if (!hay.includes(q)) return false;
          }
          return true;
        });
        return { ...boss, items };
      })
      .filter((boss) => boss.items.length > 0 || (q && boss.name.toLowerCase().includes(q)));
  }, [data, deferredSearch, selectedClass, selectedBossId]);

  const totalUniqueDrops = useMemo(() => {
    return filteredBosses.reduce((acc, b) => acc + b.items.length, 0);
  }, [filteredBosses]);

  const bossTaskByNid = useMemo(() => {
    const map = new Map<number, { id: string; status: FarmItemStatus }>();
    for (const t of farmingTracker.tasks) {
      if (t.itemNid !== undefined) {
        const existing = map.get(t.itemNid);
        if (!existing || t.id === `boss::${t.itemNid}`) {
          map.set(t.itemNid, { id: t.id, status: t.status });
        }
      }
    }
    return map;
  }, [farmingTracker.tasks]);

  if (!data && loading) {
    return (
      <div className="center-state">
        <Loader2 size={32} className="spin" color="#e0a94c" />
        <div style={{ fontSize: 15, fontWeight: 700, color: '#f3f1f6' }}>
          {tr(
            lang,
            'Cargando tabla de Jefes y Target Farming desde Maxroll.gg...',
            'Loading Bosses & Target Farming table from Maxroll.gg...'
          )}
        </div>
        <div style={{ fontSize: 12.5 }}>
          {tr(
            lang,
            'Mapeando todos los Únicos, Míticos, llaves de invocación y guías de jefes',
            'Mapping all Uniques, Mythics, summoning keys and boss guides'
          )}
        </div>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="center-state">
        <Skull size={30} color="#e0a94c" />
        <div style={{ fontSize: 15, fontWeight: 700 }}>
          {tr(lang, 'Sin datos de Jefes cargados todavía', 'No Boss Loot data loaded yet')}
        </div>
        <div style={{ fontSize: 12.5 }}>
          {tr(lang, 'Pulsa "Actualizar" para descargar la tabla de botín en vivo', 'Click "Refresh" to download the live loot table')}
        </div>
      </div>
    );
  }

  return (
    <div>
      <div className="tier-header-card">
        <div className="tier-header-top">
          <div>
            <h1 className="tier-title">
              {tr(lang, 'Jefes de Guarida & Target Farming', 'Lair Bosses & Target Farming')}
            </h1>
            <div className="tier-meta-row">
              <span className="tier-meta-item">
                <Skull size={13} color="#e0a94c" />
                <strong>{data.bosses.filter((b) => b.category === 'lair_boss').length}</strong>{' '}
                {tr(lang, 'Jefes de Guarida', 'Lair Bosses')}
              </span>
              <span className="tier-meta-item">
                <Crosshair size={13} color="#e0a94c" />
                <strong>{totalUniqueDrops}</strong> {tr(lang, 'objetos mostrados', 'items shown')}
              </span>
              {data.modifiedIso && (
                <span className="tier-meta-item">
                  {tr(lang, 'Actualizado:', 'Updated:')} <strong>{data.modifiedIso}</strong>
                </span>
              )}
            </div>
          </div>

          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button
              className="btn"
              onClick={() => onOpenExternal('https://www.diablonext.com/wiki/Jefes_de_Guarida')}
            >
              <BookOpen size={14} /> DiabloNext (ES)
            </button>
            <button className="btn btn-gold" onClick={() => onOpenExternal(data.url)}>
              <ExternalLink size={14} /> {tr(lang, 'Tabla en Maxroll', 'Table on Maxroll')}
            </button>
          </div>
        </div>
        <p className="tier-intro">
          {tr(
            lang,
            'Busca cualquier objeto Único o Mítico (en español o inglés) para saber exactamente qué Jefe de Guarida lo suelta, qué llave necesitas para invocarlo y su poder único completo.',
            'Search any Unique or Mythic item (in English or Spanish) to see which Lair Boss drops it, the required summoning key, and its full unique power.'
          )}
        </p>
      </div>

      <div className="detail-subnav">
        <button
          className={`subnav-btn ${viewMode === 'loot' ? 'active' : ''}`}
          onClick={() => setViewMode('loot')}
        >
          <Crosshair size={14} /> {tr(lang, 'Tabla de Target Farming', 'Target Farming Table')}
        </button>
        <button
          className={`subnav-btn ${viewMode === 'guides' ? 'active' : ''}`}
          onClick={() => setViewMode('guides')}
        >
          <BookOpen size={14} /> {tr(lang, 'Guías de Jefes', 'Boss Guides')} ({data.guides.length})
        </button>
      </div>

      {viewMode === 'loot' ? (
        <>
          <div className="filters-bar">
            <div className="filters-row">
              <div className="search-box" style={{ maxWidth: 420 }}>
                <Search size={14} />
                <input
                  type="text"
                  className="search-input"
                  placeholder={tr(
                    lang,
                    'Buscar Único, Mítico o Jefe (ej: Filo de Griswold, Duriel, Harlequin...)',
                    'Search Unique, Mythic or Boss (e.g. Harlequin Crest, Duriel, Andariel...)'
                  )}
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </div>

              {search && (
                <button className="btn btn-ghost" onClick={() => setSearch('')}>
                  {tr(lang, 'Limpiar búsqueda', 'Clear search')}
                </button>
              )}
            </div>

            <div className="filters-row">
              <button
                className={`class-chip ${selectedClass === 'all' ? 'active' : ''}`}
                onClick={() => setSelectedClass('all')}
              >
                {tr(lang, 'Todas las clases', 'All classes')}
              </button>
              {Object.entries(classLabels).map(([slug, label]) => (
                <button
                  key={slug}
                  className={`class-chip ${selectedClass === slug ? 'active' : ''}`}
                  onClick={() => setSelectedClass(selectedClass === slug ? 'all' : slug)}
                >
                  {slug !== 'general' && (
                    <span
                      className="class-dot"
                      style={{ backgroundColor: CLASS_COLORS[slug] || '#94a3b8' }}
                    />
                  )}
                  {label}
                </button>
              ))}
            </div>

            <div className="filters-row">
              <button
                className={`class-chip ${selectedBossId === 'all' ? 'active' : ''}`}
                onClick={() => setSelectedBossId('all')}
              >
                {tr(lang, 'Todos los Jefes', 'All Bosses')} ({data.bosses.length})
              </button>
              {data.bosses.map((boss) => (
                <button
                  key={boss.id}
                  className={`class-chip ${selectedBossId === boss.id ? 'active' : ''}`}
                  onClick={() => setSelectedBossId(selectedBossId === boss.id ? 'all' : boss.id)}
                >
                  {boss.name}
                  <span className="chip-count">({boss.items.length})</span>
                </button>
              ))}
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            {filteredBosses.map((boss) => (
              <div key={boss.id} className="section-card">
                <div className="boss-section-header">
                  <div>
                    <div className="section-title" style={{ marginBottom: 4 }}>
                      {boss.category === 'mythics' ? <Sparkles size={16} color="#c084fc" /> : <Skull size={16} />}
                      <span>{boss.name}</span>
                      <span className="meta-badge" style={{ fontSize: 11, fontWeight: 700 }}>
                        {categoryLabels[boss.category]}
                      </span>
                    </div>
                    <div className="tier-meta-row" style={{ marginTop: 4 }}>
                      {boss.summonKey && (
                        <span className="meta-badge gold">
                          <KeyRound size={12} /> {tr(lang, 'Invocación:', 'Summon:')} {boss.summonKey}
                        </span>
                      )}
                      {boss.elementType && (
                        <span className="meta-badge">
                          <Flame size={12} color="#fb923c" /> {boss.elementType}
                        </span>
                      )}
                      {boss.locationText && (
                        <span className="tier-meta-item">
                          <MapPin size={12} color="#a8a2b5" /> {boss.locationText}
                        </span>
                      )}
                    </div>
                  </div>

                  {boss.guideUrl && (
                    <button className="btn" onClick={() => onOpenExternal(boss.guideUrl!)}>
                      <ExternalLink size={13} /> {tr(lang, 'Guía del Jefe', 'Boss Guide')}
                    </button>
                  )}
                </div>

                {boss.items.length > 0 ? (
                  <div className="loot-grid">
                    {boss.items.map((item) => {
                      const bossTaskId = `boss::${item.nid}`;
                      const linkedTask = bossTaskByNid.get(item.nid);
                      const directInList = farmingTracker.tasks.some((t) => t.id === bossTaskId);
                      const status: FarmItemStatus = linkedTask?.status || 'pending';
                      return (
                        <div key={`${boss.id}-${item.nid}`} className={`gear-card rarity-${item.rarity} farm-status-${status}`}>
                          <div className="gear-tracker-bar">
                            <div className="gear-tracker-status-group">
                              {linkedTask && (
                                <>
                                  <button
                                    type="button"
                                    className={`gear-st-btn obtained ${status === 'obtained' ? 'active' : ''}`}
                                    onClick={() =>
                                      onSetTaskStatus(linkedTask.id, status === 'obtained' ? 'pending' : 'obtained')
                                    }
                                    title={tr(lang, 'Marcar como obtenido', 'Mark as obtained')}
                                  >
                                    <Check size={12} />
                                    <span>{tr(lang, 'Obtenido', 'Obtained')}</span>
                                  </button>
                                  <button
                                    type="button"
                                    className={`gear-st-btn maxed ${status === 'maxed' ? 'active' : ''}`}
                                    onClick={() =>
                                      onSetTaskStatus(linkedTask.id, status === 'maxed' ? 'pending' : 'maxed')
                                    }
                                    title={tr(lang, 'Marcar como obtenido y maxeado', 'Mark as obtained & maxed')}
                                  >
                                    <Crown size={12} />
                                    <span>{tr(lang, 'Maxeado', 'Maxed')}</span>
                                  </button>
                                </>
                              )}
                            </div>
                            <button
                              type="button"
                              className={`gear-list-btn ${directInList ? 'in-list' : ''}`}
                              onClick={() => onToggleBossTask(boss, item)}
                              title={
                                directInList
                                  ? tr(lang, 'Quitar de tu Lista de Farmeo', 'Remove from your Farming Checklist')
                                  : tr(lang, 'Añadir este objeto y jefe a tu Lista de Farmeo', 'Add this item & boss to your Farming Checklist')
                              }
                            >
                              {directInList ? <Check size={12} /> : <Plus size={12} />}
                              <span>{directInList ? tr(lang, 'En farmeo', 'In list') : tr(lang, 'Farmeo', 'Farm')}</span>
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
                                {item.rarity === 'mythic'
                                  ? tr(lang, 'Mítico Único', 'Mythic Unique')
                                  : tr(lang, 'Único', 'Unique')}
                                {item.baseType ? ` · ${item.baseType}` : ''}
                              </div>
                              <div className={`gear-item-name rarity-${item.rarity}`} title={item.name}>
                                {item.name}
                              </div>
                              <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 3, flexWrap: 'wrap' }}>
                                <span
                                  className="loot-class-pill"
                                  style={{
                                    borderColor: CLASS_COLORS[item.classGroup] || 'rgba(255,255,255,0.12)',
                                    color: CLASS_COLORS[item.classGroup] || '#a8a2b5',
                                  }}
                                >
                                  {classLabels[item.classGroup] || item.classGroup}
                                </span>
                                {item.enName && item.enName !== item.name && (
                                  <span style={{ fontSize: 11, color: '#706980' }}>{item.enName}</span>
                                )}
                              </div>
                            </div>
                          </div>

                          {item.uniquePower && (
                            <div className="gear-aspect-desc" style={{ borderTop: '1px solid rgba(255,255,255,0.06)', paddingTop: 8 }}>
                              {item.uniquePower}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div style={{ fontSize: 12.5, color: '#706980' }}>
                    {tr(lang, 'Sin objetos únicos directos listados para este filtro.', 'No direct unique drops listed for this filter.')}
                  </div>
                )}
              </div>
            ))}

            {filteredBosses.length === 0 && (
              <div className="center-state">
                <div style={{ fontSize: 15, fontWeight: 700 }}>
                  {tr(lang, `No se encontraron objetos para "${search}"`, `No items found for "${search}"`)}
                </div>
                <button
                  className="btn"
                  onClick={() => {
                    setSearch('');
                    setSelectedClass('all');
                    setSelectedBossId('all');
                  }}
                >
                  {tr(lang, 'Restablecer filtros', 'Reset filters')}
                </button>
              </div>
            )}
          </div>
        </>
      ) : (
        <div className="news-grid">
          {data.guides.map((g) => (
            <button
              key={g.id}
              className="news-card"
              onClick={() => onOpenExternal(g.url)}
            >
              {g.imageUrl && (
                <div className="news-thumb-wrap">
                  <img src={g.imageUrl} alt={g.title} className="news-thumb" loading="lazy" decoding="async" />
                  <span className="news-tag-badge">{g.groupTitle}</span>
                </div>
              )}
              <div className="news-card-body">
                <div className="news-title">{g.title}</div>
                {g.excerpt && <div className="news-excerpt">{g.excerpt}</div>}
                <div className="news-footer">
                  <span>{g.lastEditDate ? `${tr(lang, 'Editado:', 'Updated:')} ${g.lastEditDate}` : 'Maxroll.gg'}</span>
                  <ExternalLink size={13} />
                </div>
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
};
