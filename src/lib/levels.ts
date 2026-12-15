export type Level = 0 | 1 | 2 | 3 | 4;

export const levelChoices = [4, 2, 1] as const;
export type LevelChoice = typeof levelChoices[number];

export function displayLevel(level: Level): LevelChoice | 0 {
  return level === 3 ? 4 : level;
}

const labels = {
  0: 'Slut',
  1: 'Behöver påfyllas',
  2: 'Under hälften',
  4: 'Mycket kvar',
};

const opacities = {
  0: 0.25,
  1: 0.4,
  2: 0.6,
  4: 1,
};

const opacityTokens = {
  0: 'var(--level-out)',
  1: 'var(--level-quarter)',
  2: 'var(--level-half)',
  4: 'var(--level-full)',
};

export function getLevelLabel(level: Level): string {
  return labels[displayLevel(level)];
}

export function getLevelOpacity(level: Level): number {
  return opacities[displayLevel(level)];
}

export function getLevelOpacityToken(level: Level): string {
  return opacityTokens[displayLevel(level)];
}
