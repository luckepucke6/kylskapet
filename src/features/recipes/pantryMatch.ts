import { matchPantry } from '../shopping/match';
import type { Item, Staple } from '../inventory/types';
import type { ParsedIngredient } from './saved';

export function matchIngredients(
  parsed: ParsedIngredient[],
  items: Item[],
  staples: Staple[],
): { ingredient: ParsedIngredient; status: 'have' | 'missing' }[] {
  return parsed.map((ingredient) => ({
    ingredient,
    status: matchPantry(ingredient.name, items, staples) ? 'have' : 'missing',
  }));
}
