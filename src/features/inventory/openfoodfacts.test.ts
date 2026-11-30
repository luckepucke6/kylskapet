import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { categoryFromTags, lookupBarcode, normalizeBarcode } from './openfoodfacts';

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
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [calledUrl] = fetchMock.mock.calls[0];
    expect(String(calledUrl)).toContain('3017620422003');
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
});
