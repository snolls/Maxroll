import React, { useDeferredValue, useMemo, useState } from 'react';
import {
  Search,
  ExternalLink,
  Calendar,
  Layers,
  History,
  Star,
  TrendingUp,
  Sparkles,
  TrendingDown,
  X,
  Loader2,
} from 'lucide-react';
import { GameLanguage, TierBuildItem, TierCategoryMeta, TierListData } from '../types/maxroll';
import { BuildCard, CLASS_COLORS } from './BuildCard';
import { getClassLabel, TIER_CATEGORY_LABELS_BY_LANG, tr } from '../i18n/ui';

interface TierListViewProps {
  meta: TierCategoryMeta;
  data: TierListData | null;
  loading: boolean;
  favorites: string[];
  lang: GameLanguage;
  onSelectBuild: (item: TierBuildItem) => void;
  onToggleFavorite: (slug: string) => void;
  onOpenExternal: (url: string) => void;
}

const DEFAULT_TIERS = ['S', 'A', 'B', 'C', 'D', 'F'];

function resolveTierClass(rawName: string): string {
  const norm = rawName.trim().toUpperCase().replace(/\s+/g, '');
  if (/^(S\+|SS|S\+\+|GOD|META)/.test(norm)) return 'tier-Splus';
  if (norm.startsWith('S')) return 'tier-S';
  if (norm.startsWith('A')) return 'tier-A';
  if (norm.startsWith('B')) return 'tier-B';
  if (norm.startsWith('C')) return 'tier-C';
  if (norm.startsWith('D')) return 'tier-D';
  return 'tier-F';
}

