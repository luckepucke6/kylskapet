import { describe, expect, it } from 'vitest';
import type { Item, Staple } from '../inventory/types';
import type { SavedRecipe } from '../recipes/saved';
import { missingIngredientsForEntry } from './missing';

const recipe = (over: Partial<SavedRecipe>): SavedRecipe => ({
  id: 'r1', household_id: 'h', title: 'Pasta', category: 'dinner', portions: 2, minutes: 20,
  ingredients: [], steps: [], source: 'manual', source_url: null, favorite: true,
  created_at: '', updated_at: '', ...over,
});
const item = (name: string) => ({ id: name, name, qty_type: 'count', count: 3 }) as unknown as Item;
const none: Staple[] = [];

describe('missingIngredientsForEntry', () => {
  it('faller tillbaka på ingredienstexten när ingredients_parsed saknas', () => {
    const r = recipe({ ingredients: ['Mjölk', 'Smör'], ingredients_parsed: null });
    expect(missingIngredientsForEntry({ saved_recipe_id: 'r1' }, [r], [item('Mjölk')], none))
      .toEqual({ missing: ['Smör'], undetermined: false });
  });
  it('markerar som oavgjort när receptet eller ingredienserna saknas', () => {
    expect(missingIngredientsForEntry({ saved_recipe_id: 'r1' }, [], [], none).undetermined).toBe(true);
    expect(missingIngredientsForEntry({ saved_recipe_id: 'r1' }, [recipe({ ingredients: [' '] })], [], none).undetermined).toBe(true);
  });
  it('poster utan sparat recept är inte oavgjorda', () => {
    expect(missingIngredientsForEntry({ saved_recipe_id: null }, [], [], none))
      .toEqual({ missing: [], undetermined: false });
  });
  it('använder ingredients_parsed när den stämmer med texten', () => {
    const r = recipe({
      ingredients: ['2 dl mjölk', '1 st ägg'],
      ingredients_parsed: [
        { name: 'mjölk', amount: 2, unit: 'dl', raw: '2 dl mjölk' },
        { name: 'ägg', amount: 1, unit: 'st', raw: '1 st ägg' },
      ],
    });
    expect(missingIngredientsForEntry({ saved_recipe_id: 'r1' }, [r], [item('mjölk')], none).missing).toEqual(['1 st ägg']);
  });
});
