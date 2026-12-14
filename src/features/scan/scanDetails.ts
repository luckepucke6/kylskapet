import { getLevelLabel, type Level } from '../../lib/levels';
import { dateKindLabel, type ItemMemory, type Place } from '../inventory/types';
import type { Product } from '../products/types';
import type { BatchEntryDetails, BatchRow } from './batchQueue';
import { suggestPlaceAndCategory } from './placeSuggestion';
import { findItemMemory } from '../inventory/itemMemory';

export function scanDefaults(product: Product, places: Place[], memory?: ItemMemory[]) {
  const suggestion = suggestPlaceAndCategory(product, places, memory);
  const qtyType = findItemMemory(memory, product.name)?.qty_type ?? 'count';
  return {
    placeId: suggestion.origin === 'fallback' || suggestion.origin === 'name-rule'
      ? null : suggestion.place?.id ?? null,
    category: suggestion.category,
    qtyType,
  };
}

export function defaultDetails(
  entry: BatchRow,
  product: Product,
  places: Place[],
  memory?: ItemMemory[],
): BatchEntryDetails {
  const defaults = scanDefaults(product, places, memory);
  return {
    ...defaults,
    count: entry.count,
    level: 4,
    amount: defaults.qtyType === 'weight' ? 500 : null,
    unit: defaults.qtyType === 'weight' ? 'g' : null,
    expiresOn: null,
  };
}

export function effectiveDetails(
  entry: BatchRow,
  product: Product,
  places: Place[],
  memory?: ItemMemory[],
): BatchEntryDetails {
  if (!entry.details) return defaultDetails(entry, product, places, memory);
  const suggestion = scanDefaults(product, places, memory);
  return {
    ...entry.details,
    placeId: entry.details.placeId || suggestion.placeId,
    category: entry.details.category ?? suggestion.category,
  };
}

export function isSuggestedPlace(
  product: Product,
  places: Place[],
  memory?: ItemMemory[],
): boolean {
  // origin 'memory' är inte en gissning
  const { origin } = suggestPlaceAndCategory(product, places, memory);
  return origin === 'name-rule' || origin === 'fallback';
}

export function expirySummary({ expiresOn, dateKind }: BatchEntryDetails): string {
  if (!expiresOn) return '';
  const date = new Date(`${expiresOn}T00:00:00`).toLocaleDateString('sv-SE', {
    day: 'numeric',
    month: 'short',
  });
  return ` · ${dateKindLabel(dateKind)} ${date}`;
}

export function detailsSummary(details: BatchEntryDetails, places: Place[]): string {
  const placeName = places.find((place) => place.id === details.placeId)?.name ?? 'Välj plats';
  const quantity = details.qtyType === 'count'
    ? `${details.count} st`
    : details.qtyType === 'level'
      ? getLevelLabel(details.level as Level)
      : `${details.amount ?? 0} ${details.unit ?? 'g'}`;
  return `${placeName} · ${quantity}${expirySummary(details)}`;
}
