import React, { useMemo } from 'react';
import {
  BookOpen,
  Compass,
  Crosshair,
  ExternalLink,
  Flame,
  Globe,
  Loader2,
  Newspaper,
} from 'lucide-react';
import { D4HubData, GameLanguage } from '../types/maxroll';
import { tr } from '../i18n/ui';

interface HubResourcesViewProps {
  data: D4HubData | null;
  loading: boolean;
  lang: GameLanguage;
  onOpenExternal: (url: string) => void;
  onGoToBossLoot: () => void;
}

interface ResourceLinkItem {
  title: string;
  desc: string;
  url: string;
  badge: string;
}

function getMaxrollSections(lang: GameLanguage): ResourceLinkItem[] {
  return [
    {
      title: 'Getting Started',
      desc: tr(
        lang,
        'Guías para empezar temporada, progresión de Leveling y desbloqueo de Tormento.',
        'Season start guides, Leveling progression, and Torment tier unlocks.'
      ),
      url: 'https://maxroll.gg/d4/getting-started',
      badge: 'Maxroll',
    },
    {
      title: 'Build Guides',
      desc: tr(
        lang,
        'Catálogo completo de todas las guías de builds de Diablo 4 por clase.',
        'Full catalog of Diablo 4 build guides organized by class.'
      ),
      url: 'https://maxroll.gg/d4/build-guides',
      badge: 'Maxroll',
    },
    {
      title: 'Meta Snapshot',
      desc: tr(
        lang,
        'Resumen del meta actual de temporada y cambios más relevantes.',
        'Current season meta overview and most important balance changes.'
      ),
      url: 'https://maxroll.gg/d4/meta',
      badge: 'Maxroll',
    },
    {
      title: 'Bosses Hub',
      desc: tr(
        lang,
        'Mecánicas, ubicaciones y estrategias de Jefes de Guarida y Jefes del Mundo.',
        'Mechanics, locations, and strategies for Lair Bosses and World Bosses.'
      ),
      url: 'https://maxroll.gg/d4/bosses',
      badge: 'Maxroll',
    },
    {
      title: 'Optimal Farming Guide',
      desc: tr(
        lang,
        'Rutas óptimas de experiencia, materiales, Jefes y progresión Paragón.',
        'Optimal routes for XP, materials, Bosses, and Paragon progression.'
      ),
      url: 'https://maxroll.gg/d4/resources/optimal-farming-guide',
      badge: 'Maxroll',
    },
    {
      title: 'Crafting Cheat Sheet',
      desc: tr(
        lang,
        'Referencia rápida de Templado, Maximización, Encantamiento y Runas.',
        'Quick reference for Tempering, Masterworking, Enchanting, and Runes.'
      ),
      url: 'https://maxroll.gg/d4/resources/crafting-cheat-sheet',
      badge: 'Maxroll',
    },
    {
      title: 'Interactive World Map',
      desc: tr(
        lang,
        'Mapa interactivo con Altares, Guaridas de Jefes, Mazmorras y Aspectos.',
        'Interactive map with Altars, Boss Lairs, Dungeons, and Aspects.'
      ),
      url: 'https://maxroll.gg/d4/map-tool',
      badge: tr(lang, 'Herramienta', 'Tool'),
    },
    {
      title: 'D4Planner & Community Builds',
      desc: tr(
        lang,
        'Planificador interactivo de habilidades, Paragón y builds de la comunidad.',
        'Interactive planner for Skills, Paragon boards, and community builds.'
      ),
      url: 'https://maxroll.gg/d4/planner',
      badge: tr(lang, 'Herramienta', 'Tool'),
    },
  ];
}

