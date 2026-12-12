import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const { maybeSingle, abortSignal, eq, select, upsert, from, byBarcode, update, placementHousehold, placementBarcode, upsertSelect, upsertMaybeSingle } = vi.hoisted(() => {
  const upsertMaybeSingle = vi.fn();
  const upsertSelect = vi.fn(() => ({ maybeSingle: upsertMaybeSingle }));
  const maybeSingle = vi.fn();
  const abortSignal = vi.fn(() => ({ maybeSingle }));
  const byBarcode = vi.fn(() => ({ maybeSingle, abortSignal }));
  const eq = vi.fn(() => ({ eq: byBarcode }));
  const select = vi.fn(() => ({ eq }));
  const upsert = vi.fn(() => ({ select: upsertSelect }));
  const placementBarcode = vi.fn();
  const placementHousehold = vi.fn(() => ({ eq: placementBarcode }));
  const update = vi.fn(() => ({ eq: placementHousehold }));
  const from = vi.fn(() => ({ select, upsert, update }));
  return { maybeSingle, abortSignal, eq, select, upsert, from, byBarcode, update, placementHousehold, placementBarcode, upsertSelect, upsertMaybeSingle };
});

vi.mock('../../lib/supabase', () => ({
  supabase: { from },
}));

import { fetchProduct, fromRow, rememberPlacement, saveOffProduct, saveProduct, toRow } from './api';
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
  defaultPlaceId: null,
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

