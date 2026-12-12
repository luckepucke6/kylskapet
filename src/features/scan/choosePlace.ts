import type { Place } from '../inventory/types';
import type { Product } from '../products/types';
import { suggestPlaceAndCategory } from './placeSuggestion';

export function choosePlace(product: Product, places: Place[]): Place | undefined {
  return suggestPlaceAndCategory(product, places).place;
}
