import { validateItemTimes } from '../../lib/dateRules';
import { supabase } from '../../lib/supabase';
import type { DateKind, Item, ItemInput, ItemMemory, ItemTimes, ItemUpdate, Place, Staple } from './types';

export type ItemWithSearchTerms = Item & { search_terms?: string[] | null };
type ItemInputWithSearchTerms = ItemInput & { search_terms?: string[] | null };
type ItemUpdateWithSearchTerms = ItemUpdate & { search_terms?: string[] | null };

// Rensar search_terms till bara strängar vid läsning
function cleanTerms<T extends { search_terms?: unknown }>(row: T): T {
  if (!Array.isArray(row.search_terms)) return row;
  return { ...row, search_terms: row.search_terms.filter((x): x is string => typeof x === 'string') };
}

const defaultPlaces = [
  { name: 'Kyl', kind: 'fridge', sort_order: 0 },
  { name: 'Frys', kind: 'freezer', sort_order: 1 },
  { name: 'Skafferi', kind: 'pantry', sort_order: 2 },
] as const;

const placeRequests = new Map<string, Promise<Place[]>>();

export async function fetchPlaces(
  householdId: string,
  { hideEmptySpice = false } = {},
): Promise<Place[]> {
  const { data, error } = await supabase
    .from('places')
    .select('*, items(id)')
    .eq('household_id', householdId)
    .order('sort_order')
    .order('name')
    .limit(1, { referencedTable: 'items' });
  if (error) throw new Error('Kunde inte hämta platserna.');
  if (data.length) {
    const rows = data as (Place & { items: { id: string }[] })[];
    const visible = rows.filter(({ kind, items }) =>
      !hideEmptySpice || kind !== 'spice' || items.length > 0,
    );
    // Behåll ett platsval om hushållet bara har tomma kryddplatser.
    return (visible.length ? visible : rows.slice(0, 1)).map(({ items, ...place }) => place);
  }

  const { data: created, error: createError } = await supabase
    .from('places')
    .insert(defaultPlaces.map((place) => ({ ...place, household_id: householdId })))
    .select('*')
    .order('sort_order');
  if (createError) throw new Error('Kunde inte skapa standardplatserna.');
  return created as Place[];
}

export function getPlaces(householdId: string): Promise<Place[]> {
  const existing = placeRequests.get(householdId);
  if (existing) return existing;
  const request = fetchPlaces(householdId, { hideEmptySpice: true })
    .finally(() => placeRequests.delete(householdId));
  placeRequests.set(householdId, request);
  return request;
}

export async function fetchItems(householdId: string): Promise<ItemWithSearchTerms[]> {
  const { data, error } = await supabase
    .from('items')
    .select('*')
    .eq('household_id', householdId)
    .order('name');
  if (error) throw new Error('Kunde inte hämta varorna.');
  return (data as ItemWithSearchTerms[]).map(cleanTerms);
}

export async function fetchStaples(householdId: string): Promise<Staple[]> {
  const { data, error } = await supabase
    .from('staples')
    .select('*')
    .eq('household_id', householdId)
    .order('name');
  if (error) throw new Error('Kunde inte hämta grundvarorna.');
  return data as Staple[];
}

export async function addItem(input: ItemInputWithSearchTerms): Promise<ItemWithSearchTerms> {
  const timeError = validateItemTimes(input, new Date());
  if (timeError) throw new Error(timeError);
  const { data, error } = await supabase.from('items').insert(input).select('*').single();
  if (error?.code === '22023') throw new Error(error.message);
  if (error) throw new Error('Kunde inte lägga till varan.');
  return cleanTerms(data as ItemWithSearchTerms);
}

