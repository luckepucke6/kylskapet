import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Item, Place, Staple } from '../inventory/types';

// Mocka inventory-API:t så att inläggningslogiken kan testas utan Supabase eller nätverk.
const addItem = vi.hoisted(() => vi.fn());
const updateItem = vi.hoisted(() => vi.fn());

vi.mock('../inventory/api', () => ({
  addItem,
  updateItem,
}));

import {
  getPutAwayOptions,
  putAwayShoppingItem,
  type PutAwayOptions,
} from './PutAwayFields';

const makePlace = (id: string, name = 'Kyl'): Place => ({
  id,
  household_id: 'household-1',
  name,
  kind: 'fridge',
  sort_order: 0,
});

const makeItem = (name: string, values: Partial<Item> = {}): Item => ({
  id: `item-${name.toLowerCase()}`,
  household_id: 'household-1',
  place_id: 'place-fridge',
  name,
  category: 'dairy',
  qty_type: 'count',
  level: null,
  count: 1,
  amount: null,
  unit: null,
  expires_on: null,
  barcode: null,
  image_url: null,
  nutrition: null,
  created_at: '',
  updated_at: '',
  ...values,
});

const makeStaple = (name: string): Staple => ({
  id: `staple-${name.toLowerCase()}`,
  household_id: 'household-1',
  name,
});

const baseOptions: PutAwayOptions = {
  placeId: 'place-fridge',
  category: 'dairy',
  qtyType: 'count',
  expiresOn: '',
};

beforeEach(() => {
  vi.clearAllMocks();
});

describe('getPutAwayOptions', () => {
  it('låter sent laddat lager styra mängdtyp, plats och kategori även efter redigering', () => {
    const oil = makeItem('Olja', { qty_type: 'weight', count: null, unit: 'ml', amount: 300 });
    const edits = { ...baseOptions, placeId: 'annan', category: 'other' as const, count: 2 };
    expect(getPutAwayOptions('Olja', [oil], [], [], [], edits).options).toMatchObject({
      qtyType: 'weight', unit: 'ml', placeId: oil.place_id, category: oil.category,
    });
  });

  it('ger standardvärden när varan inte finns i skafferiet', () => {
    const places = [makePlace('place-fridge', 'Kyl'), makePlace('place-pantry', 'Skafferi')];

    const result = getPutAwayOptions('Mjölk', [], places, []);

    expect(result).toEqual({
      options: {
        placeId: '',
        category: 'other',
        qtyType: 'count',
        expiresOn: '',
        dateKind: null,
      },
      existing: null,
      staple: false,
    });
  });

  it('minns även varor utan kod men väljer aldrig en borttagen plats', () => {
    const memory = [{
      household_id: 'household-1', name_norm: 'ägg', category: 'dairy' as const,
      place_id: 'kyl', qty_type: 'level' as const, updated_at: '',
    }];
    const places = [makePlace('annan'), makePlace('kyl')];
    expect(getPutAwayOptions('  ÄGG ', [], places, [], memory).options).toMatchObject({
      placeId: 'kyl', category: 'dairy', qtyType: 'level',
    });
    expect(getPutAwayOptions('ägg', [], places.slice(0, 1), [], memory).options.placeId).toBe('');
  });

  it('lägger till hela det valda antalet och sparar vald nivå', async () => {
    await putAwayShoppingItem('household-1', 'Ägg', { ...baseOptions, count: 6 }, [makeItem('Ägg')], []);
    expect(updateItem).toHaveBeenCalledWith('item-ägg', { count: 7 });
    await putAwayShoppingItem('household-1', 'Mjölk', { ...baseOptions, qtyType: 'level', level: 2 }, [], []);
    expect(addItem).toHaveBeenCalledWith(expect.objectContaining({ level: 2, count: null }));
  });

  it('förifyller tomt bäst före för ny förpackning av nivåvara', () => {
    const existing = makeItem('Mjölk', { qty_type: 'level', level: 2, count: null, expires_on: '2026-12-15' });

    const result = getPutAwayOptions('Mjölk', [existing], [makePlace('place-fridge')], []);

    expect(result.options.expiresOn).toBe('');
  });

  it('ger en ny antalsförpackning tomt datum och okänd märkning', () => {
    const existing = makeItem('Ägg', { expires_on: '2026-12-10', date_kind: 'use_by' });

    expect(getPutAwayOptions('Ägg', [existing], [], []).options).toMatchObject({
      expiresOn: '',
      dateKind: null,
    });
  });

  it('hämtar befintlig varas plats, kategori och mängdtyp', () => {
    const existing = makeItem('Mjölk', {
      place_id: 'place-fridge',
      category: 'dairy',
      qty_type: 'level',
      level: 2,
      count: null,
      expires_on: '2026-12-15',
    });

    const result = getPutAwayOptions('mjölk', [existing], [makePlace('place-pantry')], []);

    expect(result.existing).toEqual(existing);
    expect(result.staple).toBe(false);
    expect(result.options).toEqual({
      placeId: 'place-fridge',
      category: 'dairy',
      qtyType: 'level',
      expiresOn: '',
      dateKind: null,
    });
  });

  it('markerar grundvaror som staple utan befintlig vara', () => {
    const result = getPutAwayOptions('Olivolja', [], [makePlace('place-pantry')], [makeStaple('Olivolja')]);

    expect(result.staple).toBe(true);
    expect(result.existing).toBeNull();
  });
});