// Byggbar update-kedja där varje .eq/.is returnerar kedjan och .select().maybeSingle() ger resultatet.
function updateChain(result: ReturnType<typeof vi.fn>) {
  const calls: [string, string, unknown][] = [];
  const chain: Record<string, unknown> = {
    eq: (column: string, value: unknown) => { calls.push(['eq', column, value]); return chain; },
    is: (column: string, value: unknown) => { calls.push(['is', column, value]); return chain; },
    select: () => ({ maybeSingle: result }),
  };
  return { chain, calls };
}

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
      defaultPlaceId: null,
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
    upsert.mockReset().mockReturnValue({ select: upsertSelect });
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
    upsertMaybeSingle.mockResolvedValue({ data: { barcode: product.barcode }, error: null });

    await expect(saveOffProduct(product)).resolves.toBeUndefined();
    expect(from).toHaveBeenCalledWith('products');
    expect(upsert).toHaveBeenCalledWith(toRow(product), {
      onConflict: 'household_id,barcode',
      ignoreDuplicates: true,
    });
  });

  it('returnerar conflict från saveOffProduct när ingen rad skrevs', async () => {
    upsertMaybeSingle.mockResolvedValue({ data: null, error: null });

    await expect(saveOffProduct(product)).resolves.toBe('conflict');
  });

  it('sparar en ny produkt med upsert som inte skriver över en befintlig rad', async () => {
    upsertMaybeSingle.mockResolvedValue({ data: toRow(product), error: null });

    await expect(saveProduct(product)).resolves.toEqual(product);
    expect(from).toHaveBeenCalledWith('products');
    expect(upsert).toHaveBeenCalledWith(toRow(product), {
      onConflict: 'household_id,barcode',
      ignoreDuplicates: true,
    });
  });

  it('kastar Error från saveOffProduct när sparningen misslyckas', async () => {
    upsertMaybeSingle.mockResolvedValue({ data: null, error: { message: 'Sparningen misslyckades' } });

    await expect(saveOffProduct(product)).rejects.toThrow(new Error('Sparningen misslyckades'));
  });

  it('kastar Error från saveProduct när sparningen misslyckas', async () => {
    upsertMaybeSingle.mockResolvedValue({ data: null, error: { message: 'Sparningen misslyckades' } });

    await expect(saveProduct(product)).rejects.toThrow(new Error('Sparningen misslyckades'));
  });

  describe('märke', () => {
    const updateMaybeSingle = vi.fn();
    const existing = { ...product, brand: 'Arla', searchTerms: ['Knäckebröd', 'Arla', 'extra'] };
    let calls: [string, string, unknown][];

    beforeEach(() => {
      upsertMaybeSingle.mockResolvedValue({ data: null, error: null });
      maybeSingle.mockResolvedValue({ data: toRow(existing), error: null });
      const built = updateChain(updateMaybeSingle);
      calls = built.calls;
      update.mockReturnValueOnce(built.chain as never);
      updateMaybeSingle.mockResolvedValue({ data: toRow({ ...existing, brand: 'Valio' }), error: null });
    });

    afterEach(() => {
      update.mockReset().mockImplementation(() => ({ eq: placementHousehold }));
    });

    it('behåller det manuella märket när användaren inte redigerat märkesfältet', async () => {
      const saved = await saveProduct({ ...product, brand: 'Från OFF' }, { nameEdited: false });

      expect(saved.brand).toBe('Arla');
      expect(update).not.toHaveBeenCalled();
    });

    it('skriver märket bara när användaren redigerat det och ersätter gammal märkessökterm', async () => {
      const saved = await saveProduct({ ...product, brand: '  Valio ' }, { brandEdited: true });

      expect(update).toHaveBeenCalledExactlyOnceWith({ brand: 'Valio', search_terms: ['Knäckebröd', 'Valio', 'extra'] });
      expect(calls).toContainEqual(['eq', 'brand', 'Arla']);
      expect(calls).toContainEqual(['eq', 'name', existing.name]);
      expect(saved.brand).toBe('Valio');
    });

    it('normaliserar märket till NFC så att A + kombinerande ring matchar Å', async () => {
      maybeSingle.mockResolvedValue({ data: toRow({ ...existing, brand: 'Åland', searchTerms: ['Knäckebröd', 'Åland'] }), error: null });
      await saveProduct({ ...product, brand: 'A\u030Aland X' }, { brandEdited: true });

      expect(update).toHaveBeenCalledExactlyOnceWith({ brand: '\u00C5land X', search_terms: ['Knäckebröd', '\u00C5land X'] });
    });

    it('sparar inte om märket redan är samma efter NFC-normalisering', async () => {
      maybeSingle.mockResolvedValue({ data: toRow({ ...existing, brand: '\u00C5land' }), error: null });
      await saveProduct({ ...product, brand: 'A\u030Aland' }, { brandEdited: true });

      expect(update).not.toHaveBeenCalled();
    });

    it('begränsar märket till 80 kodpunkter, inte UTF-16-enheter', async () => {
      await saveProduct({ ...product, brand: '😀'.repeat(85) }, { brandEdited: true });

      const written = (update.mock.calls[0] as unknown as [{ brand: string }])[0].brand;
      expect(Array.from(written)).toHaveLength(80);
      expect(written).toBe('😀'.repeat(80));
    });

    it('skriver inte över ett samtidigt ändrat namn vid bara märkesändring', async () => {
      // Formuläret byggde på namnet Knäckebröd, men raden heter nu Samtidigt namn.
      const concurrent = { ...existing, name: 'Samtidigt namn' };
      maybeSingle.mockResolvedValue({ data: toRow(concurrent), error: null });
      await saveProduct({ ...product, brand: 'Valio' }, { brandEdited: true, nameEdited: false });

      const written = (update.mock.calls[0] as unknown as [Record<string, unknown>])[0];
      expect(written).not.toHaveProperty('name');
      expect(written.brand).toBe('Valio');
      expect(calls).toContainEqual(['eq', 'name', 'Samtidigt namn']);
    });
  });

  describe('namnändring av befintlig produkt', () => {
    const existing = { ...product, name: 'Gammalt namn', searchTerms: ['gammalt namn', 'extra'] };
    const updateMaybeSingle = vi.fn();
    let calls: [string, string, unknown][];

    afterEach(() => {
      // Återställ standardmocken så att andra tester inte ärver den här.
      update.mockReset().mockImplementation(() => ({ eq: placementHousehold }));
    });

    beforeEach(() => {
      upsertMaybeSingle.mockResolvedValue({ data: null, error: null });
      // fetchProduct läser den befintliga raden.
      maybeSingle.mockResolvedValue({ data: toRow(existing), error: null });
      const built = updateChain(updateMaybeSingle);
      calls = built.calls;
      update.mockReturnValueOnce(built.chain as never);
      updateMaybeSingle.mockResolvedValue({ data: toRow({ ...existing, name: 'Nytt namn' }), error: null });
    });

    it('uppdaterar bara namn och sökord och bevarar närings- och allergidata', async () => {
      const saved = await saveProduct({ ...product, name: '  Nytt namn  ', allergens: [], baseNutrition: { ...product.baseNutrition, kcal: null } });

      expect(update).toHaveBeenCalledExactlyOnceWith({ name: 'Nytt namn', search_terms: ['Nytt namn', 'extra'] });
      expect(calls).toContainEqual(['eq', 'household_id', product.householdId]);
      expect(calls).toContainEqual(['eq', 'barcode', product.barcode]);
      expect(calls).toContainEqual(['eq', 'name', 'Gammalt namn']);
      expect(calls).toContainEqual(['eq', 'search_terms', '{"gammalt namn","extra"}']);
      expect(saved.baseNutrition).toEqual(product.baseNutrition);
      expect(saved.allergens).toEqual(['gluten']);
    });

    it('avvisar tomt namn utan att röra databasen', async () => {
      await expect(saveProduct({ ...product, name: '  ' })).rejects.toThrow('Fyll i produktens namn.');
      expect(upsert).not.toHaveBeenCalled();
      expect(update).not.toHaveBeenCalled();
    });

    it('hoppar över uppdateringen när namnet redan stämmer', async () => {
      const saved = await saveProduct({ ...product, name: 'Gammalt namn' });

      expect(saved.name).toBe('Gammalt namn');
      expect(update).not.toHaveBeenCalled();
    });
  });
});

