import { supabase } from '../../lib/supabase';
import { track } from '../../lib/track';

export interface ShoppingItem {
  id: string;
  household_id: string;
  name: string;
  item_id: string | null;
  source_recipe: string | null;
  done: boolean;
  created_at: string;
}

export interface AddShoppingItemOptions {
  itemId?: string;
  sourceRecipe?: string;
}

function normalizeName(name: string): string {
  return name.trim().normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('sv');
}

export async function fetchShoppingItems(householdId: string): Promise<ShoppingItem[]> {
  const { data, error } = await supabase
    .from('shopping_items')
    .select('*')
    .eq('household_id', householdId)
    .order('created_at', { ascending: false });
  if (error) throw new Error('Kunde inte hämta inköpslistan.');
  return data as ShoppingItem[];
}

export async function addShoppingItem(
  householdId: string,
  name: string,
  options: AddShoppingItemOptions = {},
): Promise<ShoppingItem> {
  const { data, error } = await supabase
    .from('shopping_items')
    .insert({
      household_id: householdId,
      name: name.trim(),
      item_id: options.itemId ?? null,
      source_recipe: options.sourceRecipe ?? null,
    })
    .select('*')
    .single();
  if (error) {
    throw Object.assign(new Error('Kunde inte lägga till varan på inköpslistan.'), { code: error.code });
  }
  track('shopping_added');
  return data as ShoppingItem;
}

export async function addMissingFromRecipe(
  householdId: string,
  names: string[],
  recipeTitle: string,
): Promise<ShoppingItem[]> {
  const { data: existing, error: fetchError } = await supabase
    .from('shopping_items')
    .select('name')
    .eq('household_id', householdId);
  if (fetchError) throw new Error('Kunde inte kontrollera inköpslistan.');

  const knownNames = new Set((existing ?? []).map(({ name }) => normalizeName(name)));
  const missingNames = names
    .map((name) => name.trim())
    .filter((name) => {
      const normalized = normalizeName(name);
      if (!normalized || knownNames.has(normalized)) return false;
      knownNames.add(normalized);
      return true;
    });
  if (!missingNames.length) return [];

  const { data, error } = await supabase
    .from('shopping_items')
    .insert(missingNames.map((name) => ({
      household_id: householdId,
      name,
      source_recipe: recipeTitle,
    })))
    .select('*');
  if (error) throw new Error('Kunde inte lägga till receptets varor på inköpslistan.');
  if (data?.length) track('shopping_added', undefined, { rows: data.length });
  return data as ShoppingItem[];
}

export async function toggleDone(id: string, done: boolean): Promise<ShoppingItem> {
  const { data, error } = await supabase
    .from('shopping_items')
    .update({ done })
    .eq('id', id)
    .select('*')
    .single();
  if (error) throw new Error('Kunde inte ändra varans status.');
  if (done) track('shopping_done');
  return data as ShoppingItem;
}

export async function removeItem(id: string): Promise<void> {
  const { error } = await supabase.from('shopping_items').delete().eq('id', id);
  if (error) throw new Error('Kunde inte ta bort varan från inköpslistan.');
}

export async function clearDone(householdId: string): Promise<void> {
  const { error } = await supabase
    .from('shopping_items')
    .delete()
    .eq('household_id', householdId)
    .eq('done', true);
  if (error) throw new Error('Kunde inte rensa avbockade varor.');
}
