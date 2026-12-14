import type { ItemMemory, Place } from '../inventory/types';
import type { Product } from '../products/types';
import { suggestPlaceAndCategory } from './placeSuggestion';

export function choosePlace(product: Product, places: Place[], memory?: ItemMemory[]): Place | undefined {
  return suggestPlaceAndCategory(product, places, memory).place;
}
