import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { categoryFromTags, lookupBarcode, normalizeBarcode, parseNutrition } from './openfoodfacts';

// Minimal fetch Response mock matching the fields read by lookupBarcode.
const jsonResponse = (body: unknown, status = 200) => ({
  ok: status >= 200 && status < 300,
  status,
  json: async () => body,
});

describe('normalizeBarcode', () => {
  it('trims whitespace around a valid barcode', () => {
    expect(normalizeBarcode(' 3017620422003 ')).toBe('3017620422003');
  });

  it('accepts an 8-digit barcode', () => {
    expect(normalizeBarcode('12345678')).toBe('12345678');
  });

  it('returns null for too short, too long, or non-numeric barcodes', () => {
    expect(normalizeBarcode('123')).toBeNull();
    expect(normalizeBarcode('abc12345678')).toBeNull();
    expect(normalizeBarcode('123456789012345')).toBeNull();
  });
});

describe('categoryFromTags', () => {
  it('prioritizes frozen over other matching categories', () => {
    expect(categoryFromTags(['en:vegetables', 'en:frozen-foods'])).toBe('frozen');
  });

  it('maps dairy tags and falls back to other for unmapped tags', () => {
    expect(categoryFromTags(['en:milks'])).toBe('dairy');
    expect(categoryFromTags(['en:sweet-spreads'])).toBe('other');
  });

  it('returns other when tags are undefined or empty', () => {
    expect(categoryFromTags(undefined)).toBe('other');
    expect(categoryFromTags([])).toBe('other');
  });
});

