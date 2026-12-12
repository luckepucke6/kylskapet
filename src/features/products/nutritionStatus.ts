import type { Nutrition } from '../inventory/types';
import type { BaseNutrition, NutritionStatus } from './types';

export const NUTRITION_UNCERTAIN_TEXT = 'Näringsvärden osäkra';

export function baseFromNutrition(n: Nutrition): BaseNutrition {
  return {
    kcal: n.per100.energyKcal,
    protein: n.per100.protein,
    carbs: n.per100.carbs,
    fat: n.per100.fat,
    sugar: n.per100.sugars,
    salt: n.per100.salt,
    fiber: n.per100.fiber,
  };
}

export function nutritionStatus(n: BaseNutrition): NutritionStatus {
  if (n.kcal === null || n.protein === null || n.carbs === null || n.fat === null) {
    return 'incomplete';
  }

  const macros = n.protein + n.carbs + n.fat;
  const expectedKcal = 4 * n.protein + 4 * n.carbs + 9 * n.fat;
  const nutrientValues = [n.protein, n.carbs, n.fat, n.sugar, n.salt, n.fiber];
  const hasOversizedNutrient = nutrientValues.some((value) => value !== null && value > 100);

  if (
    Math.abs(n.kcal - expectedKcal) > Math.max(40, n.kcal * 0.25) ||
    (n.kcal === 0 && macros > 0) ||
    (n.sugar !== null && n.sugar > n.carbs) ||
    hasOversizedNutrient ||
    n.kcal > 900 ||
    macros > 105
  ) {
    return 'suspect';
  }

  return 'ok';
}
