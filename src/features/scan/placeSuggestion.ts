import { findItemMemory } from '../inventory/itemMemory';
import type { ItemCategory, ItemMemory, Place, PlaceKind } from '../inventory/types';
import type { Product } from '../products/types';

export interface PlaceAndCategorySuggestion {
  place?: Place;
  category: ItemCategory;
  origin: 'memory' | 'saved' | 'tagged' | 'name-rule' | 'fallback' | 'none';
}

const nameRules: Array<{ name: string; category: ItemCategory; kind: PlaceKind }> = [
  { name: 'havregryn', category: 'dry', kind: 'pantry' },
  { name: 'pasta', category: 'dry', kind: 'pantry' },
  { name: 'ris', category: 'dry', kind: 'pantry' },
  { name: 'mjöl', category: 'dry', kind: 'pantry' },
];

function findNameRule(name: string) {
  const normalizedName = name.toLocaleLowerCase('sv-SE');
  // Unicode letter and number boundaries keep rules from matching inside other words.
  return nameRules.find(({ name: ruleName }) => {
    const pattern = new RegExp(`(^|[^\\p{L}\\p{M}\\p{N}])${ruleName}($|[^\\p{L}\\p{M}\\p{N}])`, 'u');
    return pattern.test(normalizedName);
  });
}

function placeKindForCategory(category: ItemCategory): PlaceKind {
  if (category === 'frozen') return 'freezer';
  if (category === 'dairy' || category === 'meat') return 'fridge';
  return 'pantry';
}

function orderedPlaces(places: Place[]): Place[] {
  return [...places].sort((a, b) => {
    const orderDifference = (a.sort_order ?? 0) - (b.sort_order ?? 0);
    return orderDifference || a.id.localeCompare(b.id);
  });
}

function findSavedPlace(places: Place[], id: string | null | undefined): Place | undefined {
  const place = places.find((candidate) => candidate.id === id);
  if (place?.kind !== 'spice') return place;
  return places.find((candidate) =>
    candidate.kind === 'pantry' && candidate.household_id === place.household_id,
  ) ?? place;
}

export function suggestPlaceAndCategory(
  product: Product,
  places: Place[],
  memory?: ItemMemory[],
): PlaceAndCategorySuggestion {
  const sortedPlaces = orderedPlaces(places);
  const nameRule = findNameRule(product.name);
  const catalogCategory = product.category && product.category !== 'other'
    ? product.category
    : undefined;
  const found = findItemMemory(memory, product.name);
  // Kategori 'other' räknas som att minnet saknar kategori (katalog/namnregel vinner)
  const rememberedCategory = found?.category && found.category !== 'other' ? found.category : undefined;
  const category = rememberedCategory
    ?? catalogCategory ?? nameRule?.category ?? product.category ?? 'other';
  const savedPlace = findSavedPlace(sortedPlaces, product.defaultPlaceId);
  if (savedPlace) return { place: savedPlace, category, origin: 'saved' };

  const memoryPlace = findSavedPlace(sortedPlaces, found?.place_id);
  if (memoryPlace) return { place: memoryPlace, category, origin: 'memory' };

  const defaultLocation = product.defaultLocation === 'spice' ? 'pantry' : product.defaultLocation;
  const locationPlace = defaultLocation && defaultLocation !== 'custom'
    ? sortedPlaces.find((place) => place.kind === defaultLocation)
    : undefined;
  if (locationPlace) return { place: locationPlace, category, origin: 'tagged' };

  if (catalogCategory) {
    const categoryPlace = sortedPlaces.find(
      (place) => place.kind === placeKindForCategory(catalogCategory),
    );
    if (categoryPlace) return { place: categoryPlace, category, origin: 'tagged' };
  }

  if (nameRule && !catalogCategory) {
    const place = sortedPlaces.find((candidate) => candidate.kind === nameRule.kind);
    if (place) return { place, category, origin: 'name-rule' };
  }

  // Minnet har kategori men ingen plats: välj plats efter kategorin
  const fallbackKind = rememberedCategory ? placeKindForCategory(rememberedCategory) : 'pantry';
  const pantry = sortedPlaces.find((place) => place.kind === fallbackKind);
  return pantry
    ? { place: pantry, category, origin: 'fallback' }
    : { category, origin: 'none' };
}