export async function updateItem(id: string, input: ItemUpdateWithSearchTerms): Promise<ItemWithSearchTerms> {
  const { cooked_at, chilled_at, reminder_on } = input;
  const times = [cooked_at, chilled_at, reminder_on];
  if (times.some((time) => time !== undefined)) {
    let current: ItemTimes = {};
    if (times.includes(undefined)) {
      // Validera en deluppdatering tillsammans med tiderna som lämnas kvar.
      const { data, error } = await supabase
        .from('items')
        .select('cooked_at, chilled_at, reminder_on')
        .eq('id', id)
        .single();
      if (error) throw new Error('Kunde inte hämta varans tider.');
      current = data;
    }
    const timeError = validateItemTimes({
      cooked_at: cooked_at === undefined ? current.cooked_at : cooked_at,
      chilled_at: chilled_at === undefined ? current.chilled_at : chilled_at,
      reminder_on: reminder_on === undefined ? current.reminder_on : reminder_on,
    }, new Date());
    if (timeError) throw new Error(timeError);
  }
  const { data, error } = await supabase
    .from('items')
    .update(input)
    .eq('id', id)
    .select('*')
    .single();
  if (error?.code === '22023') throw new Error(error.message);
  if (error) throw new Error('Kunde inte spara ändringarna.');
  return cleanTerms(data as ItemWithSearchTerms);
}

// Sparar datum och datumtyp via RPC:n som bekräftar märkningen (vanlig uppdatering nollar typen).
export async function updateItemDate(id: string, expiresOn: string, dateKind: DateKind | null): Promise<ItemWithSearchTerms> {
  // RPC:n skriver över alla fält, så de hämtas färska från raden först.
  const { data: row, error: readError } = await supabase.from('items').select('*').eq('id', id).single();
  if (readError) throw new Error('Kunde inte spara ändringarna.');
  const current = row as Item;
  const { data, error } = await supabase.rpc('update_item_with_date_kind', {
    item_id: id,
    // Tider, tillagad-flagga och sökord utelämnas så att de lämnas orörda.
    item_input: {
      place_id: current.place_id,
      name: current.name,
      category: current.category,
      qty_type: current.qty_type,
      level: current.level,
      count: current.count,
      amount: current.amount,
      unit: current.unit,
      barcode: current.barcode,
      image_url: current.image_url,
      nutrition: current.nutrition,
      expires_on: expiresOn,
      date_kind: dateKind,
    },
  }).single();
  if (error) throw new Error(error.code === '22023' ? error.message : 'Kunde inte spara ändringarna.');
  return cleanTerms(data as ItemWithSearchTerms);
}

export async function deleteItem(id: string): Promise<void> {
  const { error } = await supabase.from('items').delete().eq('id', id);
  if (error) throw new Error('Kunde inte ta bort varan.');
}

export async function addStaple(householdId: string, name: string): Promise<Staple> {
  const { data, error } = await supabase
    .from('staples')
    .insert({ household_id: householdId, name })
    .select('*')
    .single();
  // 23505 = namnet finns redan i hushållet
  if (error?.code === '23505') throw new Error(`${name} finns redan bland grundvarorna.`);
  if (error) throw new Error('Kunde inte lägga till grundvaran.');
  return data as Staple;
}

export async function deleteStaple(id: string): Promise<void> {
  const { error } = await supabase.from('staples').delete().eq('id', id);
  if (error) throw new Error('Kunde inte ta bort grundvaran.');
}

export { normalizeItemName } from './itemMemory';

// Hämtar varuminnet i sidor om 1000 (API-gränsen) med stabil ordning.
// OBS: listan trunkeras efter 50 sidor (50 000 poster).
export async function fetchItemMemory(householdId: string): Promise<ItemMemory[]> {
  const all: ItemMemory[] = [];
  for (let page = 0; page < 50; page += 1) {
    const { data, error } = await supabase
      .from('item_memory')
      .select('household_id, name_norm, category, place_id, qty_type, updated_at')
      .eq('household_id', householdId)
      .order('name_norm')
      .range(page * 1000, page * 1000 + 999);
    if (error) throw new Error('Kunde inte hämta varuminnet.');
    const rows = (data ?? []) as ItemMemory[];
    all.push(...rows);
    if (rows.length < 1000) break;
  }
  return all;
}
