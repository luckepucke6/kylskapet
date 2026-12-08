import { supabase } from '../../lib/supabase';
import { capMealMissing } from './shoppingNames';
import type { Meal, MealPlanEntry, MealPlanEntryInput } from './types';

export async function fetchMealPlanEntries(
  householdId: string,
  startDay: string,
  endDay: string,
): Promise<MealPlanEntry[]> {
  const { data, error } = await supabase
    .from('meal_plan_entries')
    .select('*')
    .eq('household_id', householdId)
    .gte('day', startDay)
    .lte('day', endDay)
    .order('day')
    .order('position')
    .order('created_at');
  if (error) throw new Error('Kunde inte hämta matsedeln.');
  return data as MealPlanEntry[];
}

export async function addMealPlanEntry(
  householdId: string,
  input: MealPlanEntryInput,
): Promise<MealPlanEntry> {
  const { data, error } = await supabase
    .from('meal_plan_entries')
    .insert({
      household_id: householdId,
      day: input.day,
      meal: input.meal,
      title: input.title.trim(),
      // Alltid kapat till databasens gränser och utan tomma namn
      missing: capMealMissing(input.missing ?? []),
      saved_recipe_id: input.saved_recipe_id ?? null,
      note: input.note ?? null,
      position: input.position ?? 0,
    })
    .select('*')
    .single();
  if (error) throw new Error('Kunde inte lägga till rätten i matsedeln.');
  return data as MealPlanEntry;
}

export function addRecipeToMealPlan(
  householdId: string,
  input: { day: string; meal: Meal; title: string; missing: string[]; saved_recipe_id?: string },
): Promise<MealPlanEntry> {
  return addMealPlanEntry(householdId, input);
}

export async function updateMealPlanEntry(
  id: string,
  patch: Partial<Pick<MealPlanEntry, 'day' | 'meal' | 'title' | 'missing' | 'note' | 'position'>>,
): Promise<MealPlanEntry> {
  const { data, error } = await supabase
    .from('meal_plan_entries')
    .update(patch)
    .eq('id', id)
    .select('*')
    .single();
  if (error) throw new Error('Kunde inte ändra rätten i matsedeln.');
  return data as MealPlanEntry;
}

export async function moveMealPlanEntry(id: string, day: string): Promise<MealPlanEntry> {
  return updateMealPlanEntry(id, { day });
}

export async function deleteMealPlanEntry(id: string): Promise<void> {
  const { error } = await supabase.from('meal_plan_entries').delete().eq('id', id);
  if (error) throw new Error('Kunde inte ta bort rätten från matsedeln.');
}
