import { getLevelLabel, type Level } from '../../lib/levels';
import type { Place } from '../inventory/types';
import type { Product } from '../products/types';
import type { BatchEntryDetails, BatchRow } from './batchQueue';
import { suggestPlaceAndCategory } from './placeSuggestion';

export function defaultDetails(
  entry: BatchRow,
  product: Product,
  places: Place[],
): BatchEntryDetails {
  const suggestion = suggestPlaceAndCategory(product, places);
  return {
    placeId: suggestion.place?.id ?? null,
    category: suggestion.category,
    qtyType: 'count',
    count: entry.count,
    level: 4,
    amount: null,
    unit: null,
    expiresOn: null,
  };
}

export function effectiveDetails(
  entry: BatchRow,
  product: Product,
  places: Place[],
): BatchEntryDetails {
  if (!entry.details) return defaultDetails(entry, product, places);
  const suggestion = suggestPlaceAndCategory(product, places);
  return {
    ...entry.details,
    placeId: entry.details.placeId || suggestion.place?.id || null,
    category: entry.details.category ?? suggestion.category,
  };
}

export function isSuggestedPlace(product: Product, places: Place[]): boolean {
  const { origin } = suggestPlaceAndCategory(product, places);
  return origin === 'name-rule' || origin === 'fallback';
}

export function detailsSummary(details: BatchEntryDetails, places: Place[]): string {
  const placeName = places.find((place) => place.id === details.placeId)?.name ?? 'Välj plats';
  const quantity = details.qtyType === 'count'
    ? `${details.count} st`
    : details.qtyType === 'level'
      ? getLevelLabel(details.level as Level)
      : `${details.amount ?? 0} ${details.unit ?? 'g'}`;
  const expiry = details.expiresOn
    ? ` · bäst före ${new Date(`${details.expiresOn}T00:00:00`).toLocaleDateString('sv-SE', {
      day: 'numeric',
      month: 'short',
    })}`
    : '';
  return `${placeName} · ${quantity}${expiry}`;
}