describe('putAwayShoppingItem – bäst före', () => {
  it('ger expires_on null när bäst före är tomt för ny vara', async () => {
    await putAwayShoppingItem('household-1', 'Mjölk', { ...baseOptions, expiresOn: '' }, [], []);

    expect(updateItem).not.toHaveBeenCalled();
    expect(addItem).toHaveBeenCalledWith({
      household_id: 'household-1',
      place_id: 'place-fridge',
      name: 'Mjölk',
      category: 'dairy',
      qty_type: 'count',
      level: null,
      count: 1,
      amount: null,
      unit: null,
      expires_on: null,
      date_kind: null,
      barcode: null,
    });
  });

  it('skickar vidare ifyllt datum för ny vara', async () => {
    await putAwayShoppingItem(
      'household-1',
      'Mjölk',
      { ...baseOptions, expiresOn: '2026-12-31' },
      [],
      [],
    );

    expect(updateItem).not.toHaveBeenCalled();
    expect(addItem).toHaveBeenCalledWith(
      expect.objectContaining({
        name: 'Mjölk',
        expires_on: '2026-12-31',
      }),
    );
  });

  it('skapar en ny antalsrad för en märkt förpackning när den befintliga saknar datum', async () => {
    const existing = makeItem('Ägg', { count: 4, expires_on: null });

    await putAwayShoppingItem(
      'household-1',
      'Ägg',
      { ...baseOptions, expiresOn: '2026-12-24', dateKind: 'use_by' },
      [existing],
      [],
    );

    expect(updateItem).not.toHaveBeenCalled();
    expect(addItem).toHaveBeenCalledWith(expect.objectContaining({
      name: 'Ägg',
      qty_type: 'count',
      count: 1,
      expires_on: '2026-12-24',
      date_kind: 'use_by',
    }));
  });

  it('skapar en ny antalsrad för ett annat datum', async () => {
    const existingCount = makeItem('Ägg', { count: 2, expires_on: '2026-12-10' });

    await putAwayShoppingItem(
      'household-1',
      'Ägg',
      { ...baseOptions, expiresOn: '2026-12-31' },
      [existingCount],
      [],
    );

    expect(updateItem).not.toHaveBeenCalled();
    expect(addItem).toHaveBeenCalledWith(expect.objectContaining({
      name: 'Ägg',
      qty_type: 'count',
      count: 1,
      expires_on: '2026-12-31',
      date_kind: null,
    }));
  });

  it.each([
    ['count', 'weight'], ['weight', 'count'], ['level', 'count'],
    ['count', 'level'], ['weight', 'level'], ['level', 'weight'],
  ] as const)('stoppar andra raden vid byte från %s till %s i samma omgång', async (first, second) => {
    addItem.mockImplementationOnce(async (input) => makeItem('Mjöl', input));
    const working = await putAwayShoppingItem('hh', 'Mjöl', { ...baseOptions, qtyType: first }, [], []);
    const result = await putAwayShoppingItem('hh', 'mjöl', { ...baseOptions, qtyType: second }, working!, []);
    expect(result).toBeNull();
    expect(addItem).toHaveBeenCalledOnce();
    expect(updateItem).not.toHaveBeenCalled();
  });

  it('skapar ny nivåvara bredvid befintlig utan att skriva över dess expires_on', async () => {
    const existingLevel = makeItem('Fil', {
      qty_type: 'level',
      level: 2,
      count: null,
      expires_on: '2026-12-10',
    });

    await putAwayShoppingItem(
      'household-1',
      'Fil',
      { ...baseOptions, qtyType: 'level', expiresOn: '2026-12-28' },
      [existingLevel],
      [],
    );

    expect(updateItem).not.toHaveBeenCalled();
    expect(addItem).toHaveBeenCalledWith(
      expect.objectContaining({
        name: 'Fil',
        qty_type: 'level',
        level: 4,
        expires_on: '2026-12-28',
      }),
    );
  });

  it('lägger inte in grundvaror (staples)', async () => {
    await putAwayShoppingItem(
      'household-1',
      'Salt',
      { ...baseOptions, expiresOn: '2026-12-31' },
      [],
      [makeStaple('Salt')],
    );

    expect(addItem).not.toHaveBeenCalled();
    expect(updateItem).not.toHaveBeenCalled();
  });
});

