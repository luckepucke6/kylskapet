import type { ItemMemory, Place } from '../inventory/types';
import type { Product } from '../products/types';
import { suggestPlaceAndCategory } from './placeSuggestion';

export function choosePlace(product: Product, places: Place[], memory?: ItemMemory[]): Place | undefined {
  // Minnet (om det finns) väger tyngst i förslaget
  return suggestPlaceAndCategory(product, places, memory).place;
}
