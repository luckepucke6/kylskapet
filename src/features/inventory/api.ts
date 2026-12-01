import { supabase } from '../../lib/supabase';
import type { Item, ItemInput, ItemUpdate, Place, Staple } from './types';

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
  { name: 'Kryddor', kind: 'spice', sort_order: 3 },
] as const;

const placeRequests = new Map<string, Promise<Place[]>>();

export async function fetchPlaces(householdId: string): Promise<Place[]> {
  const { data, error } = await supabase
    .from('places')
    .select('*')
    .eq('household_id', householdId)
    .order('sort_order')
    .order('name');
  if (error) throw new Error('Kunde inte hämta platserna.');
  if (data.length) return data as Place[];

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
  const request = fetchPlaces(householdId).finally(() => placeRequests.delete(householdId));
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
  const { data, error } = await supabase.from('items').insert(input).select('*').single();
  if (error) throw new Error('Kunde inte lägga till varan.');
  return cleanTerms(data as ItemWithSearchTerms);
}

export async function updateItem(id: string, input: ItemUpdateWithSearchTerms): Promise<ItemWithSearchTerms> {
  const { data, error } = await supabase
    .from('items')
    .update(input)
    .eq('id', id)
    .select('*')
    .single();
  if (error) throw new Error('Kunde inte spara ändringarna.');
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
  if (error) throw new Error('Kunde inte lägga till grundvaran.');
  return data as Staple;
}

export async function deleteStaple(id: string): Promise<void> {
  const { error } = await supabase.from('staples').delete().eq('id', id);
  if (error) throw new Error('Kunde inte ta bort grundvaran.');
}
