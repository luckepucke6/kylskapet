import { describe, expect, it } from 'vitest';
import type { ItemMemory, Place } from '../inventory/types';
import type { Product } from '../products/types';
import { suggestPlaceAndCategory } from './placeSuggestion';

const product: Product = {
  householdId: 'hh-1',
  barcode: '01234567',
  name: 'Okänd vara',
  brand: null,
  searchTerms: ['okänd vara'],
  baseNutrition: { kcal: 350, protein: 10, carbs: 70, fat: 3, sugar: 2, salt: 1, fiber: 5 },
  nutriscore: 'b',
  nova: 2,
  packageWeightG: 500,
  defaultPlaceId: null,
  defaultLocation: null,
  category: null,
  imageUrl: null,
  allergens: [],
  traces: [],
  ingredientsText: null,
  ingredientsKnown: false,
  source: 'off',
  nutritionStatus: 'ok',
};
const pantry: Place = { id: 'pantry-1', household_id: 'hh-1', name: 'Skafferi', kind: 'pantry', sort_order: 0 };
const freezer: Place = { ...pantry, id: 'freezer-1', name: 'Frys', kind: 'freezer' };
const spice = { ...pantry, id: 'spice-1', name: 'Kryddor', kind: 'spice' as const, items: [{ id: 'item-1' }] };
const places = [pantry, freezer];

describe('suggestPlaceAndCategory', () => {
  it.each(['Havregryn', 'Ris', 'mjöl'])('matchar namnregeln för %s', (name) => {
    expect(suggestPlaceAndCategory({ ...product, name }, places)).toEqual({
      place: pantry, category: 'dry', origin: 'name-rule',
    });
  });

  it.each(['Havredryck', 'Prisma', 'Grisfärs', 'mjol'])('använder reservvalet för %s', (name) => {
    expect(suggestPlaceAndCategory({ ...product, name }, places)).toEqual({
      place: pantry, category: 'other', origin: 'fallback',
    });
  });

  it('väljer frysen för en vara med kategorin frozen', () => {
    expect(suggestPlaceAndCategory({ ...product, name: 'Frysta ärtor', category: 'frozen' }, places)).toEqual({
      place: freezer, category: 'frozen', origin: 'tagged',
    });
  });

  it('föreslår skafferiet för en vara med den äldre standardplatsen spice', () => {
    expect(suggestPlaceAndCategory({ ...product, defaultLocation: 'spice' }, [...places, spice])).toEqual({
      place: pantry, category: 'other', origin: 'tagged',
    });
  });

  it('föreslår skafferiet när namn och kategori inte ger vägledning', () => {
    expect(suggestPlaceAndCategory(product, places)).toEqual({
      place: pantry, category: 'other', origin: 'fallback',
    });
  });

  it('behandlar katalogkategorin other som ett reservval', () => {
    expect(suggestPlaceAndCategory({ ...product, category: 'other' }, places)).toEqual({
      place: pantry, category: 'other', origin: 'fallback',
    });
  });

  it('använder namnregeln när den sparade platsen har tagits bort', () => {
    expect(suggestPlaceAndCategory({ ...product, name: 'Havregryn', defaultPlaceId: 'borttagen' }, places)).toEqual({
      place: pantry, category: 'dry', origin: 'name-rule',
    });
  });

  it('väljer den sparade platsen före namnregelns plats', () => {
    expect(suggestPlaceAndCategory({ ...product, name: 'Havregryn', defaultPlaceId: freezer.id }, places)).toEqual({
      place: freezer, category: 'dry', origin: 'saved',
    });
  });

  it.each(['Okänd vara', 'Havregryn'])('saknar platsförslag för %s när inga platser finns', (name) => {
    // En namnregel kan ge en kategori även när det saknas en plats att föreslå.
    const result = suggestPlaceAndCategory({ ...product, name }, []);

    expect(result.place).toBeUndefined();
    expect(result.origin).toBe('none');
  });
});

describe('suggestPlaceAndCategory med minne', () => {
  const mem = (over: Partial<ItemMemory>): ItemMemory => ({
    household_id: 'hh-1', name_norm: 'mjölk', category: 'dairy', place_id: 'freezer-1',
    qty_type: null, updated_at: '2026-01-01', ...over,
  });

  it('defaultPlaceId vinner över minne som vinner över namnregel (normaliserat namn)', () => {
    const p = { ...product, name: ' Mjölk ', defaultPlaceId: 'pantry-1' };
    expect(suggestPlaceAndCategory(p, places, [mem({})])).toEqual({
      place: pantry, category: 'dairy', origin: 'saved',
    });
    const rule = { ...product, name: ' Pasta ' };
    expect(suggestPlaceAndCategory(rule, places, [mem({ name_norm: 'pasta', category: null })]).origin)
      .toBe('memory');
  });

  it('saknad plats faller vidare men behåller minnets kategori', () => {
    const p = { ...product, name: 'Mjölk', defaultPlaceId: 'pantry-1' };
    expect(suggestPlaceAndCategory(p, places, [mem({ place_id: 'borta' })])).toEqual({
      place: pantry, category: 'dairy', origin: 'saved',
    });
  });

  it('föreslår hushållets skafferi när minnet pekar på en kryddplats med varor', () => {
    const otherPantry = { ...pantry, id: 'pantry-2', household_id: 'hh-2', sort_order: -1 };
    const p = { ...product, name: 'Peppar' };
    const memory = [mem({ name_norm: 'peppar', category: 'spice', place_id: spice.id })];

    expect(suggestPlaceAndCategory(p, [otherPantry, spice, pantry], memory)).toEqual({
      place: pantry, category: 'spice', origin: 'memory',
    });
    expect(suggestPlaceAndCategory(p, [otherPantry, spice], memory)).toEqual({
      place: spice, category: 'spice', origin: 'memory',
    });
  });

  it('minne med kategori other räknas som saknad kategori', () => {
    const p = { ...product, name: 'Mjölk', category: 'dairy' as const };
    expect(suggestPlaceAndCategory(p, places, [mem({ category: 'other', place_id: null })]).category)
      .toBe('dairy');
  });

  it('utan träff är beteendet oförändrat', () => {
    expect(suggestPlaceAndCategory(product, places, [mem({ name_norm: 'annat' })]))
      .toEqual(suggestPlaceAndCategory(product, places));
  });
});
