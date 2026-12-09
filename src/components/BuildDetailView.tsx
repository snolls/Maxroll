import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ExternalLink,
  Shield,
  Sparkles,
  Swords,
  BarChart3,
  BookOpen,
  Calendar,
  User,
  Star,
  Loader2,
  Gem,
  Compass,
  Crosshair,
} from 'lucide-react';
import { BuildDetailData, ResolvedGearItem } from '../types/maxroll';
import { CLASS_COLORS } from './BuildCard';

interface BuildDetailViewProps {
  buildNameFallback: string;
  data: BuildDetailData | null;
  loading: boolean;
  isFavorite: boolean;
  onBack: () => void;
  onToggleFavorite: (slug: string) => void;
  onOpenExternal: (url: string) => void;
  onFindFarmSource?: (itemName: string) => void;
}

type DetailSection = 'overview' | 'gear' | 'aspects_stats' | 'notes';

const RARITY_LABELS: Record<ResolvedGearItem['rarity'], string> = {
  mythic: 'Mítico Único',
  unique: 'Único',
  set: 'Conjunto',
  legendary: 'Legendario',
  rare: 'Raro',
};

const GearItemCard: React.FC<{
  item: ResolvedGearItem;
  onFindFarmSource?: (itemName: string) => void;
}> = React.memo(({ item, onFindFarmSource }) => {
  return (
    <div className={`gear-card rarity-${item.rarity}`}>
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
            {item.slotName} · {RARITY_LABELS[item.rarity]}
            {item.power > 0 ? ` · ${item.power} IP` : ''}
          </div>
          <div className={`gear-item-name rarity-${item.rarity}`} title={item.name}>
            {item.name}
          </div>
          {(item.baseType || item.setName) && (
            <div style={{ fontSize: 11.5, color: '#706980', marginTop: 1 }}>
              {item.baseType}
              {item.setName ? `${item.baseType ? ' · ' : ''}Conjunto: ${item.setName}` : ''}
            </div>
          )}
        </div>
      </div>

      {item.farmSources && item.farmSources.length > 0 && (
        <button
          type="button"
          className="farm-source-btn"
          onClick={() => onFindFarmSource?.(item.name)}
          title="Ver en tabla de Jefes y Target Farming"
        >
          <Crosshair size={12} />
          <span>Farmear en: {item.farmSources.join(' · ')}</span>
        </button>
      )}

      {item.aspect && (
        <div className="gear-aspect-box">
          <div className="gear-aspect-title">{item.aspect.name}</div>
          {item.aspect.description && (
            <div className="gear-aspect-desc">{item.aspect.description}</div>
          )}
        </div>
      )}

      {item.explicits.length > 0 && (
        <ul className="affix-list">
          {item.explicits.map((aff, idx) => (
            <li key={`${aff.nid}-${idx}`} className={`affix-item ${aff.isGreater ? 'greater' : ''}`}>
              <span className="affix-bullet">{aff.isGreater ? '★' : '◆'}</span>
              <span>{aff.text}</span>
            </li>
          ))}
        </ul>
      )}

      {item.tempered.length > 0 && (
        <ul className="affix-list" style={{ paddingTop: 4, borderTop: '1px dashed rgba(56,189,248,0.2)' }}>
          {item.tempered.map((aff, idx) => (
            <li key={`temp-${aff.nid}-${idx}`} className="affix-item tempered">
              <span className="affix-bullet">❖</span>
              <span>
                <strong style={{ color: '#7dd3fc', fontWeight: 600 }}>Templado: </strong>
                {aff.text}
              </span>
            </li>
          ))}
        </ul>
      )}

      {item.sockets.length > 0 && (
        <div className="sockets-row">
          {item.sockets.map((sock, idx) => (
            <span
              key={`${sock.id}-${idx}`}
              className={`socket-chip ${sock.kind === 'rune' ? 'rune' : ''}`}
              title={sock.description || sock.name}
            >
              {sock.iconUrl ? <img src={sock.iconUrl} alt={sock.name} loading="lazy" decoding="async" /> : <Gem size={12} />}
              <span>{sock.name}</span>
            </span>
          ))}
        </div>
      )}
    </div>
  );
});

