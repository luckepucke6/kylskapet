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
  it('ger standardvärden när varan inte finns i skafferiet', () => {
    const places = [makePlace('place-fridge', 'Kyl'), makePlace('place-pantry', 'Skafferi')];

    const result = getPutAwayOptions('Mjölk', [], places, []);

    expect(result).toEqual({
      options: {
        placeId: 'place-fridge',
        category: 'other',
        qtyType: 'count',
        expiresOn: '',
      },
      existing: null,
      staple: false,
    });
  });

  it('förifyller tomt bäst före för ny förpackning av nivåvara', () => {
    const existing = makeItem('Mjölk', { qty_type: 'level', level: 2, count: null, expires_on: '2026-12-15' });

    const result = getPutAwayOptions('Mjölk', [existing], [makePlace('place-fridge')], []);

    expect(result.options.expiresOn).toBe('');
  });

  it('behåller bäst före för befintlig antalsvara', () => {
    const existing = makeItem('Ägg', { expires_on: '2026-12-10' });

    expect(getPutAwayOptions('Ägg', [existing], [], []).options.expiresOn).toBe('2026-12-10');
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

  it('skickar vidare ifyllt datum när befintlig antalsvara saknar expires_on', async () => {
    const existing = makeItem('Ägg', { count: 4, expires_on: null });

    await putAwayShoppingItem(
      'household-1',
      'Ägg',
      { ...baseOptions, expiresOn: '2026-12-24' },
      [existing],
      [],
    );

    expect(addItem).not.toHaveBeenCalled();
    expect(updateItem).toHaveBeenCalledWith(existing.id, {
      count: 5,
      expires_on: '2026-12-24',
    });
  });

  it('skriver inte över befintlig vara som redan har expires_on', async () => {
    const existingCount = makeItem('Ägg', { count: 2, expires_on: '2026-12-10' });

    await putAwayShoppingItem(
      'household-1',
      'Ägg',
      { ...baseOptions, expiresOn: '2026-12-31' },
      [existingCount],
      [],
    );

    expect(addItem).not.toHaveBeenCalled();
    // Endast antalet uppdateras; befintligt expires_on lämnas orört.
    expect(updateItem).toHaveBeenCalledWith(existingCount.id, { count: 3 });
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
      { ...baseOptions, expiresOn: '2026-12-28' },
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
  it('returnerar null för viktvara och ändrar inget', async () => {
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
