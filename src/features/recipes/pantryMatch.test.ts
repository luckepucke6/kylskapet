import { describe, expect, it } from 'vitest';
import type { Item, Staple } from '../inventory/types';
import { matchIngredients } from './pantryMatch';
import type { ParsedIngredient } from './saved';

// Hjälpare för att bygga testvaror med standardvärden som kan skrivas över vid behov.
const makeItem = (name: string, overrides: Partial<Item> = {}): Item => ({
  id: `item-${name}`,
  household_id: 'household-1',
  place_id: 'fridge',
  name,
  category: 'other',
  qty_type: 'level',
  level: 2,
  count: null,
  amount: null,
  unit: null,
  expires_on: null,
  barcode: null,
  image_url: null,
  nutrition: null,
  created_at: '',
  updated_at: '',
  ...overrides,
});

const makeStaple = (name: string): Staple => ({
  id: `staple-${name}`,
  household_id: 'household-1',
  name,
});

const makeIngredient = (
  name: string,
  overrides: Partial<ParsedIngredient> = {},
): ParsedIngredient => ({
  name,
  amount: 2,
  unit: 'dl',
  raw: `2 dl ${name}`,
  ...overrides,
});

describe('matchIngredients', () => {
  it('markerar ingredienser som hemma eller saknade utifrån lagret', () => {
    const milk = makeIngredient('Mjölk');
    const eggs = makeIngredient('Ägg', { amount: 3, unit: 'st', raw: '3 st ägg' });
    const cream = makeIngredient('Grädde');

    const items = [
      makeItem('Mjölk', { level: 2 }),
      // Slut i lagret ska räknas som saknas.
      makeItem('Ägg', { qty_type: 'count', count: 0, level: null }),
    ];

    expect(matchIngredients([milk, eggs, cream], items, [])).toEqual([
      { ingredient: milk, status: 'have' },
      { ingredient: eggs, status: 'missing' },
      { ingredient: cream, status: 'missing' },
    ]);
  });

  it('ignorerar skiftläge och diakritiska tecken vid matchning men skiljer på å, ä och ö', () => {
    const cremeFraiche = makeIngredient('creme fraiche', { raw: '2 dl creme fraiche' });
    const apple = makeIngredient('äpple', { amount: 1, unit: 'st', raw: '1 st äpple' });
    const appleWithoutDots = makeIngredient('apple', { amount: 1, unit: 'st', raw: '1 st apple' });

    const items = [makeItem('Crème fraîche'), makeItem('Äpple')];

    expect(matchIngredients([cremeFraiche, apple, appleWithoutDots], items, [])).toEqual([
      { ingredient: cremeFraiche, status: 'have' },
      { ingredient: apple, status: 'have' },
      { ingredient: appleWithoutDots, status: 'missing' },
    ]);
  });

  it('räknar grundvaror som hemma även när de inte finns i lagret', () => {
    const oliveOil = makeIngredient('Olivolja', { amount: 1, unit: 'msk', raw: '1 msk olivolja' });
    const salt = makeIngredient('Salt', { amount: null, unit: null, raw: 'Salt' });

    const items = [makeItem('Olivolja', { level: 0 })];
    const staples = [makeStaple('olivolja'), makeStaple('Salt')];

    expect(matchIngredients([oliveOil, salt], items, staples)).toEqual([
      { ingredient: oliveOil, status: 'have' },
      { ingredient: salt, status: 'have' },
    ]);
  });

  it('returnerar en tom lista när ingredienslistan är tom', () => {
    expect(matchIngredients([], [makeItem('Mjölk')], [makeStaple('Salt')])).toEqual([]);
  });

  it('hanterar ingredienser med amount null', () => {
    const pepper = makeIngredient('Svartpeppar', {
      amount: null,
      unit: null,
      raw: 'Svartpeppar efter smak',
    });
    const chili = makeIngredient('Chili', {
      amount: null,
      unit: null,
      raw: 'Lite chili',
    });

    expect(matchIngredients([pepper, chili], [makeItem('Svartpeppar')], [])).toEqual([
      { ingredient: pepper, status: 'have' },
      { ingredient: chili, status: 'missing' },
    ]);
  });
});
