import { beforeEach, describe, expect, it, vi } from 'vitest';
import { lookupBarcode, type ScannedProduct } from '../inventory/openfoodfacts';
import { fetchProduct, saveOffProduct } from './api';
import { lookupProduct, productToScanned, scannedToProduct } from './lookup';

vi.mock('./api', () => ({
  fetchProduct: vi.fn(),
  saveOffProduct: vi.fn(),
}));

vi.mock('../inventory/openfoodfacts', async (importOriginal) => ({
  ...await importOriginal<typeof import('../inventory/openfoodfacts')>(),
  lookupBarcode: vi.fn(),
}));

const fetchProductMock = vi.mocked(fetchProduct);
const lookupBarcodeMock = vi.mocked(lookupBarcode);
const saveOffProductMock = vi.mocked(saveOffProduct);
const options = { householdId: 'hh-1' };
const scanned: ScannedProduct = {
  barcode: '7312345678901',
  name: 'Knäckebröd',
  category: 'bread',
  imageUrl: null,
  quantity: '500 g',
  nutrition: {
    nutriscore: 'b',
    nova: 2,
    per100: {
      energyKcal: 350,
      protein: 10,
      carbs: 70,
      fat: 3,
      sugars: 2,
      salt: 1,
      fiber: 5,
      saturatedFat: null,
    },
  },
  searchTerms: [],
  allergens: ['gluten'],
  traces: ['sesame'],
  ingredientsText: 'Rågmjöl, salt',
  ingredientsKnown: true,
};