export const BuildDetailView: React.FC<BuildDetailViewProps> = ({
  buildNameFallback,
  data,
  loading,
  isFavorite,
  onBack,
  onToggleFavorite,
  onOpenExternal,
  onFindFarmSource,
}) => {
  const [variantIdx, setVariantIdx] = useState(0);
  const [section, setSection] = useState<DetailSection>('overview');

  useEffect(() => {
    if (!data) return;
    // Prefer "Endgame" variant by default if available, otherwise first
    const idx = data.variants.findIndex((v) => /endgame|ancestral/i.test(v.name));
    setVariantIdx(idx >= 0 ? idx : 0);
  }, [data?.slug]);

  if (!data && loading) {
    return (
      <div className="center-state">
        <Loader2 size={32} className="spin" color="#e0a94c" />
        <div style={{ fontSize: 15, fontWeight: 700, color: '#f3f1f6' }}>
          Cargando guía de {buildNameFallback} desde Maxroll.gg...
        </div>
        <div style={{ fontSize: 12.5 }}>
          Descargando equipamiento, aspectos, habilidades y prioridades de estadísticas
        </div>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="center-state">
        <div style={{ fontSize: 15, fontWeight: 700 }}>No se pudo cargar la guía</div>
        <button className="btn" onClick={onBack}>
          <ArrowLeft size={14} /> Volver a Tier List
        </button>
      </div>
    );
  }

  const activeVariant = data.variants[variantIdx] || data.variants[0] || null;
  const classColor = CLASS_COLORS[data.classSlug] || '#e0a94c';

  return (
    <div>
      <div className="detail-header">
        <div className="detail-header-top">
          <div>
            <button
              className="btn btn-ghost"
              style={{ padding: '4px 8px', marginBottom: 8, marginLeft: -8 }}
              onClick={onBack}
            >
              <ArrowLeft size={14} /> Volver a Tier Lists
            </button>
            <h1 className="detail-title">{data.title}</h1>
            <div className="detail-badges">
              <span className="meta-badge" style={{ borderColor: classColor, color: classColor }}>
                {data.className}
              </span>
              {data.season && <span className="meta-badge gold">{data.season}</span>}
              <span className="meta-badge">
                <User size={12} /> {data.author}
              </span>
              <span className="meta-badge">
                <Calendar size={12} /> Actualizada: {data.modifiedIso || 'Reciente'}
              </span>
            </div>
          </div>

          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button
              className={`btn ${isFavorite ? 'btn-gold' : ''}`}
              onClick={() => onToggleFavorite(data.slug)}
            >
              <Star size={14} fill={isFavorite ? 'currentColor' : 'none'} />
              {isFavorite ? 'Favorita' : 'Guardar'}
            </button>
            {data.plannerUrl && (
              <button className="btn" onClick={() => onOpenExternal(data.plannerUrl!)}>
                <Compass size={14} /> Planner Maxroll
              </button>
            )}
            <button className="btn btn-gold" onClick={() => onOpenExternal(data.url)}>
              <ExternalLink size={14} /> Guía en Maxroll
            </button>
          </div>
        </div>

        {data.variants.length > 0 && (
          <div className="variant-tabs">
            <span style={{ fontSize: 12, color: '#706980', fontWeight: 700, marginRight: 4 }}>
              PROGRESIÓN:
            </span>
            {data.variants.map((v, idx) => (
              <button
                key={`${v.name}-${idx}`}
                className={`variant-pill ${variantIdx === idx ? 'active' : ''}`}
                onClick={() => setVariantIdx(idx)}
              >
                {v.name}
              </button>
            ))}
          </div>
        )}
      </div>

      {activeVariant ? (
        <>
          <div className="detail-subnav">
            <button
              className={`subnav-btn ${section === 'overview' ? 'active' : ''}`}
              onClick={() => setSection('overview')}
            >
              <Swords size={14} /> Habilidades & Resumen
            </button>
            <button
              className={`subnav-btn ${section === 'gear' ? 'active' : ''}`}
              onClick={() => setSection('gear')}
            >
              <Shield size={14} /> Equipo ({activeVariant.gear.length})
            </button>
            <button
              className={`subnav-btn ${section === 'aspects_stats' ? 'active' : ''}`}
              onClick={() => setSection('aspects_stats')}
            >
              <BarChart3 size={14} /> Aspectos ({activeVariant.aspectsSummary.length}) & Stats
            </button>
            <button
              className={`subnav-btn ${section === 'notes' ? 'active' : ''}`}
              onClick={() => setSection('notes')}
            >
              <BookOpen size={14} /> Notas, FAQs & Cambios
              {data.translatingNotes && <Loader2 size={12} className="spin" color="#e0a94c" />}
            </button>
          </div>

          {section === 'overview' && (
            <>
              <div className="section-card">
                <div className="section-title">
                  <Swords size={16} /> Barra de Habilidades ({activeVariant.name})
                </div>
                {activeVariant.skillBar.length > 0 ? (
                  <div className="skills-grid">
                    {activeVariant.skillBar.map((sk, idx) => (
                      <div key={`${sk.id}-${idx}`} className="skill-card">
                        {sk.iconUrl ? (
                          <img src={sk.iconUrl} alt={sk.name} className="skill-icon" loading="lazy" decoding="async" />
                        ) : (
                          <div
                            className="skill-icon"
                            style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}
                          >
                            <Sparkles size={18} color="#e0a94c" />
                          </div>
                        )}
                        <div style={{ minWidth: 0 }}>
                          <div className="skill-name">
                            {sk.name}
                            {sk.ranks ? (
                              <span style={{ color: '#e0a94c', fontSize: 12, marginLeft: 6 }}>
                                Rango {sk.ranks}
                              </span>
                            ) : null}
                          </div>
                          {sk.category && <div className="skill-cat">{sk.category}</div>}
                          {sk.description && <div className="skill-desc">{sk.description}</div>}
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div style={{ color: '#706980', fontSize: 13 }}>
                    Sin habilidades configuradas en esta variante.
                  </div>
                )}
              </div>

              {activeVariant.enchants.length > 0 && (
                <div className="section-card">
                  <div className="section-title">
                    <Sparkles size={16} /> Mecánica de Clase / Encantamientos
                  </div>
                  <div className="skills-grid">
                    {activeVariant.enchants.map((sk, idx) => (
                      <div key={`ench-${sk.id}-${idx}`} className="skill-card">
                        {sk.iconUrl && <img src={sk.iconUrl} alt={sk.name} className="skill-icon" loading="lazy" decoding="async" />}
                        <div>
                          <div className="skill-name">{sk.name}</div>
                          {sk.description && <div className="skill-desc">{sk.description}</div>}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {(activeVariant.mercenary.primary || activeVariant.mercenary.reinforcement) && (
                <div className="section-card">
                  <div className="section-title">
                    <User size={16} /> Mercenarios
                  </div>
                  <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap', fontSize: 13.5 }}>
                    {activeVariant.mercenary.primary && (
                      <div className="meta-badge gold">
                        Principal: <strong>{activeVariant.mercenary.primary}</strong>
                      </div>
                    )}
                    {activeVariant.mercenary.reinforcement && (
                      <div className="meta-badge">
                        Refuerzo: <strong>{activeVariant.mercenary.reinforcement}</strong>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {data.introText && (
                <div className="section-card">
                  <div className="section-title">
                    <BookOpen size={16} /> Introducción de la Build
                  </div>
                  <div className="prose-block">{data.introText}</div>
                </div>
              )}

              {data.summaryText && (
                <div className="section-card">
                  <div className="section-title">
                    <Sparkles size={16} /> Resumen Final
                  </div>
                  <div className="prose-block">{data.summaryText}</div>
                </div>
              )}
            </>
          )}

          {section === 'gear' && (
            <>
              <div className="section-card">
                <div className="section-title">
                  <Shield size={16} /> Equipamiento Principal — {activeVariant.name}
                </div>
                <div className="gear-grid">
                  {activeVariant.gear.map((item) => (
                    <GearItemCard key={item.slotId} item={item} onFindFarmSource={onFindFarmSource} />
                  ))}
                </div>
              </div>

              {activeVariant.talisman.length > 0 && (
                <div className="section-card">
                  <div className="section-title">
                    <Gem size={16} /> Talismán, Sellos y Amuletos ({activeVariant.talisman.length})
                  </div>
                  <div className="gear-grid">
                    {activeVariant.talisman.map((item) => (
                      <GearItemCard key={item.slotId} item={item} onFindFarmSource={onFindFarmSource} />
                    ))}
                  </div>
                </div>
              )}
            </>
          )}

          {section === 'aspects_stats' && (
            <>
              <div className="section-card">
                <div className="section-title">
                  <Sparkles size={16} /> Aspectos y Poderes Únicos Requeridos ({activeVariant.name})
                </div>
                <div className="gear-grid">
                  {activeVariant.aspectsSummary.map((entry, idx) => (
                    <div key={idx} className="gear-card rarity-legendary">
                      <div className="gear-slot-label">{entry.slotName}</div>
                      <div className="gear-aspect-title" style={{ fontSize: 14 }}>
                        {entry.aspect.name}
                      </div>
                      <div className="gear-aspect-desc">{entry.aspect.description}</div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="section-card">
                <div className="section-title">
                  <BarChart3 size={16} /> Prioridad de Estadísticas (Frecuencia en Equipo)
                </div>
                <div className="stats-grid">
                  {activeVariant.statPriorities.map((st) => (
                    <div key={st.name} className="stat-card">
                      <div className="stat-top">
                        <span className="stat-name">{st.name}</span>
                        <span className="stat-count">
                          {st.count} {st.count === 1 ? 'pieza' : 'piezas'}
                        </span>
                      </div>
                      <div className="stat-slots">{st.slots.join(' · ')}</div>
                    </div>
                  ))}
                </div>
              </div>
            </>
          )}

          {section === 'notes' && (
            <>
              {data.translatingNotes && (
                <div className="translating-banner">
                  <Loader2 size={14} className="spin" color="#e0a94c" />
                  <span>Traduciendo notas y FAQs al español en segundo plano...</span>
                </div>
              )}
              {activeVariant.notes.equipment && (
                <div className="section-card">
                  <div className="section-title">Notas de Equipamiento</div>
                  <div className="prose-block">{activeVariant.notes.equipment}</div>
                </div>
              )}
              {activeVariant.notes.skills && (
                <div className="section-card">
                  <div className="section-title">Notas de Habilidades</div>
                  <div className="prose-block">{activeVariant.notes.skills}</div>
                </div>
              )}
              {activeVariant.notes.paragon && (
                <div className="section-card">
                  <div className="section-title">Notas de Paragón</div>
                  <div className="prose-block">{activeVariant.notes.paragon}</div>
                </div>
              )}
              {activeVariant.faqs.length > 0 && (
                <div className="section-card">
                  <div className="section-title">Preguntas Frecuentes (FAQ)</div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                    {activeVariant.faqs.map((faq, idx) => (
                      <div key={idx} className="changelog-entry">
                        <div className="changelog-date">{faq.title}</div>
                        <div className="prose-block">{faq.answer}</div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
              {data.changelog.length > 0 && (
                <div className="section-card">
                  <div className="section-title">Historial de Cambios</div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                    {data.changelog.map((c, idx) => (
                      <div key={idx} className="changelog-entry">
                        <div className="changelog-date">{c.date}</div>
                        <div className="prose-block">{c.text}</div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}
        </>
      ) : (
        /* Fallback for classic article-based guides without plannerProfile */
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {data.translatingNotes && (
            <div className="translating-banner">
              <Loader2 size={14} className="spin" color="#e0a94c" />
              <span>Traduciendo contenido de la guía al español en segundo plano...</span>
            </div>
          )}
          {data.fallbackSections.map((sec, idx) => (
            <div key={idx} className="section-card">
              <div className="section-title">{sec.heading}</div>
              <div className="prose-block">{sec.text}</div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
