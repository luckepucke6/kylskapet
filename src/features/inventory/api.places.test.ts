import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Product } from '../products/types';
import { scanDefaults } from '../scan/scanDetails';
import { fetchPlaces, getPlaces } from './api';
import type { Place } from './types';

const { readPlaces, insertPlaces, readCreatedPlaces, selectPlaces, from } = vi.hoisted(() => {
  const readPlaces = vi.fn();
  const readCreatedPlaces = vi.fn();
  const insertPlaces = vi.fn(() => ({ select: () => ({ order: readCreatedPlaces }) }));
  const selectPlaces = vi.fn(() => ({
    eq: () => ({ order: () => ({ order: () => ({ limit: readPlaces }) }) }),
  }));
  const from = vi.fn(() => ({ select: selectPlaces, insert: insertPlaces }));
  return { readPlaces, insertPlaces, readCreatedPlaces, selectPlaces, from };
});

vi.mock('../../lib/supabase', () => ({ supabase: { from } }));

const householdId = 'hh-1';
const pantry: Place = { id: 'pantry-1', household_id: householdId, name: 'Skafferi', kind: 'pantry', sort_order: 2 };
const spice: Place = { ...pantry, id: 'spice-1', name: 'Kryddor', kind: 'spice', sort_order: 3 };

beforeEach(() => vi.clearAllMocks());

describe('fetchPlaces', () => {
  it('skapar Kyl, Frys och Skafferi för ett hushåll utan platser', async () => {
    readPlaces.mockResolvedValue({ data: [], error: null });
    const defaults = [
      { household_id: householdId, name: 'Kyl', kind: 'fridge', sort_order: 0 },
      { household_id: householdId, name: 'Frys', kind: 'freezer', sort_order: 1 },
      { household_id: householdId, name: 'Skafferi', kind: 'pantry', sort_order: 2 },
    ];
    const created = defaults.map((place) => ({ ...place, id: place.kind }));
    readCreatedPlaces.mockResolvedValue({ data: created, error: null });

    await expect(fetchPlaces(householdId)).resolves.toEqual(created);
    expect(insertPlaces).toHaveBeenCalledExactlyOnceWith(defaults);
  });

  it('behåller en gammal kryddplats som har varor', async () => {
    readPlaces.mockResolvedValue({
      data: [{ ...pantry, items: [] }, { ...spice, items: [{ id: 'item-1' }] }],
      error: null,
    });

    await expect(getPlaces(householdId)).resolves.toEqual([pantry, spice]);
    expect(selectPlaces).toHaveBeenCalledWith('*, items(id)');
    expect(readPlaces).toHaveBeenCalledWith(1, { referencedTable: 'items' });
  });

  it('döljer en tom kryddplats men behåller egna platser med samma namn', async () => {
    const custom: Place = { ...spice, id: 'custom-1', kind: 'custom', sort_order: 4 };
    readPlaces.mockResolvedValue({
      data: [pantry, spice, custom].map((place) => ({ ...place, items: [] })),
      error: null,
    });

    await expect(getPlaces(householdId)).resolves.toEqual([pantry, custom]);
    expect(insertPlaces).not.toHaveBeenCalled();
  });

  it('hämtar hela platslistan även när en kryddplats är tom', async () => {
    readPlaces.mockResolvedValue({
      data: [pantry, spice].map((place) => ({ ...place, items: [] })),
      error: null,
    });

    await expect(fetchPlaces(householdId)).resolves.toEqual([pantry, spice]);
  });

  it('behåller en ensam tom kryddplats som reservval', async () => {
    readPlaces.mockResolvedValue({ data: [{ ...spice, items: [] }], error: null });

    await expect(getPlaces(householdId)).resolves.toEqual([spice]);
    expect(insertPlaces).not.toHaveBeenCalled();
  });

  it('föreslår Skafferi vid skanning även när varan har en äldre sparad kryddplats', async () => {
    const product: Product = {
      householdId,
      barcode: '01234567',
      name: 'Svartpeppar',
      brand: null,
      baseNutrition: { kcal: null, protein: null, carbs: null, fat: null, sugar: null, salt: null, fiber: null },
      nutriscore: null,
      nova: null,
      packageWeightG: null,
      defaultPlaceId: spice.id,
      defaultLocation: 'spice',
      category: 'spice',
      imageUrl: null,
      allergens: [],
      traces: [],
      searchTerms: [],
      ingredientsText: null,
      ingredientsKnown: false,
      source: 'manual',
      nutritionStatus: 'incomplete',
    };
    readPlaces.mockResolvedValue({
      data: [{ ...pantry, items: [] }, { ...spice, items: [{ id: 'item-1' }] }],
      error: null,
    });

    expect(scanDefaults(product, await getPlaces(householdId))).toMatchObject({
      placeId: pantry.id,
      category: 'spice',
    });
  });
});
