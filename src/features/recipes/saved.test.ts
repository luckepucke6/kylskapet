import { beforeEach, describe, expect, it, vi } from 'vitest';

const {
  from,
  select,
  eq,
  firstOrder,
  secondOrder,
  insert,
  update,
  single,
  invoke,
} = vi.hoisted(() => ({
  from: vi.fn(),
  select: vi.fn(),
  eq: vi.fn(),
  firstOrder: vi.fn(),
  secondOrder: vi.fn(),
  insert: vi.fn(),
  update: vi.fn(),
  single: vi.fn(),
  invoke: vi.fn(),
}));

// Mocka supabase-klienten så att modulen kan testas utan nätverk eller miljövariabler.
vi.mock('../../lib/supabase', () => ({
  supabase: {
    from,
    functions: { invoke },
  },
}));

import {
  addSavedRecipe,
  fetchSavedRecipes,
  importRecipe,
  recipeToSaved,
  updateSavedRecipe,
  type ParsedIngredient,
} from './saved';
import type { Recipe } from './usage';

const baseRecipe: Recipe = {
  title: 'Pannkakor',
  minutes: 25,
  category: 'dinner',
  portions: 4,
  uses: [
    { item_id: 'item-1', name: 'Mjölk', amount_note: '6 dl' },
    { item_id: 'item-2', name: 'Vetemjöl', amount_note: '3 dl' },
  ],
  missing: ['Smör', 'Sylt'],
  steps: ['Vispa ihop smeten.', 'Stek tunna pannkakor i smör.'],
};

describe('recipeToSaved', () => {
  it('bygger ingredienser från uses som "namn – mängd" följt av missing', () => {
    const saved = recipeToSaved(baseRecipe, 'household-1');

    expect(saved.ingredients).toEqual([
      'Mjölk – 6 dl',
      'Vetemjöl – 3 dl',
      'Smör',
      'Sylt',
    ]);
  });

  it('inkluderar tolkade ingredienser med motsvarande textrader i AI-receptets payload', () => {
    const saved = recipeToSaved({
      ...baseRecipe,
      missing: ['1 msk Smör', 'Sylt'],
    }, 'household-1');

    expect(saved.ingredients_parsed).toEqual([
      { name: 'Mjölk', amount: null, unit: null, raw: 'Mjölk – 6 dl' },
      { name: 'Vetemjöl', amount: null, unit: null, raw: 'Vetemjöl – 3 dl' },
      { name: 'Smör', amount: null, unit: null, raw: '1 msk Smör' },
      { name: 'Sylt', amount: null, unit: null, raw: 'Sylt' },
    ]);
    expect(saved.ingredients_parsed?.map(({ raw }) => raw)).toEqual(saved.ingredients);
  });

  it('sätter household_id, source till ai, source_url till null och favorite till true', () => {
    const saved = recipeToSaved(baseRecipe, 'household-42');

    expect(saved.household_id).toBe('household-42');
    expect(saved.source).toBe('ai');
    expect(saved.source_url).toBeNull();
    expect(saved.favorite).toBe(true);
  });

  it('för över title, category, portions, minutes och steps', () => {
    const breakfastRecipe: Recipe = {
      ...baseRecipe,
      title: 'Havregrynsgröt',
      category: 'breakfast',
      portions: 1,
      minutes: 10,
      steps: ['Koka upp vatten och gryn.'],
    };

    const saved = recipeToSaved(breakfastRecipe, 'household-1');

    expect(saved.title).toBe('Havregrynsgröt');
    expect(saved.category).toBe('breakfast');
    expect(saved.portions).toBe(1);
    expect(saved.minutes).toBe(10);
    expect(saved.steps).toEqual(['Koka upp vatten och gryn.']);
  });

  it('ger bara namnet när amount_note är tom', () => {
    // Tom mängdnotering ska inte lämna ett avslutande tankestreck efter namnet.
    const recipeWithEmptyNote: Recipe = {
      ...baseRecipe,
      uses: [
        { item_id: 'item-1', name: 'Ägg', amount_note: '' },
        { item_id: 'item-2', name: 'Mjölk', amount_note: '2 dl' },
      ],
      missing: ['Salt'],
    };

    const saved = recipeToSaved(recipeWithEmptyNote, 'household-1');

    expect(saved.ingredients).toEqual(['Ägg', 'Mjölk – 2 dl', 'Salt']);
  });
});

