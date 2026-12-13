import { assessDate } from '../../lib/dateRules';
import { supabase } from '../../lib/supabase';
import { fetchItems, getPlaces } from '../inventory/api';
import { isAvailable } from '../inventory/availability';
import type { Item, PlaceKind } from '../inventory/types';
import type { ProfileOverride } from './profileOverride';
import type { ItemUsage, Recipe } from './usage';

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

export async function cookRecipe(usage: ItemUsage[]): Promise<Item[]> {
  const validUsage = usage.filter((entry) => {
    const value = 'steps' in entry ? entry.steps : 'count' in entry ? entry.count : entry.amount;
    return Number.isFinite(value) && value > 0;
  });
  if (!validUsage.length) {
    throw new Error('Inga varor att sänka');
  }

  const ids = [...new Set(validUsage.map(({ item_id }) => item_id))];
  const { data: currentItems, error: checkError } = await supabase
    .from('items')
    .select('id,name,category,expires_on,date_kind,place:places(kind)')
    .in('id', ids);
  if (checkError || !currentItems || currentItems.length !== ids.length) {
    throw new Error('Kunde inte kontrollera varorna inför lageravdraget.');
  }
  const now = new Date();
  for (const item of currentItems) {
    const place = Array.isArray(item.place) ? item.place[0] : item.place;
    if (!place) throw new Error('Kunde inte kontrollera varornas förvaring inför lageravdraget.');
    const assessment = assessDate({
      name: item.name, category: item.category, expiresOn: item.expires_on,
      placeKind: place.kind, dateKind: item.date_kind, now,
    });
    if (assessment.excludeFromSuggestions) {
      throw new Error(`${item.name}: ${assessment.label}. Ta bort varan från lageravdraget.`);
    }
  }

  const { data, error } = await supabase.rpc('apply_usage', { usage: validUsage });
  if (error) throw new Error('Kunde inte uppdatera lagret.');
  return (data ?? []) as Item[];
}
