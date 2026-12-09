import React from 'react';
import {
  BookOpen,
  Compass,
  Crosshair,
  ExternalLink,
  Flame,
  Globe,
  Loader2,
  Map as MapIcon,
  Newspaper,
  Skull,
  Sparkles,
} from 'lucide-react';
import { D4HubData } from '../types/maxroll';

interface HubResourcesViewProps {
  data: D4HubData | null;
  loading: boolean;
  onOpenExternal: (url: string) => void;
  onGoToBossLoot: () => void;
}

interface ResourceLinkItem {
  title: string;
  desc: string;
  url: string;
  badge: string;
}

const MAXROLL_SECTIONS: ResourceLinkItem[] = [
  {
    title: 'Getting Started',
    desc: 'Guías para empezar temporada, progresión de Leveling y desbloqueo de Tormento.',
    url: 'https://maxroll.gg/d4/getting-started',
    badge: 'Maxroll',
  },
  {
    title: 'Build Guides',
    desc: 'Catálogo completo de todas las guías de builds de Diablo 4 por clase.',
    url: 'https://maxroll.gg/d4/build-guides',
    badge: 'Maxroll',
  },
  {
    title: 'Meta Snapshot',
    desc: 'Resumen del meta actual de temporada y cambios más relevantes.',
    url: 'https://maxroll.gg/d4/meta',
    badge: 'Maxroll',
  },
  {
    title: 'Bosses Hub',
    desc: 'Mecánicas, ubicaciones y estrategias de Jefes de Guarida y Jefes del Mundo.',
    url: 'https://maxroll.gg/d4/bosses',
    badge: 'Maxroll',
  },
  {
    title: 'Optimal Farming Guide',
    desc: 'Rutas óptimas de experiencia, materiales, Jefes y progresión Paragón.',
    url: 'https://maxroll.gg/d4/resources/optimal-farming-guide',
    badge: 'Maxroll',
  },
  {
    title: 'Crafting Cheat Sheet',
    desc: 'Referencia rápida de Templado, Maximización, Encantamiento y Runas.',
    url: 'https://maxroll.gg/d4/resources/crafting-cheat-sheet',
    badge: 'Maxroll',
  },
  {
    title: 'Interactive World Map',
    desc: 'Mapa interactivo con Altares, Guaridas de Jefes, Mazmorras y Aspectos.',
    url: 'https://maxroll.gg/d4/map-tool',
    badge: 'Herramienta',
  },
  {
    title: 'D4Planner & Community Builds',
    desc: 'Planificador interactivo de habilidades, Paragón y builds de la comunidad.',
    url: 'https://maxroll.gg/d4/planner',
    badge: 'Herramienta',
  },
];

const DIABLONEXT_LINKS: ResourceLinkItem[] = [
  {
    title: 'Portal Diablo IV (ES)',
    desc: 'Noticias, parches, temporadas y guías completas de Diablo IV en español.',
    url: 'https://www.diablonext.com/diablo-iv/',
    badge: 'Español',
  },
  {
    title: 'Base de Datos de Objetos y Únicos',
    desc: 'Consulta objetos únicos, míticos y aspectos traducidos al español.',
    url: 'https://www.diablonext.com/diablo-iv/objetos/',
    badge: 'Base de datos',
  },
  {
    title: 'Palabras Rúnicas',
    desc: 'Listado de runas de ritual e invocación y mejores combinaciones.',
    url: 'https://www.diablonext.com/diablo-iv/palabras-runicas/',
    badge: 'Guía ES',
  },
  {
    title: 'Jefes de Guarida & Botín',
    desc: 'Guía en español de invocación, ubicaciones y recompensas de jefes.',
    url: 'https://www.diablonext.com/wiki/Jefes_de_Guarida',
    badge: 'Wiki ES',
  },
  {
    title: 'Mapa Interactivo de Santuario',
    desc: 'Mapa interactivo en español con ubicaciones clave de Santuario.',
    url: 'https://www.diablonext.com/diablo-iv/mapa-interactivo/',
    badge: 'Mapa ES',
  },
  {
    title: 'Marea Infernal, Hordas & Kurast',
    desc: 'Guías en español de Mareas Infernales, Hordas, Infraciudad y Óbolos.',
    url: 'https://www.diablonext.com/wiki/Hordas_Infernales/',
    badge: 'Endgame ES',
  },
];

