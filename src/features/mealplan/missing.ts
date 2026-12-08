import type { Item, Staple } from '../inventory/types';
import type { SavedRecipe } from '../recipes/saved';
import { matchIngredients } from '../recipes/pantryMatch';
import { matchPantry } from '../shopping/match';
import type { MealPlanEntry } from './types';

// Använder ingredients_parsed bara om dess raw-rader stämmer med ingredients (efter trim, utan tomma)
export function parsedMatchesIngredients(recipe: SavedRecipe): boolean {
  const parsed = recipe.ingredients_parsed;
  if (!parsed?.length) return false;
  const raws = parsed.map(({ raw }) => raw.trim()).filter(Boolean);
  const lines = recipe.ingredients.map((line) => line.trim()).filter(Boolean);
  return raws.length === lines.length && raws.every((raw, index) => raw === lines[index]);
}

// Resultat för en post: saknade varor, eller undetermined när inget går att avgöra
export interface EntryMissing {
  missing: string[];
  undetermined: boolean;
}

// Vad saknas för en post? AI-recept har redan sin lista i entry.missing.
// Favoriter jämförs mot lagret: först ingredients_parsed, annars receptets ingredienstext rad för rad.
export function missingIngredientsForEntry(
  entry: Pick<MealPlanEntry, 'saved_recipe_id'>,
  recipes: SavedRecipe[],
  items: Item[],
  staples: Staple[],
): EntryMissing {
  if (!entry.saved_recipe_id) return { missing: [], undetermined: false };
  const recipe = recipes.find(({ id }) => id === entry.saved_recipe_id);
  if (!recipe) return { missing: [], undetermined: true };
  if (parsedMatchesIngredients(recipe)) {
    const missing = matchIngredients(recipe.ingredients_parsed ?? [], items, staples)
      .filter(({ status }) => status === 'missing')
      .map(({ ingredient }) => ingredient.raw);
    return { missing, undetermined: false };
  }
  // Reserv: ingredienstexten (ingredients_parsed saknas eller är inte i takt med texten)
  const lines = recipe.ingredients.map((line) => line.trim()).filter(Boolean);
  if (!lines.length) return { missing: [], undetermined: true };
  return { missing: lines.filter((line) => !matchPantry(line, items, staples)), undetermined: false };
}