function getDiabloNextLinks(lang: GameLanguage): ResourceLinkItem[] {
  return [
    {
      title: tr(lang, 'Portal Diablo IV (ES)', 'Diablo IV Portal (ES)'),
      desc: tr(
        lang,
        'Noticias, parches, temporadas y guías completas de Diablo IV en español.',
        'Spanish Diablo IV news, patch notes, seasons, and guides.'
      ),
      url: 'https://www.diablonext.com/diablo-iv/',
      badge: tr(lang, 'Español', 'Spanish'),
    },
    {
      title: tr(lang, 'Base de Datos de Objetos y Únicos', 'Items & Uniques Database (ES)'),
      desc: tr(
        lang,
        'Consulta objetos únicos, míticos y aspectos traducidos al español.',
        'Browse Unique, Mythic items, and Aspects in Spanish.'
      ),
      url: 'https://www.diablonext.com/diablo-iv/objetos/',
      badge: tr(lang, 'Base de datos', 'Database'),
    },
    {
      title: tr(lang, 'Palabras Rúnicas', 'Runewords (ES)'),
      desc: tr(
        lang,
        'Listado de runas de ritual e invocación y mejores combinaciones.',
        'List of Ritual and Invocation runes and top combinations.'
      ),
      url: 'https://www.diablonext.com/diablo-iv/palabras-runicas/',
      badge: tr(lang, 'Guía ES', 'ES Guide'),
    },
    {
      title: tr(lang, 'Jefes de Guarida & Botín', 'Lair Bosses & Loot (ES)'),
      desc: tr(
        lang,
        'Guía en español de invocación, ubicaciones y recompensas de jefes.',
        'Spanish guide to boss summoning, locations, and rewards.'
      ),
      url: 'https://www.diablonext.com/wiki/Jefes_de_Guarida',
      badge: 'Wiki ES',
    },
    {
      title: tr(lang, 'Mapa Interactivo de Santuario', 'Sanctuary Interactive Map (ES)'),
      desc: tr(
        lang,
        'Mapa interactivo en español con ubicaciones clave de Santuario.',
        'Interactive Spanish map with key Sanctuary locations.'
      ),
      url: 'https://www.diablonext.com/diablo-iv/mapa-interactivo/',
      badge: tr(lang, 'Mapa ES', 'ES Map'),
    },
    {
      title: tr(lang, 'Marea Infernal, Hordas & Kurast', 'Helltide, Hordes & Kurast (ES)'),
      desc: tr(
        lang,
        'Guías en español de Mareas Infernales, Hordas, Infraciudad y Óbolos.',
        'Spanish guides for Helltides, Infernal Hordes, Undercity, and Obols.'
      ),
      url: 'https://www.diablonext.com/wiki/Hordas_Infernales/',
      badge: 'Endgame ES',
    },
  ];
}

export const HubResourcesView: React.FC<HubResourcesViewProps> = ({
  data,
  loading,
  lang,
  onOpenExternal,
  onGoToBossLoot,
}) => {
  const articles = data ? [...data.featuredNews, ...data.seasonalNews] : [];
  const uniqueArticles = articles.filter(
    (art, idx, arr) => arr.findIndex((x) => x.id === art.id) === idx
  );
  const maxrollSections = useMemo(() => getMaxrollSections(lang), [lang]);
  const diablonextLinks = useMemo(() => getDiabloNextLinks(lang), [lang]);

  return (
    <div>
      <div className="tier-header-card">
        <div className="tier-header-top">
          <div>
            <h1 className="tier-title">
              {tr(lang, 'Noticias, Guías & Recursos de Diablo 4', 'Diablo 4 News, Guides & Resources')}
            </h1>
            <div className="tier-meta-row">
              <span className="tier-meta-item">
                <Newspaper size={13} color="#e0a94c" />
                {tr(lang, 'Novedades en vivo desde', 'Live updates from')} <strong>maxroll.gg/d4</strong>
              </span>
              <span className="tier-meta-item">
                <Globe size={13} color="#e0a94c" />
                {tr(lang, 'Accesos directos a', 'Quick links to')} <strong>Maxroll</strong> &{' '}
                <strong>DiabloNext (ES)</strong>
              </span>
            </div>
          </div>

          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button className="btn btn-gold" onClick={onGoToBossLoot}>
              <Crosshair size={14} /> {tr(lang, 'Abrir Target Farming Integrado', 'Open Integrated Target Farming')}
            </button>
            <button className="btn" onClick={() => onOpenExternal('https://maxroll.gg/d4')}>
              <ExternalLink size={14} /> Maxroll D4
            </button>
          </div>
        </div>
      </div>

      <div className="section-card">
        <div className="section-title">
          <Flame size={16} />{' '}
          {tr(lang, 'Noticias Destacadas y Parches (Maxroll.gg/d4)', 'Featured News & Patches (Maxroll.gg/d4)')}
        </div>

        {loading && uniqueArticles.length === 0 ? (
          <div className="center-state" style={{ padding: '32px 16px' }}>
            <Loader2 size={24} className="spin" color="#e0a94c" />
            <div style={{ fontSize: 13 }}>
              {tr(lang, 'Cargando noticias recientes de Maxroll D4...', 'Loading latest Maxroll D4 news...')}
            </div>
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
            {tr(
              lang,
              'No se pudieron cargar noticias ahora mismo. Pulsa "Actualizar" para reintentar.',
              'Could not load news right now. Click "Refresh" to retry.'
            )}
          </div>
        )}
      </div>

      <div className="section-card">
        <div className="section-title">
          <Compass size={16} /> {tr(lang, 'Secciones de Maxroll.gg/d4', 'Maxroll.gg/d4 Sections')}
        </div>
        <div className="resource-grid">
          {maxrollSections.map((item) => (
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
                <span>{tr(lang, 'Abrir en Maxroll', 'Open on Maxroll')}</span>
                <ExternalLink size={12} />
              </div>
            </button>
          ))}
        </div>
      </div>

      <div className="section-card">
        <div className="section-title">
          <BookOpen size={16} />{' '}
          {tr(lang, 'DiabloNext — Recursos y Wiki en Español', 'DiabloNext — Spanish Community Wiki & Resources')}
        </div>
        <div className="resource-grid">
          {diablonextLinks.map((item) => (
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
