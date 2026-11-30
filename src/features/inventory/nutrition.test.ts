import { describe, expect, it } from 'vitest';
import { assessNutrition } from './nutrition';
import type { Nutrition } from './types';

// Builds a baseline Nutrition object with all fields null unless overridden.
const nutrition = (
  overrides: Partial<Omit<Nutrition, 'per100'>> & {
    per100?: Partial<Nutrition['per100']>;
  } = {},
): Nutrition => ({
  nutriscore: overrides.nutriscore ?? null,
  nova: overrides.nova ?? null,
  per100: {
    energyKcal: null,
    fat: null,
    saturatedFat: null,
    carbs: null,
    sugars: null,
    fiber: null,
    protein: null,
    salt: null,
    ...overrides.per100,
  },
});

describe('assessNutrition', () => {
  it('returns ok with empty reasons when all values are null', () => {
    expect(assessNutrition(nutrition())).toEqual({ verdict: 'ok', reasons: [] });
  });

  it('flags high sugar (30 g) as bad and ignores moderate sugar (10 g)', () => {
    const highSugar = assessNutrition(nutrition({ per100: { sugars: 30 } }));
    expect(highSugar.reasons).toEqual([{ good: false, text: 'Mycket socker: 30 g per 100 g' }]);

    const moderateSugar = assessNutrition(nutrition({ per100: { sugars: 10 } }));
    expect(moderateSugar.reasons).toEqual([]);
  });

  it('marks high saturated fat (8 g) as bad and low saturated fat (1 g) as good', () => {
    expect(assessNutrition(nutrition({ per100: { saturatedFat: 8 } })).reasons).toEqual([
      { good: false, text: 'Mycket mättat fett: 8 g per 100 g' },
    ]);
    expect(assessNutrition(nutrition({ per100: { saturatedFat: 1 } })).reasons).toEqual([
      { good: true, text: 'Lite mättat fett: 1 g per 100 g' },
    ]);
  });

  it('marks high salt (2 g) as bad and low salt (0.1 g) as good', () => {
    expect(assessNutrition(nutrition({ per100: { salt: 2 } })).reasons).toEqual([
      { good: false, text: 'Mycket salt: 2 g per 100 g' },
    ]);
    // Swedish locale formats decimals with a comma.
    expect(assessNutrition(nutrition({ per100: { salt: 0.1 } })).reasons).toEqual([
      { good: true, text: 'Lite salt: 0,1 g per 100 g' },
    ]);
  });

  it('marks high fiber (7 g) and high protein (12 g) as good', () => {
    const result = assessNutrition(nutrition({ per100: { fiber: 7, protein: 12 } }));
    expect(result.reasons).toEqual([
      { good: true, text: 'Mycket fibrer: 7 g per 100 g' },
      { good: true, text: 'Mycket protein: 12 g per 100 g' },
    ]);
  });

  it('marks NOVA 4 as bad and NOVA 1 as good', () => {
    expect(assessNutrition(nutrition({ nova: 4 })).reasons).toEqual([
      { good: false, text: 'Ultraprocessad (NOVA 4)' },
    ]);
    expect(assessNutrition(nutrition({ nova: 1 })).reasons).toEqual([
      { good: true, text: 'Obearbetad (NOVA 1)' },
    ]);
  });

  it('formats Nutri-Score B as good, E as bad, and omits C', () => {
    expect(assessNutrition(nutrition({ nutriscore: 'b' })).reasons).toEqual([
      { good: true, text: 'Nutri-Score B' },
    ]);
    expect(assessNutrition(nutrition({ nutriscore: 'e' })).reasons).toEqual([
      { good: false, text: 'Nutri-Score E' },
    ]);
    expect(assessNutrition(nutrition({ nutriscore: 'c' })).reasons).toEqual([]);
  });

  it('calculates verdict from weighted good and bad reasons', () => {
    // Nutri-Score has weight 2, which meets the threshold on its own.
    expect(assessNutrition(nutrition({ nutriscore: 'a' })).verdict).toBe('good');
    expect(assessNutrition(nutrition({ nutriscore: 'e' })).verdict).toBe('bad');

    // Equal weights or a single weight-1 indicator result in 'ok'.
    expect(assessNutrition(nutrition({ per100: { fiber: 7, sugars: 30 } })).verdict).toBe('ok');
    expect(assessNutrition(nutrition({ per100: { fiber: 7 } })).verdict).toBe('ok');
  });
});
