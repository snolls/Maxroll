import React from 'react';
import { Star, ArrowUp, ChevronsUp, ArrowDown, ChevronsDown, Sparkles } from 'lucide-react';
import { TierBuildItem } from '../types/maxroll';

export const CLASS_COLORS: Record<string, string> = {
  barbarian: '#ef4444',
  sorcerer: '#38bdf8',
  necromancer: '#2dd4bf',
  rogue: '#a855f7',
  druid: '#f59e0b',
  spiritborn: '#4ade80',
  paladin: '#facc15',
  warlock: '#f43f5e',
};

interface BuildCardProps {
  item: TierBuildItem;
  isFavorite: boolean;
  onSelect: (item: TierBuildItem) => void;
  onToggleFavorite: (slug: string) => void;
}

const TrendBadge: React.FC<{ item: TierBuildItem }> = ({ item }) => {
  if (item.isNew || item.trend === 'isNew') {
    return (
      <span className="trend-badge trend-isNew">
        <Sparkles size={10} /> NEW
      </span>
    );
  }
  if (item.trend === 'isUp2') {
    return (
      <span className="trend-badge trend-isUp2" title="Subió 2+ tiers">
        <ChevronsUp size={12} /> ++
      </span>
    );
  }
  if (item.trend === 'isUp1') {
    return (
      <span className="trend-badge trend-isUp1" title="Subió de tier">
        <ArrowUp size={11} /> +
      </span>
    );
  }
  if (item.trend === 'isDown1') {
    return (
      <span className="trend-badge trend-isDown1" title="Bajó de tier">
        <ArrowDown size={11} /> -
      </span>
    );
  }
  if (item.trend === 'isDown2') {
    return (
      <span className="trend-badge trend-isDown2" title="Bajó 2+ tiers">
        <ChevronsDown size={12} /> --
      </span>
    );
  }
  return null;
};

export const BuildCard: React.FC<BuildCardProps> = React.memo(({
  item,
  isFavorite,
  onSelect,
  onToggleFavorite,
}) => {
  const accent = CLASS_COLORS[item.classSlug] || '#94a3b8';

  return (
    <div
      className="build-card"
      role="button"
      tabIndex={0}
      onClick={() => onSelect(item)}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onSelect(item);
        }
      }}
      style={{ borderLeft: `3px solid ${accent}` }}
    >
      <div className="build-icon-wrap">
        {item.iconUrl ? (
          <img src={item.iconUrl} alt={item.className} loading="lazy" decoding="async" />
        ) : (
          <span style={{ color: accent, fontWeight: 800, fontSize: 15 }}>
            {item.className.slice(0, 2).toUpperCase()}
          </span>
        )}
      </div>

      <div className="build-card-body">
        <div className="build-card-name" title={item.name}>
          {item.name}
        </div>
        <div className="build-card-sub">
          <span style={{ color: accent, fontWeight: 600 }}>{item.className}</span>
          <TrendBadge item={item} />
        </div>
      </div>

      <button
        className={`fav-btn ${isFavorite ? 'active' : ''}`}
        title={isFavorite ? 'Quitar de favoritos' : 'Añadir a favoritos'}
        onClick={(e) => {
          e.stopPropagation();
          onToggleFavorite(item.slug || item.id);
        }}
      >
        <Star size={14} fill={isFavorite ? 'currentColor' : 'none'} />
      </button>
    </div>
  );
});