export const HubResourcesView: React.FC<HubResourcesViewProps> = ({
  data,
  loading,
  onOpenExternal,
  onGoToBossLoot,
}) => {
  const articles = data ? [...data.featuredNews, ...data.seasonalNews] : [];
  // Deduplicate news by id
  const uniqueArticles = articles.filter(
    (art, idx, arr) => arr.findIndex((x) => x.id === art.id) === idx
  );

  return (
    <div>
      <div className="tier-header-card">
        <div className="tier-header-top">
          <div>
            <h1 className="tier-title">Noticias, Guías & Recursos de Diablo 4</h1>
            <div className="tier-meta-row">
              <span className="tier-meta-item">
                <Newspaper size={13} color="#e0a94c" />
                Novedades en vivo desde <strong>maxroll.gg/d4</strong>
              </span>
              <span className="tier-meta-item">
                <Globe size={13} color="#e0a94c" />
                Accesos directos a <strong>Maxroll</strong> y <strong>DiabloNext (ES)</strong>
              </span>
            </div>
          </div>

          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button className="btn btn-gold" onClick={onGoToBossLoot}>
              <Crosshair size={14} /> Abrir Target Farming Integrado
            </button>
            <button className="btn" onClick={() => onOpenExternal('https://maxroll.gg/d4')}>
              <ExternalLink size={14} /> Maxroll D4
            </button>
          </div>
        </div>
      </div>

      {/* Live News from Maxroll D4 */}
      <div className="section-card">
        <div className="section-title">
          <Flame size={16} /> Noticias Destacadas y Parches (Maxroll.gg/d4)
        </div>

        {loading && uniqueArticles.length === 0 ? (
          <div className="center-state" style={{ padding: '32px 16px' }}>
            <Loader2 size={24} className="spin" color="#e0a94c" />
            <div style={{ fontSize: 13 }}>Cargando noticias recientes de Maxroll D4...</div>
          </div>
        ) : uniqueArticles.length > 0 ? (
          <div className="news-grid">
            {uniqueArticles.slice(0, 8).map((art) => (
              <button
                key={art.id}
                className="news-card"
                onClick={() => onOpenExternal(art.url)}
              >
                {art.imageUrl && (
                  <div className="news-thumb-wrap">
                    <img src={art.imageUrl} alt={art.title} className="news-thumb" loading="lazy" decoding="async" />
                    {art.tags[0] && <span className="news-tag-badge">{art.tags[0]}</span>}
                  </div>
                )}
                <div className="news-card-body">
                  <div className="news-title">{art.title}</div>
                  {art.excerpt && <div className="news-excerpt">{art.excerpt}</div>}
                  <div className="news-footer">
                    <span>
                      {art.author} {art.dateFormatted ? `· ${art.dateFormatted}` : ''}
                    </span>
                    <ExternalLink size={13} />
                  </div>
                </div>
              </button>
            ))}
          </div>
        ) : (
          <div style={{ fontSize: 13, color: '#706980' }}>
            No se pudieron cargar noticias ahora mismo. Pulsa "Actualizar" para reintentar.
          </div>
        )}
      </div>

      {/* Maxroll D4 Navigation Hub */}
      <div className="section-card">
        <div className="section-title">
          <Compass size={16} /> Secciones de Maxroll.gg/d4
        </div>
        <div className="resource-grid">
          {MAXROLL_SECTIONS.map((item) => (
            <button
              key={item.url}
              className="resource-card"
              onClick={() => onOpenExternal(item.url)}
            >
              <div className="resource-card-top">
                <span className="resource-title">{item.title}</span>
                <span className="resource-badge">{item.badge}</span>
              </div>
              <div className="resource-desc">{item.desc}</div>
              <div className="resource-link-row">
                <span>Abrir en Maxroll</span>
                <ExternalLink size={12} />
              </div>
            </button>
          ))}
        </div>
      </div>

      {/* DiabloNext ES */}
      <div className="section-card">
        <div className="section-title">
          <BookOpen size={16} /> DiabloNext — Recursos y Wiki en Español
        </div>
        <div className="resource-grid">
          {DIABLONEXT_LINKS.map((item) => (
            <button
              key={item.url}
              className="resource-card"
              onClick={() => onOpenExternal(item.url)}
            >
              <div className="resource-card-top">
                <span className="resource-title">{item.title}</span>
                <span className="resource-badge es">{item.badge}</span>
              </div>
              <div className="resource-desc">{item.desc}</div>
              <div className="resource-link-row">
                <span>diablonext.com</span>
                <ExternalLink size={12} />
              </div>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};
