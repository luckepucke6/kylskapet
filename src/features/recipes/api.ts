import { assessDate } from '../../lib/dateRules';
import { supabase } from '../../lib/supabase';
import { fetchItems, getPlaces } from '../inventory/api';
import { isAvailable } from '../inventory/availability';
import type { Item, PlaceKind } from '../inventory/types';
import type { ProfileOverride } from './profileOverride';
import { hasSufficientStock, mergeUsage, usageValue, type ItemUsage, type Recipe } from './usage';

interface RecipesResponse {
  recipes: Recipe[];
}

const dateCheckMessage = 'Några varor behöver kontroll av märkningen innan de kan användas i recept';

export type RecipeCategory = 'breakfast' | 'lunch' | 'dinner' | 'snack' | 'lunchbox' | 'dessert';
export type HealthLevel = 'any' | 'healthy' | 'balanced' | 'indulgent';

export interface RecipeOptions {
  category: RecipeCategory | 'any';
  portions: number;
  maxMissing: number;
  count: number;
  healthLevel: HealthLevel;
  mustUse?: string[];
  // "Allt jag har hemma": ingen must_use skickas
  useAll?: boolean;
  // Bara när sökningens profil skiljer sig från hushållets
  profileOverride?: ProfileOverride;
}

function functionErrorStatus(error: unknown): number | undefined {
  if (!error || typeof error !== 'object') return undefined;
  const context = 'context' in error ? error.context : undefined;
  if (context instanceof Response) return context.status;
  if (context && typeof context === 'object' && 'status' in context && typeof context.status === 'number') {
    return context.status;
  }
  return 'status' in error && typeof error.status === 'number' ? error.status : undefined;
}

export function filterRecipeItems(
  items: Item[],
  placeKinds: ReadonlyMap<string, PlaceKind>,
  now: Date = new Date(),
): Item[] {
  return items.filter((item) => !assessDate({
    name: item.name, category: item.category, expiresOn: item.expires_on,
    placeKind: placeKinds.get(item.place_id), dateKind: item.date_kind, now,
  }).excludeFromSuggestions);
}

export async function fetchRecipes(options: RecipeOptions, householdId?: string): Promise<Recipe[]> {
  let allowedIds: Set<string> | undefined;
  let mustUse = options.mustUse;
  if (householdId) {
    const [items, places] = await Promise.all([fetchItems(householdId), getPlaces(householdId)]);
    const placeKinds = new Map(places.map((place) => [place.id, place.kind]));
    const inStock = items.filter((item) => isAvailable(item) && placeKinds.has(item.place_id));
    if (inStock.length === 0) throw new Error('Lägg till några varor först');
    const eligible = filterRecipeItems(inStock, placeKinds);
    if (eligible.length === 0) throw new Error(dateCheckMessage);
    allowedIds = new Set(eligible.map((item) => item.id));
    const allowedNames = new Set(eligible.map((item) => item.name.trim().toLocaleLowerCase('sv-SE')));
    mustUse = mustUse?.filter((name) => allowedNames.has(name.trim().toLocaleLowerCase('sv-SE')));
  }

  const { data, error } = await supabase.functions.invoke<RecipesResponse>('recipes', {
    body: {
      category: options.category,
      portions: options.portions,
      max_missing: options.maxMissing,
      count: options.count,
      health_level: options.healthLevel,
      ...(options.useAll
        ? { use_all: true }
        : mustUse?.length ? { must_use: mustUse.slice(0, 20) } : {}),
      ...(options.profileOverride ? { profile_override: options.profileOverride } : {}),
    },
  });
  if (error) {
    const status = functionErrorStatus(error);
    if (status === 429) throw new Error('För många förfrågningar, försök igen om en stund');
    if (status === 422) {
      if (error.context instanceof Response) {
        const body = await error.context.json().catch(() => null);
        if (body?.code === 'DATE_CHECK_REQUIRED') throw new Error(dateCheckMessage);
      }
      throw new Error('Lägg till några varor först');
    }
    throw new Error('Kunde inte hämta recept');
  }
  if (!data || !Array.isArray(data.recipes)) throw new Error('Kunde inte hämta recept');
  // Servern läser hela lagret. Visa bara recept vars lagervaror är tillåtna.
  return allowedIds
    ? data.recipes.filter((recipe) => recipe.uses.every((use) => allowedIds.has(use.item_id)))
    : data.recipes;
}

export type UsageSnapshot = Record<string, { updated_at: string }>;

