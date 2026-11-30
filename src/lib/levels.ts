export type Level = 0 | 1 | 2 | 3 | 4;

const labels: Record<Level, string> = {
  0: 'Slut',
  1: '¼ kvar',
  2: '½ kvar',
  3: '¾ kvar',
  4: 'Full',
};

const opacities: Record<Level, number> = {
  0: 0.25,
  1: 0.4,
  2: 0.6,
  3: 0.8,
  4: 1,
};

const opacityTokens: Record<Level, string> = {
  0: 'var(--level-out)',
  1: 'var(--level-quarter)',
  2: 'var(--level-half)',
  3: 'var(--level-3q)',
  4: 'var(--level-full)',
};

export function getLevelLabel(level: Level): string {
  return labels[level];
}

export function getLevelOpacity(level: Level): number {
  return opacities[level];
}

export function getLevelOpacityToken(level: Level): string {
  return opacityTokens[level];
}
