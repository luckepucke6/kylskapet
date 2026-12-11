import { beforeEach, describe, expect, it, vi } from 'vitest';

const { maybeSingle, abortSignal, eq, select, upsert, from, byBarcode } = vi.hoisted(() => {
  const maybeSingle = vi.fn();
  const abortSignal = vi.fn(() => ({ maybeSingle }));
  const byBarcode = vi.fn(() => ({ maybeSingle, abortSignal }));
  const eq = vi.fn(() => ({ eq: byBarcode }));
  const select = vi.fn(() => ({ eq }));
  const upsert = vi.fn();
  const from = vi.fn(() => ({ select, upsert }));
  return { maybeSingle, abortSignal, eq, select, upsert, from, byBarcode };
});

vi.mock('../../lib/supabase', () => ({
  supabase: { from },
}));

import { fetchProduct, fromRow, saveOffProduct, saveProduct, toRow } from './api';
import type { Product } from './types';

const product: Product = {
  householdId: 'hh-1',
  barcode: '7312345678901',
  name: 'Knäckebröd',
  brand: 'Testbageriet',
  searchTerms: ['knäckebröd'],
  baseNutrition: { kcal: 350, protein: 10, carbs: 70, fat: 3, sugar: 2, salt: 1, fiber: 5 },
  nutriscore: 'b',
  nova: 2,
  packageWeightG: 500,
  defaultLocation: 'pantry',
  category: 'bread',
  imageUrl: 'https://example.com/bread.jpg',
  allergens: ['gluten'],
  traces: ['sesame'],
  ingredientsText: 'Rågmjöl, salt',
  ingredientsKnown: true,
  source: 'off',
  nutritionStatus: 'ok',
};

describe('toRow och fromRow', () => {
  it('mappar databaskolumner och återskapar produkten', () => {
    const row = toRow(product);
    expect(row).toEqual({
      household_id: 'hh-1',
      barcode: '7312345678901',
      name: 'Knäckebröd',
      brand: 'Testbageriet',
      search_terms: ['knäckebröd'],
      base_nutrition: product.baseNutrition,
      nutriscore: 'b',
      nova: 2,
      package_weight_g: 500,
      default_location: 'pantry',
      category: 'bread',
      image_url: 'https://example.com/bread.jpg',
      allergens: ['gluten'],
      traces: ['sesame'],
      ingredients_text: 'Rågmjöl, salt',
      ingredients_known: true,
      source: 'off',
      nutrition_status: 'ok',
    });
    expect(fromRow(row)).toEqual(product);
  });

  it('hanterar felaktiga typer i en databasrad', () => {
    expect(fromRow({
      household_id: 1,
      barcode: 123,
      name: false,
      brand: [],
      base_nutrition: { kcal: '350', protein: NaN, carbs: Infinity, fat: 3, sugar: false },
      nutriscore: 'z',
      nova: '2',
      package_weight_g: '500',
      default_location: 'garage',
      category: 42,
      image_url: {},
      allergens: ['gluten', 42, null],
      traces: 'sesame',
      ingredients_text: 7,
      ingredients_known: 'true',
      source: 'off',
    })).toEqual({
      householdId: '',
      barcode: '',
      name: '',
      brand: null,
      baseNutrition: { kcal: null, protein: null, carbs: null, fat: 3, sugar: null, salt: null, fiber: null },
      nutriscore: null,
      nova: null,
      packageWeightG: null,
      defaultLocation: null,
      category: null,
      imageUrl: null,
      allergens: ['gluten'],
      searchTerms: [],
      traces: [],
      ingredientsText: null,
      ingredientsKnown: false,
      source: 'off',
      nutritionStatus: 'incomplete',
    });
  });

  it('hanterar en rad som inte är ett objekt', () => {
    expect(fromRow(null)).toEqual(fromRow({}));
  });

  it.each(['ai', 'manual'] as const)('tvingar ingredientsKnown till false för %s', (source) => {
    expect(toRow({ ...product, source }).ingredients_known).toBe(false);
    // Pröva även äldre rader där flaggan kan vara satt.
    expect(fromRow({ ...toRow(product), source }).ingredientsKnown).toBe(false);
  });

  it.each([0, 5, 2.5])('ger null för ogiltig NOVA-grupp %s', (nova) => {
    expect(fromRow({ ...toRow(product), nova }).nova).toBeNull();
  });

  it.each([1, 4])('godtar NOVA-grupp %s vid intervallets gräns', (nova) => {
    expect(fromRow({ ...toRow(product), nova }).nova).toBe(nova);
  });

  it('använder standardvärden för okänd källa och status', () => {
    expect(fromRow({ source: 'annan', nutrition_status: 'okänd' })).toMatchObject({
      source: 'manual',
      nutritionStatus: 'incomplete',
    });
  });

  it('ger aldrig kända ingredienser för okänd källa', () => {
    expect(fromRow({ source: 'annan', ingredients_known: true }).ingredientsKnown).toBe(false);
  });
});

describe('produktfrågor mot Supabase', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    maybeSingle.mockReset();
    upsert.mockReset();
  });

  it('hämtar en produkt för hushållet och streckkoden med given signal', async () => {
    const signal = new AbortController().signal;
    maybeSingle.mockResolvedValue({ data: toRow(product), error: null });

    await expect(fetchProduct(product.householdId, product.barcode, signal)).resolves.toEqual(product);
    expect(from).toHaveBeenCalledWith('products');
    expect(select).toHaveBeenCalledOnce();
    expect(eq).toHaveBeenCalledWith('household_id', product.householdId);
    expect(byBarcode).toHaveBeenCalledWith('barcode', product.barcode);
    expect(abortSignal).toHaveBeenCalledWith(signal);
  });

  it('ger null när ingen rad finns', async () => {
    maybeSingle.mockResolvedValue({ data: null, error: null });

    await expect(fetchProduct(product.householdId, product.barcode)).resolves.toBeNull();
    expect(abortSignal).not.toHaveBeenCalled();
  });

  it('kastar Error när hämtningen misslyckas', async () => {
    maybeSingle.mockResolvedValue({ data: null, error: { message: 'Hämtningen misslyckades' } });

    await expect(fetchProduct(product.householdId, product.barcode)).rejects.toThrow(
      new Error('Hämtningen misslyckades'),
    );
  });

  it('sparar OFF-produkten utan att skriva över en befintlig rad', async () => {
    upsert.mockResolvedValue({ error: null });

    await saveOffProduct(product);
    expect(from).toHaveBeenCalledWith('products');
    expect(upsert).toHaveBeenCalledWith(toRow(product), {
      onConflict: 'household_id,barcode',
      ignoreDuplicates: true,
    });
  });

  it('sparar produktändringar med vanlig upsert', async () => {
    upsert.mockResolvedValue({ error: null });

    await saveProduct(product);
    expect(from).toHaveBeenCalledWith('products');
    expect(upsert).toHaveBeenCalledWith(toRow(product), { onConflict: 'household_id,barcode' });
  });

  it.each([
    { name: 'saveOffProduct', save: saveOffProduct },
    { name: 'saveProduct', save: saveProduct },
  ])('kastar Error från $name när sparningen misslyckas', async ({ save }) => {
    upsert.mockResolvedValue({ error: { message: 'Sparningen misslyckades' } });

    await expect(save(product)).rejects.toThrow(new Error('Sparningen misslyckades'));
  });
});