describe('putAwayShoppingItem – viktvaror och dubbletter', () => {
  it('sparar vald mängd i en ny förpackning med samma enhet', async () => {
    const existing = makeItem('Olja', { qty_type: 'weight', count: null, amount: 300, unit: 'ml' });
    const { options } = getPutAwayOptions('Olja', [existing], [makePlace(existing.place_id)], []);
    await putAwayShoppingItem('household-1', 'Olja', { ...options, amount: 750 }, [existing], []);
    expect(addItem).toHaveBeenCalledWith(expect.objectContaining({ amount: 750, unit: 'ml' }));
    expect(updateItem).not.toHaveBeenCalled();
  });

  it('låter en befintlig viktvara styra låsta fält trots tidigare radval', async () => {
    const oil = makeItem('Olja', { qty_type: 'weight', count: null, amount: 300, unit: 'ml' });
    const { options } = getPutAwayOptions('Olja', [oil], [], [], [], {
      qtyType: 'count', placeId: 'gammal', amount: 750, expiresOn: '2027-01-10',
    });
    expect(options).toMatchObject({ qtyType: 'weight', placeId: oil.place_id, unit: 'ml' });
    const result = await putAwayShoppingItem('household-1', 'Olja', options, [oil], []);
    expect(result).not.toBeNull();
    expect(addItem).toHaveBeenCalledWith(expect.objectContaining({
      qty_type: 'weight', amount: 750, unit: 'ml', expires_on: '2027-01-10',
    }));
  });

  it('returnerar null när en antalsvara hunnit bli en viktvara', async () => {
    const weight = makeItem('Mjöl', { qty_type: 'weight', count: null, amount: 500, unit: 'g' });

    const result = await putAwayShoppingItem('household-1', 'Mjöl', baseOptions, [weight], []);

    expect(result).toBeNull();
    expect(addItem).not.toHaveBeenCalled();
    expect(updateItem).not.toHaveBeenCalled();
  });

  it('räknar upp två rader med samma antalsvara via returnerad lista', async () => {
    const egg = makeItem('Ägg', { count: 1 });

    const first = await putAwayShoppingItem('household-1', 'Ägg', baseOptions, [egg], []);
    await putAwayShoppingItem('household-1', 'Ägg', baseOptions, first ?? [], []);

    expect(updateItem).toHaveBeenNthCalledWith(1, egg.id, { count: 2 });
    expect(updateItem).toHaveBeenNthCalledWith(2, egg.id, { count: 3 });
  });
});