describe('lookupProduct', () => {
  beforeEach(() => {
    fetchProductMock.mockReset().mockResolvedValue(null);
    lookupBarcodeMock.mockReset().mockResolvedValue(null);
    saveOffProductMock.mockReset().mockResolvedValue(undefined);
  });

  it('ger unknown när cachen svarar men varken cache eller katalog har koden', async () => {
    await expect(lookupProduct(scanned.barcode, options)).resolves.toEqual({
      status: 'unknown',
      barcode: scanned.barcode,
    });
  });

  it('ger fel och inte unknown när cachen inte kunde läsas och katalogen saknar träff', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    fetchProductMock.mockRejectedValue(new Error('Nätet föll'));

    await expect(lookupProduct(scanned.barcode, options)).resolves.toEqual({
      status: 'error',
      message: 'Hushållets produkter kunde inte hämtas.',
    });
  });

  it('ger unknown för ogiltig kod utan nätverksanrop', async () => {
    await expect(lookupProduct(' 12x ', options)).resolves.toEqual({
      status: 'unknown',
      barcode: ' 12x ',
    });
    expect(fetchProductMock).not.toHaveBeenCalled();
    expect(lookupBarcodeMock).not.toHaveBeenCalled();
    expect(saveOffProductMock).not.toHaveBeenCalled();
  });

  it('ger en cacheträff utan att anropa OFF', async () => {
    const product = scannedToProduct(scanned, options.householdId);
    fetchProductMock.mockResolvedValue(product);

    // Den verkliga normaliseringen tar bort blankstegen före cachefrågan.
    await expect(lookupProduct(` ${scanned.barcode} `, options)).resolves.toEqual({
      status: 'hit',
      product,
      from: 'cache',
    });
    expect(fetchProductMock).toHaveBeenCalledWith(options.householdId, scanned.barcode, undefined);
    expect(lookupBarcodeMock).not.toHaveBeenCalled();
    expect(saveOffProductMock).not.toHaveBeenCalled();
  });

  it('sparar och returnerar en OFF-träff när cache saknas', async () => {
    const signal = new AbortController().signal;
    lookupBarcodeMock.mockResolvedValue(scanned);
    const product = scannedToProduct(scanned, options.householdId);

    await expect(lookupProduct(` ${scanned.barcode} `, { ...options, signal })).resolves.toEqual({
      status: 'hit',
      product,
      from: 'off',
    });
    expect(fetchProductMock).toHaveBeenCalledWith(options.householdId, scanned.barcode, signal);
    expect(lookupBarcodeMock).toHaveBeenCalledWith(scanned.barcode, signal);
    expect(saveOffProductMock).toHaveBeenCalledExactlyOnceWith(product);
  });

  it('sparar OFF-märket på en ny träff', async () => {
    lookupBarcodeMock.mockResolvedValue({ ...scanned, brands: ' Santa Maria ' });

    const result = await lookupProduct(scanned.barcode, options);

    expect(result).toMatchObject({ status: 'hit', from: 'off', product: { brand: 'Santa Maria' } });
    expect(saveOffProductMock).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ brand: 'Santa Maria' }));
  });

  it('sparar inget märke när OFF anger flera olika märken', async () => {
    lookupBarcodeMock.mockResolvedValue({ ...scanned, brands: 'Arla, Valio' });

    await expect(lookupProduct(scanned.barcode, options)).resolves.toMatchObject({ product: { brand: null } });
  });

  it('skriver inte över hushållets befintliga märke vid konflikt', async () => {
    const existing = { ...scannedToProduct(scanned, options.householdId), brand: 'Eget märke' };
    lookupBarcodeMock.mockResolvedValue({ ...scanned, brands: 'OFF-märke' });
    saveOffProductMock.mockResolvedValue('conflict');
    fetchProductMock.mockResolvedValueOnce(null).mockResolvedValueOnce(existing);

    await expect(lookupProduct(scanned.barcode, options)).resolves.toEqual({ status: 'hit', product: existing, from: 'cache' });
  });

  it('använder cachat manuellt märke utan att fråga OFF', async () => {
    const existing = { ...scannedToProduct(scanned, options.householdId), brand: 'Eget märke' };
    fetchProductMock.mockResolvedValue(existing);

    await expect(lookupProduct(scanned.barcode, options)).resolves.toMatchObject({ product: { brand: 'Eget märke' } });
    expect(lookupBarcodeMock).not.toHaveBeenCalled();
    expect(saveOffProductMock).not.toHaveBeenCalled();
  });

  it('läser tillbaka hushållets rad vid konflikt och returnerar den', async () => {
    const existing = { ...scannedToProduct(scanned, options.householdId), name: 'Hushållets namn' };
    lookupBarcodeMock.mockResolvedValue(scanned);
    saveOffProductMock.mockResolvedValue('conflict');
    fetchProductMock.mockResolvedValueOnce(null).mockResolvedValueOnce(existing);

    await expect(lookupProduct(scanned.barcode, options)).resolves.toEqual({ status: 'hit', product: existing, from: 'cache' });
  });

  it('ger fel när konfliktraden inte kan läsas', async () => {
    lookupBarcodeMock.mockResolvedValue(scanned);
    saveOffProductMock.mockResolvedValue('conflict');
    fetchProductMock.mockResolvedValueOnce(null).mockResolvedValueOnce(null);

    await expect(lookupProduct(scanned.barcode, options)).resolves.toEqual({
      status: 'error', message: 'Hushållets produkter kunde inte hämtas.',
    });
    fetchProductMock.mockReset().mockResolvedValueOnce(null).mockRejectedValueOnce(new Error('Nätet föll'));
    await expect(lookupProduct(scanned.barcode, options)).resolves.toEqual({ status: 'error', message: 'Nätet föll' });
  });

  it('ger unknown med normaliserad kod när OFF returnerar null', async () => {
    await expect(lookupProduct(` ${scanned.barcode} `, options)).resolves.toEqual({
      status: 'unknown',
      barcode: scanned.barcode,
    });
    expect(lookupBarcodeMock).toHaveBeenCalledWith(scanned.barcode, undefined);
    expect(saveOffProductMock).not.toHaveBeenCalled();
  });

  it('returnerar OFF-träffen även om sparningen misslyckas', async () => {
    lookupBarcodeMock.mockResolvedValue(scanned);
    saveOffProductMock.mockRejectedValue(new Error('Sparningen misslyckades'));

    await expect(lookupProduct(scanned.barcode, options)).resolves.toEqual({
      status: 'hit',
      product: scannedToProduct(scanned, options.householdId),
      from: 'off',
    });
    expect(saveOffProductMock).toHaveBeenCalledOnce();
  });

  it('faller tillbaka på Open Food Facts om cachefrågan misslyckas', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    fetchProductMock.mockRejectedValue(new Error('Cachefrågan misslyckades'));
    lookupBarcodeMock.mockResolvedValue(scanned);

    await expect(lookupProduct(scanned.barcode, options)).resolves.toMatchObject({
      status: 'hit',
      from: 'off',
    });
    expect(lookupBarcodeMock).toHaveBeenCalled();
    warn.mockRestore();
  });

  it('ger error om både cache och Open Food Facts misslyckas', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    fetchProductMock.mockRejectedValue(new Error('Cachefrågan misslyckades'));
    lookupBarcodeMock.mockRejectedValue(new Error('OFF nere'));

    await expect(lookupProduct(scanned.barcode, options)).resolves.toEqual({
      status: 'error',
      message: 'OFF nere',
    });
    expect(saveOffProductMock).not.toHaveBeenCalled();
    warn.mockRestore();
  });

  it('kastar vidare AbortError från cachefrågan', async () => {
    const abortError = new DOMException('Avbruten', 'AbortError');
    fetchProductMock.mockRejectedValue(abortError);

    await expect(lookupProduct(scanned.barcode, options)).rejects.toBe(abortError);
    expect(lookupBarcodeMock).not.toHaveBeenCalled();
    expect(saveOffProductMock).not.toHaveBeenCalled();
  });

  it('kastar vidare AbortError från OFF', async () => {
    const abortError = new DOMException('Avbruten', 'AbortError');
    lookupBarcodeMock.mockRejectedValue(abortError);

    await expect(lookupProduct(scanned.barcode, options)).rejects.toBe(abortError);
    expect(saveOffProductMock).not.toHaveBeenCalled();
  });

  it('kastar AbortError om signalen avbryts medan OFF svarar', async () => {
    const controller = new AbortController();
    lookupBarcodeMock.mockImplementation(async () => {
      controller.abort();
      return scanned;
    });

    await expect(lookupProduct(scanned.barcode, { ...options, signal: controller.signal }))
      .rejects.toMatchObject({ name: 'AbortError' });
    expect(saveOffProductMock).not.toHaveBeenCalled();
  });
});

describe('scannedToProduct och productToScanned', () => {
  it.each([
    { quantity: '500 g', grams: 500 },
    { quantity: '1,5 kg', grams: 1500 },
    { quantity: '1 l', grams: 1000 },
    { quantity: 'konstigt', grams: null },
  ])('mappar "$quantity" till $grams i packageWeightG', ({ quantity, grams }) => {
    expect(scannedToProduct({ ...scanned, quantity }, options.householdId).packageWeightG).toBe(grams);
  });

  it.each([true, false])('bevarar allergener, spår och ingredientsKnown=%s vid tur och retur', (ingredientsKnown) => {
    const input = {
      ...scanned,
      ingredientsKnown,
      ingredientsText: ingredientsKnown ? scanned.ingredientsText : null,
    };

    const product = scannedToProduct(input, options.householdId);
    expect(product).toMatchObject({
      allergens: ['gluten'],
      traces: ['sesame'],
      ingredientsKnown,
      ingredientsText: input.ingredientsText,
    });
    expect(productToScanned(product)).toEqual(input);
  });
});
