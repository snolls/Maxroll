import React from 'react';
import { Star, ArrowUp, ChevronsUp, ArrowDown, ChevronsDown, Sparkles } from 'lucide-react';
import { GameLanguage, TierBuildItem } from '../types/maxroll';
import { getClassLabel, tr } from '../i18n/ui';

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
  lang: GameLanguage;
  onSelect: (item: TierBuildItem) => void;
  onToggleFavorite: (slug: string) => void;
}

const TrendBadge: React.FC<{ item: TierBuildItem; lang: GameLanguage }> = ({ item, lang }) => {
  if (item.isNew || item.trend === 'isNew') {
    return (
      <span className="trend-badge trend-isNew">
        <Sparkles size={10} /> {tr(lang, 'NUEVA', 'NEW')}
      </span>
    );
  }
  if (item.trend === 'isUp2') {
    return (
      <span className="trend-badge trend-isUp2" title={tr(lang, 'Subió 2+ tiers', 'Up 2+ tiers')}>
        <ChevronsUp size={12} /> ++
      </span>
    );
  }
  if (item.trend === 'isUp1') {
    return (
      <span className="trend-badge trend-isUp1" title={tr(lang, 'Subió de tier', 'Moved up a tier')}>
        <ArrowUp size={11} /> +
      </span>
    );
  }
  if (item.trend === 'isDown1') {
    return (
      <span className="trend-badge trend-isDown1" title={tr(lang, 'Bajó de tier', 'Moved down a tier')}>
        <ArrowDown size={11} /> -
      </span>
    );
  }
  if (item.trend === 'isDown2') {
    return (
      <span className="trend-badge trend-isDown2" title={tr(lang, 'Bajó 2+ tiers', 'Down 2+ tiers')}>
        <ChevronsDown size={12} /> --
      </span>
    );
  }
  return null;
};

export const BuildCard: React.FC<BuildCardProps> = React.memo(({
  item,
  isFavorite,
  lang,
  onSelect,
  onToggleFavorite,
}) => {
  const accent = CLASS_COLORS[item.classSlug] || '#94a3b8';
  const classLabel = getClassLabel(lang, item.classSlug) || item.className;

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
          <img src={item.iconUrl} alt={classLabel} loading="lazy" decoding="async" />
        ) : (
          <span style={{ color: accent, fontWeight: 800, fontSize: 15 }}>
            {classLabel.slice(0, 2).toUpperCase()}
          </span>
        )}
      </div>

      <div className="build-card-body">
        <div className="build-card-name" title={item.name}>
          {item.name}
        </div>
        <div className="build-card-sub">
          <span style={{ color: accent, fontWeight: 600 }}>{classLabel}</span>
          <TrendBadge item={item} lang={lang} />
          <button
            className={`fav-btn ${isFavorite ? 'active' : ''}`}
            title={
              isFavorite
                ? tr(lang, 'Quitar de favoritos', 'Remove from favorites')
                : tr(lang, 'Añadir a favoritos', 'Add to favorites')
            }
            onClick={(e) => {
              e.stopPropagation();
              onToggleFavorite(item.slug || item.id);
            }}
          >
            <Star size={13} fill={isFavorite ? 'currentColor' : 'none'} />
          </button>
        </div>
      </div>
    </div>
  );
});
