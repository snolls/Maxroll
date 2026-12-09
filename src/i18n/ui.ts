import { GameLanguage, TierCategoryKey } from '../types/maxroll';

export function isEn(lang: GameLanguage): boolean {
  return lang === 'enus';
}

export function tr(lang: GameLanguage, es: string, en: string): string {
  return lang === 'enus' ? en : es;
}

export const CLASS_LABELS_BY_LANG: Record<GameLanguage, Record<string, string>> = {
  eses: {
    barbarian: 'Bárbaro',
    druid: 'Druida',
    necromancer: 'Nigromante',
    paladin: 'Paladín',
    rogue: 'Pícaro',
    sorcerer: 'Hechicero',
    spiritborn: 'Espiritualista',
    warlock: 'Brujo',
    general: 'Todas las clases',
  },
  enus: {
    barbarian: 'Barbarian',
    druid: 'Druid',
    necromancer: 'Necromancer',
    paladin: 'Paladin',
    rogue: 'Rogue',
    sorcerer: 'Sorcerer',
    spiritborn: 'Spiritborn',
    warlock: 'Warlock',
    general: 'All classes',
  },
};

export function getClassLabel(lang: GameLanguage, slug: string): string {
  return CLASS_LABELS_BY_LANG[lang][slug] || CLASS_LABELS_BY_LANG.eses[slug] || slug;
}

export const TIER_CATEGORY_LABELS_BY_LANG: Record<
  GameLanguage,
  Record<TierCategoryKey, { label: string; description: string }>
> = {
  eses: {
    endgame: {
      label: 'Endgame General',
      description: 'Ranking global de builds para contenido endgame equilibrando velocidad, daño y supervivencia.',
    },
    leveling: {
      label: 'Leveling',
      description: 'Mejores builds para subir de nivel rápido al inicio de temporada sin equipo único.',
    },
    push: {
      label: 'Pit & Tower Push',
      description: 'Builds optimizadas para empujar niveles máximos de Foso (Pit) y Torre.',
    },
    speedfarming: {
      label: 'Speedfarming',
      description: 'Máxima velocidad de limpieza para farmear materiales, experiencia y Mareas Infernales.',
    },
    bossing: {
      label: 'Bossing',
      description: 'Especialistas en daño a un solo objetivo y supervivencia frente a Jefes de Guarida.',
    },
  },
  enus: {
    endgame: {
      label: 'Endgame General',
      description: 'Overall endgame build ranking balancing clear speed, damage, and survivability.',
    },
    leveling: {
      label: 'Leveling',
      description: 'Best builds to level up quickly at season start without unique gear.',
    },
    push: {
      label: 'Pit & Tower Push',
      description: 'Builds optimized for pushing the highest Pit and Tower tiers.',
    },
    speedfarming: {
      label: 'Speedfarming',
      description: 'Maximum clear speed for farming materials, XP, and Helltides.',
    },
    bossing: {
      label: 'Bossing',
      description: 'Single-target damage and survivability specialists for Lair Bosses.',
    },
  },
};