describe('lookupBarcode', () => {
  let fetchMock: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('returns mapped product details and passes barcode in request URL', async () => {
    fetchMock.mockResolvedValueOnce(
      jsonResponse({
        status: 1,
        product: {
          product_name: 'Nutella',
          product_name_sv: '',
          categories_tags: ['en:spreads'],
          image_front_small_url: 'https://x.test/a.jpg',
          quantity: '400 g',
        },
      }),
    );

    const result = await lookupBarcode(' 3017620422003 ');

    expect(result).toEqual({
      barcode: '3017620422003',
      name: 'Nutella',
      category: 'other',
      imageUrl: 'https://x.test/a.jpg',
      quantity: '400 g',
      nutrition: null,
      searchTerms: ['spreads'],
      allergens: [],
      traces: [],
      ingredientsText: null,
      ingredientsKnown: false,
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [calledUrl] = fetchMock.mock.calls[0];
    expect(String(calledUrl)).toContain('3017620422003');
  });

  it('ingredientsKnown is false when only allergen/trace tags exist without ingredient text', async () => {
    fetchMock.mockResolvedValueOnce(
      jsonResponse({
        status: 1,
        product: { product_name: 'X', allergens_tags: [], traces_tags: ['en:milk'] },
      }),
    );
    const result = await lookupBarcode('3017620422003');
    expect(result?.ingredientsKnown).toBe(false);
  });

  it('ingredientsKnown is false for meaningless or generic-language ingredient text', async () => {
    for (const product of [
      { product_name: 'X', ingredients_text_sv: '-' },
      { product_name: 'X', ingredients_text: 'Zutaten: Weizenmehl, Milch' },
    ]) {
      fetchMock.mockResolvedValueOnce(jsonResponse({ status: 1, product }));
      const result = await lookupBarcode('3017620422003');
      expect(result?.ingredientsKnown).toBe(false);
    }
  });

  it('ingredientsKnown is true for Swedish text and falls back to English', async () => {
    fetchMock.mockResolvedValueOnce(
      jsonResponse({ status: 1, product: { product_name: 'X', ingredients_text_en: 'Water, salt' } }),
    );
    const result = await lookupBarcode('3017620422003');
    expect(result?.ingredientsKnown).toBe(true);
    expect(result?.ingredientsText).toBe('Water, salt');
  });

  it('does not throw on wrongly typed OFF fields', async () => {
    fetchMock.mockResolvedValueOnce(
      jsonResponse({
        status: 1,
        product: {
          product_name: 'X',
          categories_tags: 'en:milks',
          allergens_tags: 'en:milk',
          traces_tags: { a: 1 },
          ingredients_text_sv: ['a'],
          image_front_small_url: 5,
          quantity: 7,
        },
      }),
    );
    const result = await lookupBarcode('3017620422003');
    expect(result).toMatchObject({ allergens: [], traces: [], ingredientsKnown: false, quantity: null, imageUrl: null });
  });

  it('prefers product_name_sv over product_name', async () => {
    fetchMock.mockResolvedValueOnce(
      jsonResponse({
        status: 1,
        product: {
          product_name: 'Oat Drink',
          product_name_sv: 'Havredryck',
          categories_tags: ['en:beverages'],
        },
      }),
    );

    const result = await lookupBarcode('7394376616228');

    expect(result?.name).toBe('Havredryck');
    expect(result?.category).toBe('drink');
  });

  it('ignores non-https image URLs and caps names at 100 characters', async () => {
    const longName = 'A'.repeat(120);
    fetchMock.mockResolvedValueOnce(
      jsonResponse({
        status: 1,
        product: {
          product_name: longName,
          image_front_small_url: 'http://x.test/insecure.jpg',
        },
      }),
    );

    const result = await lookupBarcode('12345678');

    expect(result?.imageUrl).toBeNull();
    expect(result?.name).toHaveLength(100);
    expect(result?.name).toBe('A'.repeat(100));
  });

  it('returns null when status is 0, product has no name, or HTTP is 404', async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse({ status: 0 }));
    await expect(lookupBarcode('12345678')).resolves.toBeNull();

    fetchMock.mockResolvedValueOnce(jsonResponse({ status: 1, product: { product_name: '   ' } }));
    await expect(lookupBarcode('12345678')).resolves.toBeNull();

    fetchMock.mockResolvedValueOnce(jsonResponse({}, 404));
    await expect(lookupBarcode('12345678')).resolves.toBeNull();
  });

  it('returns null without calling fetch when barcode is invalid', async () => {
    await expect(lookupBarcode('abc')).resolves.toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('throws database error on HTTP 500 or rejected fetch', async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse({}, 500));
    await expect(lookupBarcode('12345678')).rejects.toThrow('Kunde inte nå produktdatabasen.');

    fetchMock.mockRejectedValueOnce(new Error('Network error'));
    await expect(lookupBarcode('12345678')).rejects.toThrow('Kunde inte nå produktdatabasen.');
  });

  it('derives searchTerms from categories_tags by stripping language prefixes, hyphens, and generic tags', async () => {
    fetchMock.mockResolvedValueOnce(
      jsonResponse({
        status: 1,
        product: {
          product_name: 'Kabanos',
          categories_tags: [
            'en:foods',
            'en:food',
            'en:plant-based-foods',
            'en:beverages',
            'en:Smoked-Sausages',
            'sv:Kabanos',
            'fr:charcuteries',
          ],
        },
      }),
    );

    const result = await lookupBarcode('12345678');

    // Generic root tags are skipped, prefixes removed, hyphens become spaces, and terms are lowercased.
    expect(result?.searchTerms).toEqual(['smoked sausages', 'kabanos', 'charcuteries']);
  });

  it('keeps at most the 8 most specific tags and removes duplicate searchTerms', async () => {
    const tenTags = [
      'en:tag-one',
      'en:tag-two',
      'en:tag-three',
      'en:tag-four',
      'en:tag-five',
      'en:tag-six',
      'en:tag-seven',
      'en:tag-eight',
      'en:tag-nine',
      'en:tag-ten',
    ];
    fetchMock.mockResolvedValueOnce(
      jsonResponse({
        status: 1,
        product: {
          product_name: 'Produkt med många taggar',
          categories_tags: tenTags,
        },
      }),
    );

    const capped = await lookupBarcode('12345678');
    // Open Food Facts orders tags from general to specific, so the last 8 are retained.
    expect(capped?.searchTerms).toHaveLength(8);
    expect(capped?.searchTerms).toEqual([
      'tag three',
      'tag four',
      'tag five',
      'tag six',
      'tag seven',
      'tag eight',
      'tag nine',
      'tag ten',
    ]);

    fetchMock.mockResolvedValueOnce(
      jsonResponse({
        status: 1,
        product: {
          product_name: 'Dubbla taggar',
          categories_tags: ['en:sausages', 'sv:sausages', 'en:Sausages', 'en:hot-dogs'],
        },
      }),
    );

    const deduped = await lookupBarcode('12345678');
    expect(deduped?.searchTerms).toEqual(['sausages', 'hot dogs']);
  });

  it('returns an empty searchTerms array when categories_tags is empty or missing', async () => {
    fetchMock.mockResolvedValueOnce(
      jsonResponse({
        status: 1,
        product: {
          product_name: 'Tom lista',
          categories_tags: [],
        },
      }),
    );
    await expect(lookupBarcode('12345678')).resolves.toMatchObject({ searchTerms: [] });

    fetchMock.mockResolvedValueOnce(
      jsonResponse({
        status: 1,
        product: {
          product_name: 'Saknad lista',
        },
      }),
    );
    await expect(lookupBarcode('12345678')).resolves.toMatchObject({ searchTerms: [] });
  });
});

