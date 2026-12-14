import { addItem, updateItem } from '../inventory/api';
import { isAvailable } from '../inventory/availability';
import type { Item, ItemMemory, Place, Staple } from '../inventory/types';
import { findItemMemory } from '../inventory/itemMemory';
import type { AddOptions as PutAwayOptions } from '../inventory/AddSheet';
import { matchPantry } from './match';

export { AddFields as PutAwayFields, categories, type AddOptions as PutAwayOptions } from '../inventory/AddSheet';

export function getPutAwayOptions(
  name: string,
  items: Item[],
  places: Place[],
  staples: Staple[],
  memory?: ItemMemory[],
  edits: Partial<PutAwayOptions> = {},
): { options: PutAwayOptions; existing: Item | null; staple: boolean } {
  const match = matchPantry(name, items, staples);
  const existing = match?.type === 'item' ? match.item : null;
  const remembered = findItemMemory(memory, name);
  const place = places.find((candidate) => candidate.id === remembered?.place_id);
  return {
    options: {
      expiresOn: '',
      dateKind: null,
      ...(existing?.qty_type === 'weight' ? { unit: existing.unit ?? 'g' } : {}),
      ...edits,
      placeId: existing?.place_id ?? edits.placeId ?? place?.id ?? '',
      category: existing?.category ?? edits.category ?? remembered?.category ?? 'other',
      qtyType: existing?.qty_type ?? edits.qtyType ?? remembered?.qty_type ?? 'count',
    },
    existing,
    staple: match?.type === 'staple',
  };
}

// Lägger in en vara i skafferiet. Returnerar den uppdaterade varulistan,
// eller null om varan inte kunde läggas in (t.ex. vid olika mängdtyper) så att anroparen behåller den på listan.
export async function putAwayShoppingItem(
  householdId: string,
  name: string,
  options: PutAwayOptions,
  items: Item[],
  staples: Staple[],
): Promise<Item[] | null> {
  const { existing, staple } = getPutAwayOptions(name, items, [], staples);
  if (staple) return items;
  // En tidigare rad i samma omgång kan ha skapat varan med en annan mängdtyp.
  if (existing && existing.qty_type !== options.qtyType) return null;

  const expiresOn = options.expiresOn || null;
  const dateKind = expiresOn ? options.dateKind ?? null : null;
  // Samma vara kan redan ligga på flera rader med olika datum.
  const matchingCount = existing?.qty_type === 'count'
    ? items.find((item) => item.qty_type === 'count'
      && item.name === existing.name
      && item.place_id === existing.place_id
      && isAvailable(item)
      && (item.expires_on || null) === expiresOn
      && (item.date_kind ?? null) === dateKind)
    : undefined;
  if (matchingCount) {
    const update = { count: (matchingCount.count ?? 0) + (options.count ?? 1) };
    await updateItem(matchingCount.id, update);
    // Spegla ändringen lokalt så att nästa rad med samma vara räknar vidare.
    return items.map((item) => item.id === matchingCount.id
      ? { ...item, ...update }
      : item);
  }
  const { qtyType } = options;
  const created = await addItem({
    household_id: householdId,
    place_id: existing?.place_id ?? options.placeId,
    name: existing?.name ?? name,
    category: existing?.category ?? options.category,
    qty_type: qtyType,
    level: qtyType === 'level' ? options.level ?? 4 : null,
    count: qtyType === 'count' ? options.count ?? 1 : null,
    amount: qtyType === 'weight' ? options.amount ?? 500 : null,
    unit: qtyType === 'weight' ? options.unit ?? 'g' : null,
    expires_on: expiresOn,
    date_kind: dateKind,
    barcode: null,
  });
  return created ? [...items, created] : items;
}
