import { describe, expect, it } from 'vitest';
import type { ItemMemory, Place } from '../inventory/types';
import type { Product } from '../products/types';
import { choosePlace } from './choosePlace';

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
const fridge: Place = { ...pantry, id: 'fridge-1', kind: 'fridge', name: 'Kyl' };
const custom: Place = { ...pantry, id: 'custom-1', kind: 'custom', name: 'Källare' };
const places = [pantry, fridge, custom];

describe('choosePlace', () => {
  it('väljer en sparad plats före standardtypen', () => {
    expect(choosePlace({ ...product, defaultPlaceId: custom.id }, places)).toEqual(custom);
  });

  it('faller tillbaka till standardtypen om den sparade platsen saknas', () => {
    expect(choosePlace({ ...product, defaultPlaceId: 'borttagen', defaultLocation: 'fridge' }, places)).toEqual(fridge);
  });

  it('faller tillbaka till kategorin om ingen sparad plats eller standardtyp finns', () => {
    expect(choosePlace({
      ...product, defaultPlaceId: 'borttagen', defaultLocation: null, category: 'dairy',
    }, places)).toEqual(fridge);
  });

  it('returnerar undefined när inga platser finns', () => {
    expect(choosePlace(product, [])).toBeUndefined();
  });

  it('minnet slår igenom över sparad plats', () => {
    const memory: ItemMemory[] = [{
      household_id: 'hh-1', name_norm: 'knäckebröd', category: null, place_id: custom.id,
      qty_type: null, updated_at: '2026-01-01',
    }];
    expect(choosePlace(product, places, memory)).toEqual(custom);
  });
});
