import { namesMatch } from '../shopping/match';
import type { Item, PlaceKind, Staple } from '../inventory/types';
import { pantryCandidates } from './pantryCandidates';
import type { ParsedIngredient } from './saved';

export function matchIngredients(
  parsed: ParsedIngredient[],
  items: Item[],
  staples: Staple[],
  now: Date = new Date(),
  placeKinds?: ReadonlyMap<string, PlaceKind>,
): { ingredient: ParsedIngredient; status: 'have' | 'missing' }[] {
  return parsed.map((ingredient) => ({
    ingredient,
    status: staples.some(({ name }) => namesMatch(ingredient.name, name))
      || pantryCandidates(ingredient.name, items, staples, now, placeKinds).length > 0
      ? 'have' : 'missing',
  }));
}
