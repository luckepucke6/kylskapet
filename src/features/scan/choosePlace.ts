import type { Place, PlaceKind } from '../inventory/types';
import type { Product } from '../products/types';

export function choosePlace(product: Product, places: Place[]): Place | undefined {
  const savedPlace = product.defaultPlaceId
    ? places.find((place) => place.id === product.defaultPlaceId)
    : undefined;
  if (savedPlace) return savedPlace;

  const orderedPlaces = [...places].sort((a, b) => {
    const orderDifference = (a.sort_order ?? 0) - (b.sort_order ?? 0);
    return orderDifference || a.id.localeCompare(b.id);
  });
  const defaultPlace = product.defaultLocation && product.defaultLocation !== 'custom'
    ? orderedPlaces.find((place) => place.kind === product.defaultLocation)
    : undefined;
  if (defaultPlace) return defaultPlace;

  const fallbackKind: PlaceKind =
    product.category === 'frozen'
      ? 'freezer'
      : product.category === 'dairy' || product.category === 'meat'
        ? 'fridge'
        : 'pantry';
  return orderedPlaces.find((place) => place.kind === fallbackKind)
    ?? (fallbackKind !== 'pantry' ? orderedPlaces.find((place) => place.kind === 'pantry') : undefined);
}
