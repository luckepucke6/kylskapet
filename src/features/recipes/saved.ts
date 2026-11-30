import { supabase } from '../../lib/supabase';
import type { RecipeCategory } from './api';
import type { Recipe } from './usage';

export type { RecipeCategory } from './api';

export type SavedRecipeSource = 'manual' | 'link' | 'photo' | 'ai';

export interface SavedRecipe {
  id: string;
  household_id: string;
  title: string;
  category: RecipeCategory;
  portions: number;
  minutes: number;
  ingredients: string[];
  steps: string[];
  source: SavedRecipeSource;
  source_url: string | null;
  favorite: boolean;
  created_at: string;
  updated_at: string;
}

export type SavedRecipeInput = Omit<
  SavedRecipe,
  'id' | 'created_at' | 'updated_at'
>;

export async function fetchSavedRecipes(householdId: string): Promise<SavedRecipe[]> {
  const { data, error } = await supabase
    .from('saved_recipes')
    .select('*')
    .eq('household_id', householdId)
    .order('favorite', { ascending: false })
    .order('title');
  if (error) throw new Error('Kunde inte hämta dina recept.');
  return data as SavedRecipe[];
}

export async function addSavedRecipe(input: SavedRecipeInput): Promise<SavedRecipe> {
  const { data, error } = await supabase
    .from('saved_recipes')
    .insert(input)
    .select('*')
    .single();
  if (error) throw new Error('Kunde inte lägga till receptet.');
  return data as SavedRecipe;
}

export async function updateSavedRecipe(
  id: string,
  patch: Partial<Omit<SavedRecipeInput, 'household_id'>>,
): Promise<SavedRecipe> {
  const { data, error } = await supabase
    .from('saved_recipes')
    .update(patch)
    .eq('id', id)
    .select('*')
    .single();
  if (error) throw new Error('Kunde inte spara ändringarna.');
  return data as SavedRecipe;
}

export async function deleteSavedRecipe(id: string): Promise<void> {
  const { error } = await supabase.from('saved_recipes').delete().eq('id', id);
  if (error) throw new Error('Kunde inte ta bort receptet.');
}

export function recipeToSaved(recipe: Recipe, householdId: string): SavedRecipeInput {
  // Behåll AI-förslagets ordning och komplettera använda varor med det som saknas.
  const ingredients = [
    ...recipe.uses.map(({ name, amount_note }) => (
      amount_note.trim() ? `${name} – ${amount_note.trim()}` : name
    )),
    ...recipe.missing,
  ];
  return {
    household_id: householdId,
    title: recipe.title,
    category: recipe.category,
    portions: recipe.portions,
    minutes: recipe.minutes,
    ingredients,
    steps: recipe.steps,
    source: 'ai',
    source_url: null,
    favorite: true,
  };
}
