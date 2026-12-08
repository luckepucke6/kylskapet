import { supabase } from '../../lib/supabase';
import type { Item } from '../inventory/types';
import type { ProfileOverride } from './profileOverride';
import type { ItemUsage, Recipe } from './usage';

interface RecipesResponse {
  recipes: Recipe[];
}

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

export async function fetchRecipes(options: RecipeOptions): Promise<Recipe[]> {
  const { data, error } = await supabase.functions.invoke<RecipesResponse>('recipes', {
    body: {
      category: options.category,
      portions: options.portions,
      max_missing: options.maxMissing,
      count: options.count,
      health_level: options.healthLevel,
      ...(options.useAll
        ? { use_all: true }
        : options.mustUse?.length ? { must_use: options.mustUse.slice(0, 20) } : {}),
      ...(options.profileOverride ? { profile_override: options.profileOverride } : {}),
    },
  });
  if (error) {
    const status = functionErrorStatus(error);
    if (status === 429) throw new Error('För många förfrågningar, försök igen om en stund');
    if (status === 422) throw new Error('Lägg till några varor först');
    throw new Error('Kunde inte hämta recept');
  }
  if (!data || !Array.isArray(data.recipes)) throw new Error('Kunde inte hämta recept');
  return data.recipes;
}

export async function cookRecipe(usage: ItemUsage[]): Promise<Item[]> {
  const validUsage = usage.filter((entry) => {
    const value = 'steps' in entry ? entry.steps : 'count' in entry ? entry.count : entry.amount;
    return Number.isFinite(value) && value > 0;
  });
  if (!validUsage.length) {
    throw new Error('Inga varor att sänka');
  }
  const { data, error } = await supabase.rpc('apply_usage', { usage: validUsage });
  if (error) throw new Error('Kunde inte uppdatera lagret.');
  return (data ?? []) as Item[];
}