export class StaleUsageError extends Error {
  constructor(public readonly ids: string[]) {
    super('En eller flera förpackningar har ändrats eller kan inte längre användas. Välj förpackning igen.');
    this.name = 'StaleUsageError';
  }
}

export class InsufficientUsageError extends Error {
  constructor(public readonly ids: string[]) {
    super('Räcker inte, välj annan förpackning eller minska avdraget');
    this.name = 'InsufficientUsageError';
  }
}

export async function cookRecipe(usage: ItemUsage[], expected?: UsageSnapshot): Promise<Item[]> {
  if (!usage.length) throw new Error('Inga varor att sänka');

  const ids = [...new Set(usage.map(({ item_id }) => item_id))];
  const { data: currentItems, error: checkError } = await supabase
    .from('items')
    .select('id,name,category,expires_on,date_kind,updated_at,qty_type,level,count,amount,unit,place:places(kind)')
    .in('id', ids);
  if (checkError || !currentItems) {
    throw new Error('Kunde inte kontrollera varorna inför lageravdraget.');
  }

  const byId = new Map(currentItems.map((item) => [item.id, item]));
  const now = new Date();
  const staleIds = ids.filter((id) => {
    const item = byId.get(id);
    if (!item || (expected && expected[id]?.updated_at !== item.updated_at)) return true;

    const place = Array.isArray(item.place) ? item.place[0] : item.place;
    const { daysLeft, excludeFromSuggestions } = assessDate({
      name: item.name, category: item.category, expiresOn: item.expires_on,
      placeKind: place?.kind, dateKind: item.date_kind, now,
    });
    return excludeFromSuggestions || !place
      || (daysLeft !== null && daysLeft < 0 && item.date_kind !== 'best_before');
  });
  if (staleIds.length) throw new StaleUsageError(staleIds);

  // Kontrollera mängdtypen på varje rad innan värden för samma id läggs ihop.
  const invalidIds = new Set(usage.flatMap((entry) => {
    const item = byId.get(entry.item_id)!;
    const value = usageValue(entry);
    const sameType = item.qty_type === 'level' ? 'steps' in entry
      : item.qty_type === 'count' ? 'count' in entry
        : 'amount' in entry && item.unit !== null;
    return sameType && Number.isFinite(value) && value > 0 ? [] : [entry.item_id];
  }));
  if (invalidIds.size) throw new InsufficientUsageError([...invalidIds]);

  // En stabil sortering behåller ordningen för avdrag på samma vara före summeringen.
  const sortedUsage = [...usage].sort((left, right) => (
    left.item_id < right.item_id ? -1 : left.item_id > right.item_id ? 1 : 0
  ));
  const merged = mergeUsage(sortedUsage);
  const insufficientIds = merged.filter((entry) => !hasSufficientStock(byId.get(entry.item_id)!, entry))
    .map(({ item_id }) => item_id);
  if (insufficientIds.length) throw new InsufficientUsageError(insufficientIds);

  // RPC:n kontrollerar den omlästa versionen och lagersaldot under radlåset.
  const guardedUsage = merged.map((entry) => ({
    ...entry,
    expected_updated_at: byId.get(entry.item_id)!.updated_at,
    strict: true,
  }));

  // PostgREST gör inga omförsök för skrivande RPC-anrop med POST.
  const uncertainUsageMessage = 'Oklart om lagret uppdaterades. Kontrollera lagret innan du försöker igen.';
  let result;
  try {
    result = await supabase.rpc('apply_usage', { usage: guardedUsage });
  } catch {
    // Lagret kan ha uppdaterats även om anropet kastade ett fel.
    throw new Error(uncertainUsageMessage);
  }
  const { data, error, status } = result;
  if (error) {
    if (error.code === '40001') throw new StaleUsageError(ids);
    if (error.code === '22003') throw new InsufficientUsageError(ids);
    // Ett nätfel kan också returneras som ett error-objekt.
    const hasServerCode = typeof error.code === 'string' && /^(?:[0-9A-Z]{5}|PGRST[0-9]{3})$/.test(error.code);
    if (hasServerCode && status >= 400 && status < 600) {
      throw new Error('Avdraget gick inte igenom. Lagret är oförändrat.');
    }
    throw new Error(uncertainUsageMessage);
  }
  if (!Array.isArray(data) || data.length !== ids.length
    || !ids.every((id) => data.some((item) => item?.id === id))) {
    throw new Error(uncertainUsageMessage);
  }
  return data as Item[];
}