describe('parseNutrition', () => {
  it('maps a complete product with nutriments, nutriscore_grade, and nova_group', () => {
    const product = {
      nutriscore_grade: 'e',
      nova_group: 4,
      nutriments: {
        'energy-kcal_100g': 539,
        fat_100g: 30.9,
        'saturated-fat_100g': 10.6,
        carbohydrates_100g: 57.5,
        sugars_100g: 56.3,
        fiber_100g: 0,
        proteins_100g: 6.3,
        salt_100g: 0.107,
      },
    };

    expect(parseNutrition(product)).toEqual({
      nutriscore: 'e',
      nova: 4,
      per100: {
        energyKcal: 539,
        fat: 30.9,
        saturatedFat: 10.6,
        carbs: 57.5,
        sugars: 56.3,
        fiber: 0,
        protein: 6.3,
        salt: 0.107,
      },
    });
  });

  it('converts invalid nutriscore, nova, string, and non-finite numbers to null', () => {
    // Keep one valid field so the parser returns an object with nullified invalid fields.
    expect(
      parseNutrition({
        nutriscore_grade: 'z',
        nova_group: 7,
        nutriments: {
          'energy-kcal_100g': '539',
          fat_100g: Number.NaN,
          'saturated-fat_100g': Number.POSITIVE_INFINITY,
          carbohydrates_100g: Number.NEGATIVE_INFINITY,
          sugars_100g: '10',
          fiber_100g: 3,
        },
      }),
    ).toEqual({
      nutriscore: null,
      nova: null,
      per100: {
        energyKcal: null,
        fat: null,
        saturatedFat: null,
        carbs: null,
        sugars: null,
        fiber: 3,
        protein: null,
        salt: null,
      },
    });

    // When every field is invalid, no valid nutrition data remains.
    expect(
      parseNutrition({
        nutriscore_grade: 'z',
        nova_group: 7,
        nutriments: {
          'energy-kcal_100g': '539',
          fat_100g: Number.NaN,
          salt_100g: Number.POSITIVE_INFINITY,
        },
      }),
    ).toBeNull();
  });

  it('returns null when no nutrition data is present', () => {
    expect(parseNutrition({})).toBeNull();
    expect(parseNutrition({ nutriments: {} })).toBeNull();
  });

  it('returns null for non-object inputs', () => {
    expect(parseNutrition(null)).toBeNull();
    expect(parseNutrition('x')).toBeNull();
    expect(parseNutrition([])).toBeNull();
  });

  it('returns null per100 values when nutriments is missing but nutriscore is valid', () => {
    expect(parseNutrition({ nutriscore_grade: 'b' })).toEqual({
      nutriscore: 'b',
      nova: null,
      per100: {
        energyKcal: null,
        fat: null,
        saturatedFat: null,
        carbs: null,
        sugars: null,
        fiber: null,
        protein: null,
        salt: null,
      },
    });
  });
});