// Skapar ett komplett SavedRecipe-svar från databasen med valfritt värde för ingredients_parsed.
function makeSavedRow(ingredientsParsed: unknown) {
  return {
    id: 'recipe-1',
    household_id: 'household-1',
    title: 'Pannkakor',
    category: 'dinner' as const,
    portions: 4,
    minutes: 25,
    ingredients: ['2 dl mjölk', 'Salt'],
    ingredients_parsed: ingredientsParsed,
    steps: ['Vispa och stek.'],
    source: 'manual' as const,
    source_url: null,
    favorite: false,
    created_at: '2026-12-01T00:00:00Z',
    updated_at: '2026-12-01T00:00:00Z',
  };
}

function makeValidIngredient(index = 0): ParsedIngredient {
  return {
    name: `Ingrediens ${index}`,
    amount: 2,
    unit: 'dl',
    raw: `2 dl Ingrediens ${index}`,
  };
}

describe('validering av ingredients_parsed', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    // Kedja för fetchSavedRecipes: from().select().eq().order().order()
    from.mockReturnValue({ select, insert, update });
    select.mockReturnValue({ eq, single });
    eq.mockReturnValue({ order: firstOrder, select });
    firstOrder.mockReturnValue({ order: secondOrder });
    insert.mockReturnValue({ select });
    update.mockReturnValue({ eq });
  });

  it('behåller giltiga ParsedIngredient-listor inklusive null för amount och unit', async () => {
    const validParsed: ParsedIngredient[] = [
      { name: 'Mjölk', amount: 2.5, unit: 'dl', raw: '2,5 dl mjölk' },
      { name: 'Salt', amount: null, unit: null, raw: 'Salt efter smak' },
    ];
    secondOrder.mockResolvedValue({ data: [makeSavedRow(validParsed)], error: null });

    const [recipe] = await fetchSavedRecipes('household-1');

    expect(recipe.ingredients_parsed).toEqual(validParsed);
  });

  it('behåller en tom lista och exakt 100 giltiga poster', async () => {
    const hundredItems = Array.from({ length: 100 }, (_, index) => makeValidIngredient(index));
    secondOrder.mockResolvedValue({
      data: [makeSavedRow([]), makeSavedRow(hundredItems)],
      error: null,
    });

    const recipes = await fetchSavedRecipes('household-1');

    expect(recipes[0].ingredients_parsed).toEqual([]);
    expect(recipes[1].ingredients_parsed).toHaveLength(100);
  });

  it('nollställer ingredients_parsed till null när listan har fler än 100 poster', async () => {
    const tooManyItems = Array.from({ length: 101 }, (_, index) => makeValidIngredient(index));
    secondOrder.mockResolvedValue({ data: [makeSavedRow(tooManyItems)], error: null });

    const [recipe] = await fetchSavedRecipes('household-1');

    expect(recipe.ingredients_parsed).toBeNull();
  });

  it('nollställer ogiltig data till null', async () => {
    const invalidInputs: unknown[] = [
      null,
      undefined,
      '2 dl mjölk',
      { name: 'Mjölk', amount: 2, unit: 'dl', raw: '2 dl mjölk' },
      [null],
      [['Mjölk', 2, 'dl', '2 dl mjölk']],
      // Saknar raw-fältet.
      [{ name: 'Mjölk', amount: 2, unit: 'dl' }],
      // Innehåller ett extra oväntat fält.
      [{ name: 'Mjölk', amount: 2, unit: 'dl', raw: '2 dl mjölk', extra: true }],
      // Fel datatyp för name, raw, unit eller amount (inkl. NaN/Infinity).
      [{ name: 123, amount: 2, unit: 'dl', raw: '2 dl mjölk' }],
      [{ name: 'Mjölk', amount: 2, unit: 'dl', raw: 123 }],
      [{ name: 'Mjölk', amount: 2, unit: 5, raw: '2 dl mjölk' }],
      [{ name: 'Mjölk', amount: '2', unit: 'dl', raw: '2 dl mjölk' }],
      [{ name: 'Mjölk', amount: Number.NaN, unit: 'dl', raw: '2 dl mjölk' }],
      [{ name: 'Mjölk', amount: Number.POSITIVE_INFINITY, unit: 'dl', raw: '2 dl mjölk' }],
    ];

    secondOrder.mockResolvedValue({
      data: invalidInputs.map((entry) => makeSavedRow(entry)),
      error: null,
    });

    const recipes = await fetchSavedRecipes('household-1');

    for (const recipe of recipes) {
      expect(recipe.ingredients_parsed).toBeNull();
    }
  });

  it('validerar ingredients_parsed även vid addSavedRecipe, updateSavedRecipe och importRecipe', async () => {
    const validParsed = [makeValidIngredient(1)];
    single
      .mockResolvedValueOnce({ data: makeSavedRow(validParsed), error: null })
      .mockResolvedValueOnce({ data: makeSavedRow([{ name: 'Trasig' }]), error: null });
    invoke.mockResolvedValue({
      data: {
        recipe: {
          title: 'Soppa',
          category: 'dinner',
          portions: 2,
          minutes: 15,
          ingredients: ['1 l buljong'],
          ingredients_parsed: [{ name: 'Buljong', amount: 1, unit: 'l', raw: '1 l buljong', extra: 1 }],
          steps: ['Koka upp.'],
        },
      },
      error: null,
    });

    const added = await addSavedRecipe({
      household_id: 'household-1',
      title: 'Pannkakor',
      category: 'dinner',
      portions: 4,
      minutes: 25,
      ingredients: ['2 dl Ingrediens 1'],
      ingredients_parsed: validParsed,
      steps: ['Vispa och stek.'],
      source: 'manual',
      source_url: null,
      favorite: false,
    });
    const updated = await updateSavedRecipe('recipe-1', { title: 'Uppdaterad' });
    const imported = await importRecipe({ url: 'https://example.com/recept' });

    expect(added.ingredients_parsed).toEqual(validParsed);
    expect(updated.ingredients_parsed).toBeNull();
    expect(imported.ingredients_parsed).toBeNull();
  });

  it('makron läses från kolumnen och ogiltiga blir null', async () => {
    const good = { kcal: 500, protein: 30, carbs: 50, fat: 20, approx: true };
    secondOrder.mockResolvedValue({
      data: [{ ...makeSavedRow(null), macros: good }, { ...makeSavedRow(null), macros: { kcal: -1 } }, makeSavedRow(null)],
      error: null,
    });
    const rows = await fetchSavedRecipes('household-1');
    expect(rows.map((r) => r.macros)).toEqual([good, null, null]);
  });

  it('recipeToSaved tar med receptets makron', () => {
    const m = { kcal: 400, protein: 20, carbs: 40, fat: 10, approx: true };
    expect(recipeToSaved({ ...baseRecipe, macros: m }, 'household-1').macros).toEqual(m);
    expect(recipeToSaved(baseRecipe, 'household-1').macros).toBeNull();
  });

  it('importRecipe skickar bara text när fritext anges', async () => {
    invoke.mockResolvedValue({
      data: {
        recipe: {
          title: 'Soppa', category: 'dinner', portions: 2, minutes: 15,
          ingredients: ['1 l buljong'], steps: ['Koka upp.'],
        },
      },
      error: null,
    });
    const result = await importRecipe({ text: '1 l buljong. Koka upp.' });
    expect(invoke).toHaveBeenLastCalledWith('recipe-import', { body: { text: '1 l buljong. Koka upp.' } });
    expect(result.title).toBe('Soppa');
  });
});