describe('produktens standardplats', () => {
  it('läser plats-id från databasen men utelämnar kolumnen vid vanlig produktsparning', () => {
    const restored = fromRow({ ...toRow(product), default_place_id: 'fridge-2' });

    expect(restored.defaultPlaceId).toBe('fridge-2');
    expect(toRow({ ...product, defaultPlaceId: 'fridge-2' })).not.toHaveProperty('default_place_id');
  });
});

describe('rememberPlacement', () => {
  const place = { id: 'fridge-2', kind: 'fridge' } as const;

  beforeEach(() => {
    vi.clearAllMocks();
    placementBarcode.mockReset().mockResolvedValue({ error: null });
  });

  it('uppdaterar plats och kategori för rätt hushåll och streckkod', async () => {
    await rememberPlacement(product.householdId, product.barcode, place, 'dairy');

    expect(from).toHaveBeenCalledExactlyOnceWith('products');
    expect(update).toHaveBeenCalledExactlyOnceWith({
      default_place_id: 'fridge-2', default_location: 'fridge', category: 'dairy',
    });
    expect(placementHousehold).toHaveBeenCalledExactlyOnceWith('household_id', product.householdId);
    expect(placementBarcode).toHaveBeenCalledExactlyOnceWith('barcode', product.barcode);
    expect(upsert).not.toHaveBeenCalled();
  });

  it('utelämnar default_location för en egen plats', async () => {
    await rememberPlacement(product.householdId, product.barcode, { id: 'custom-1', kind: 'custom' }, 'bread');

    expect(update).toHaveBeenCalledExactlyOnceWith({ default_place_id: 'custom-1', category: 'bread' });
  });

  it.each(['42703', 'PGRST204'])('ignorerar felkod %s för en saknad kolumn', async (code) => {
    placementBarcode.mockResolvedValueOnce({ error: { code, message: 'Kolumn saknas' } });

    await expect(rememberPlacement(product.householdId, product.barcode, place, 'dairy')).resolves.toBeUndefined();
  });

  it('kastar andra databasfel', async () => {
    placementBarcode.mockResolvedValueOnce({ error: { code: '42501', message: 'Åtkomst nekad' } });

    await expect(rememberPlacement(product.householdId, product.barcode, place, 'dairy')).rejects.toThrow('Åtkomst nekad');
  });
});
