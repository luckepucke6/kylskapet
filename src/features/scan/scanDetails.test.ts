import { describe, expect, it } from 'vitest';
import type { ItemMemory, Place } from '../inventory/types';
import type { Product } from '../products/types';
import { defaultDetails, detailsSummary, effectiveDetails, isSuggestedPlace } from './scanDetails';
import type { BatchEntryDetails, BatchRow } from './batchQueue';

const product: Product = {
  householdId: 'hh-1',
  barcode: '01234567',
  name: 'Knäckebröd',
  brand: null,
  searchTerms: ['knäckebröd'],
  baseNutrition: { kcal: 350, protein: 10, carbs: 70, fat: 3, sugar: 2, salt: 1, fiber: 5 },
  nutriscore: 'b',
  nova: 2,
  packageWeightG: 500,
  defaultPlaceId: null,
  defaultLocation: 'pantry',
  category: 'bread',
  imageUrl: null,
  allergens: ['gluten'],
  traces: [],
  ingredientsText: 'Rågmjöl, salt',
  ingredientsKnown: true,
  source: 'off',
  nutritionStatus: 'ok',
};
const pantry: Place = { id: 'pantry-1', household_id: 'hh-1', name: 'Skafferi', kind: 'pantry', sort_order: 0 };
const fridge: Place = { ...pantry, id: 'fridge-1', name: 'Kyl', kind: 'fridge' };
const entry: BatchRow = { id: 'row-1', barcode: product.barcode, count: 2, quick: 'level' };
const defaults: BatchEntryDetails = {
  placeId: pantry.id, category: 'bread', qtyType: 'count', count: 2,
  level: 4, amount: null, unit: null, expiresOn: null,
};

describe('skanningsdetaljer', () => {
  it('kräver platsval vid gissning och minns mängdtyp även när produktplatsen vinner', () => {
    const unknown = { ...product, defaultLocation: null, category: null };
    expect(defaultDetails(entry, unknown, [pantry]).placeId).toBeNull();
    const memory: ItemMemory[] = [{
      household_id: 'hh-1', name_norm: 'knäckebröd', category: 'dry', place_id: fridge.id,
      qty_type: 'level', updated_at: '',
    }];
    expect(defaultDetails(entry, { ...unknown, defaultPlaceId: pantry.id }, [pantry, fridge], memory))
      .toMatchObject({ placeId: pantry.id, category: 'dry', qtyType: 'level' });
  });

  it('förifyller plats, kategori och antal skanningar', () => {
    expect(defaultDetails(entry, product, [pantry])).toEqual(defaults);
  });

  it('använder övrigt och tomt platsval när underlag saknas', () => {
    expect(defaultDetails(entry, { ...product, category: null }, [])).toEqual({
      ...defaults, category: 'other', placeId: null,
    });
  });

  it('använder förifyllda värden tills användaren sparat egna detaljer', () => {
    const edited: BatchEntryDetails = {
      ...defaults, placeId: null, category: 'dry', qtyType: 'weight', amount: 250,
      unit: 'g', expiresOn: '2026-12-14',
    };
    expect(effectiveDetails(entry, product, [pantry])).toEqual(defaults);
    expect(effectiveDetails({ ...entry, details: edited }, product, [pantry])).toEqual({ ...edited, placeId: pantry.id });
  });

  it('behåller manuellt vald plats och kategori', () => {
    const edited: BatchEntryDetails = { ...defaults, placeId: fridge.id, category: 'dry' };

    expect(effectiveDetails({ ...entry, details: edited }, product, [pantry, fridge])).toEqual(edited);
  });

  it('markerar skafferiet som ett förslag när underlag saknas', () => {
    const unknownProduct = { ...product, name: 'Okänd vara', defaultLocation: null, category: null };

    expect(isSuggestedPlace(unknownProduct, [pantry])).toBe(true);
  });

  it('markerar inte en sparad plats som ett förslag', () => {
    const savedProduct = { ...product, name: 'Havregryn', defaultLocation: null, category: null, defaultPlaceId: fridge.id };

    expect(isSuggestedPlace(savedProduct, [pantry, fridge])).toBe(false);
  });

  it.each([
    { change: {}, summary: 'Skafferi · 2 st' },
    { change: { qtyType: 'level', level: 2 }, summary: 'Skafferi · Under hälften' },
    { change: { qtyType: 'weight', amount: 250, unit: 'ml' }, summary: 'Skafferi · 250 ml' },
    { change: { placeId: 'borttagen' }, summary: 'Välj plats · 2 st' },
  ] satisfies { change: Partial<BatchEntryDetails>; summary: string }[])(
    'visar "$summary" i sammanfattningen',
    ({ change, summary }) => expect(detailsSummary({ ...defaults, ...change }, [pantry])).toBe(summary),
  );

  it('visar omärkt datum med svensk dag och månadsförkortning', () => {
    const summary = detailsSummary({ ...defaults, expiresOn: '2026-12-14' }, [pantry]);

    // Månadsförkortningen kan ha en punkt beroende på miljöns språkdata.
    expect(summary).toMatch(/^Skafferi · 2 st · Datum 14 dec\.?$/);
  });

  it('minnet ger plats och räknas inte som gissad', () => {
    const memory: ItemMemory[] = [{
      household_id: 'hh-1', name_norm: 'knäckebröd', category: null, place_id: fridge.id,
      qty_type: null, updated_at: '2026-01-01',
    }];
    expect(defaultDetails(entry, product, [pantry, fridge], memory).placeId).toBe(fridge.id);
    expect(isSuggestedPlace(product, [pantry, fridge], memory)).toBe(false);
  });
});