export const TierListView: React.FC<TierListViewProps> = ({
  meta,
  data,
  loading,
  favorites,
  lang,
  onSelectBuild,
  onToggleFavorite,
  onOpenExternal,
}) => {
  const [search, setSearch] = useState('');
  const deferredSearch = useDeferredValue(search);
  const [selectedClass, setSelectedClass] = useState<string>('all');
  const [trendFilter, setTrendFilter] = useState<'all' | 'up' | 'new' | 'down' | 'fav'>('all');
  const [showChangelog, setShowChangelog] = useState(false);

  const favSet = useMemo(() => new Set(favorites), [favorites]);
  const localizedMeta = TIER_CATEGORY_LABELS_BY_LANG[lang]?.[meta.key];
  const metaLabel = localizedMeta?.label || meta.label;
  const metaDescription = localizedMeta?.description || meta.description;

  const classOptions = useMemo(() => {
    if (!data) return [];
    const map = new Map<string, { slug: string; name: string; count: number }>();
    for (const item of data.items) {
      const cur = map.get(item.classSlug) || {
        slug: item.classSlug,
        name: getClassLabel(lang, item.classSlug) || item.className,
        count: 0,
      };
      cur.count += 1;
      map.set(item.classSlug, cur);
    }
    return [...map.values()].sort((a, b) => a.name.localeCompare(b.name));
  }, [data, lang]);

  const filteredItems = useMemo(() => {
    if (!data) return [];
    const q = deferredSearch.trim().toLowerCase();
    return data.items.filter((item) => {
      if (selectedClass !== 'all' && item.classSlug !== selectedClass) return false;
      if (trendFilter === 'fav' && !favSet.has(item.slug || item.id)) return false;
      if (trendFilter === 'new' && !(item.isNew || item.trend === 'isNew')) return false;
      if (trendFilter === 'up' && item.trend !== 'isUp1' && item.trend !== 'isUp2') return false;
      if (trendFilter === 'down' && item.trend !== 'isDown1' && item.trend !== 'isDown2') return false;
      if (q) {
        const hay = `${item.name} ${item.enName || ''} ${item.className} ${item.classSlug} ${getClassLabel(lang, item.classSlug)}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [data, deferredSearch, selectedClass, trendFilter, favSet, lang]);

  const tierOrder = useMemo(() => {
    if (!data || data.tiers.length === 0) return DEFAULT_TIERS;
    const names = data.tiers.map((t) => t.name).filter(Boolean);
    return names.length > 0 ? names : DEFAULT_TIERS;
  }, [data]);

  const groupedByTier = useMemo(() => {
    const groups = new Map<string, TierBuildItem[]>();
    for (const t of tierOrder) groups.set(t, []);
    for (const item of filteredItems) {
      const t = item.tier || 'C';
      if (!groups.has(t)) groups.set(t, []);
      groups.get(t)!.push(item);
    }
    return groups;
  }, [filteredItems, tierOrder]);

  if (!data && loading) {
    return (
      <div className="center-state">
        <Loader2 size={32} className="spin" color="#e0a94c" />
        <div style={{ fontSize: 15, fontWeight: 700, color: '#f3f1f6' }}>
          {tr(lang, `Cargando ${metaLabel} desde Maxroll.gg...`, `Loading ${metaLabel} from Maxroll.gg...`)}
        </div>
        <div style={{ fontSize: 12.5 }}>
          {tr(lang, 'Extrayendo builds, tiers y tendencias en vivo', 'Fetching live builds, tiers and trends')}
        </div>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="center-state">
        <div style={{ fontSize: 15, fontWeight: 700 }}>
          {tr(lang, 'No hay datos disponibles aún', 'No data available yet')}
        </div>
        <div style={{ fontSize: 12.5 }}>
          {tr(lang, 'Pulsa "Actualizar" para sincronizar con Maxroll.gg', 'Click "Refresh" to sync with Maxroll.gg')}
        </div>
      </div>
    );
  }

  return (
    <div>
      <div className="tier-header-card">
        <div className="tier-header-top">
          <div>
            <h1 className="tier-title">{data.title}</h1>
            <div className="tier-meta-row">
              <span className="tier-meta-item">
                <Calendar size={13} color="#e0a94c" />
                {tr(lang, 'Actualizado en Maxroll:', 'Updated on Maxroll:')}{' '}
                <strong>{data.modifiedIso || tr(lang, 'Reciente', 'Recent')}</strong>
              </span>
              <span className="tier-meta-item">
                <Layers size={13} color="#e0a94c" />
                <strong>{filteredItems.length}</strong> / {data.items.length} builds
              </span>
            </div>
          </div>

          <div style={{ display: 'flex', gap: 8 }}>
            {data.changelog.length > 0 && (
              <button className="btn" onClick={() => setShowChangelog(true)}>
                <History size={14} /> Changelog
              </button>
            )}
            <button className="btn" onClick={() => onOpenExternal(data.url)}>
              <ExternalLink size={14} /> {tr(lang, 'Ver en Maxroll', 'View on Maxroll')}
            </button>
          </div>
        </div>

        <p className="tier-intro">{metaDescription}</p>
      </div>

      <div className="filters-bar">
        <div className="filters-row">
          <div className="search-box">
            <Search size={14} />
            <input
              type="text"
              className="search-input"
              placeholder={tr(
                lang,
                'Buscar build o clase (ej: Ball Lightning, Paladín...)',
                'Search build or class (e.g. Ball Lightning, Paladin...)'
              )}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          <button
            className={`class-chip ${trendFilter === 'all' ? 'active' : ''}`}
            onClick={() => setTrendFilter('all')}
          >
            {tr(lang, 'Todas', 'All')}
          </button>
          <button
            className={`class-chip ${trendFilter === 'fav' ? 'active' : ''}`}
            onClick={() => setTrendFilter(trendFilter === 'fav' ? 'all' : 'fav')}
          >
            <Star size={12} /> {tr(lang, 'Favoritas', 'Favorites')}
          </button>
          <button
            className={`class-chip ${trendFilter === 'up' ? 'active' : ''}`}
            onClick={() => setTrendFilter(trendFilter === 'up' ? 'all' : 'up')}
          >
            <TrendingUp size={12} color="#4ade80" /> {tr(lang, 'Subiendo', 'Rising')}
          </button>
          <button
            className={`class-chip ${trendFilter === 'new' ? 'active' : ''}`}
            onClick={() => setTrendFilter(trendFilter === 'new' ? 'all' : 'new')}
          >
            <Sparkles size={12} color="#f5c76b" /> {tr(lang, 'Nuevas', 'New')}
          </button>
          <button
            className={`class-chip ${trendFilter === 'down' ? 'active' : ''}`}
            onClick={() => setTrendFilter(trendFilter === 'down' ? 'all' : 'down')}
          >
            <TrendingDown size={12} color="#f87171" /> {tr(lang, 'Bajando', 'Falling')}
          </button>
        </div>

        <div className="filters-row">
          <button
            className={`class-chip ${selectedClass === 'all' ? 'active' : ''}`}
            onClick={() => setSelectedClass('all')}
          >
            {tr(lang, 'Todas las clases', 'All classes')} <span className="chip-count">({data.items.length})</span>
          </button>

          {classOptions.map((cls) => (
            <button
              key={cls.slug}
              className={`class-chip ${selectedClass === cls.slug ? 'active' : ''}`}
              onClick={() => setSelectedClass(selectedClass === cls.slug ? 'all' : cls.slug)}
            >
              <span
                className="class-dot"
                style={{ backgroundColor: CLASS_COLORS[cls.slug] || '#94a3b8' }}
              />
              {cls.name} <span className="chip-count">({cls.count})</span>
            </button>
          ))}
        </div>
      </div>

      <div className="tier-list-stack">
        {[...groupedByTier.entries()].map(([tierName, items]) => {
          if (items.length === 0 && (search || selectedClass !== 'all' || trendFilter !== 'all')) {
            return null;
          }
          const tierClass = resolveTierClass(tierName);
          return (
            <div key={tierName} className={`tier-row ${tierClass === 'tier-Splus' ? 'tier-row-Splus' : ''}`}>
              <div className={`tier-badge-col ${tierClass}`}>
                <span>{tierName}</span>
                <span className="tier-count-label">{items.length}</span>
              </div>
              <div className="tier-builds-grid">
                {items.length === 0 ? (
                  <div style={{ color: '#706980', fontSize: 12.5, padding: '12px 4px' }}>
                    {tr(lang, 'Sin builds en este tier', 'No builds in this tier')}
                  </div>
                ) : (
                  items.map((item) => (
                    <BuildCard
                      key={item.id}
                      item={item}
                      isFavorite={favSet.has(item.slug || item.id)}
                      lang={lang}
                      onSelect={onSelectBuild}
                      onToggleFavorite={onToggleFavorite}
                    />
                  ))
                )}
              </div>
            </div>
          );
        })}

        {filteredItems.length === 0 && (
          <div className="center-state">
            <div style={{ fontSize: 15, fontWeight: 700 }}>
              {tr(lang, 'No hay builds que coincidan con el filtro', 'No builds match the current filter')}
            </div>
            <button
              className="btn"
              onClick={() => {
                setSearch('');
                setSelectedClass('all');
                setTrendFilter('all');
              }}
            >
              {tr(lang, 'Limpiar filtros', 'Clear filters')}
            </button>
          </div>
        )}
      </div>

      {showChangelog && (
        <div className="modal-backdrop" onClick={() => setShowChangelog(false)}>
          <div className="modal-panel" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div style={{ fontWeight: 800, fontSize: 16 }}>
                {tr(lang, 'Historial de cambios', 'Changelog')} · {data.title}
              </div>
              <button className="btn btn-ghost" style={{ padding: 4 }} onClick={() => setShowChangelog(false)}>
                <X size={16} />
              </button>
            </div>
            <div className="modal-body">
              {data.changelog.map((c, idx) => (
                <div key={idx} className="changelog-entry">
                  <div className="changelog-date">{c.date || c.title || tr(lang, 'Actualización', 'Update')}</div>
                  <div className="prose-block">{c.text}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
