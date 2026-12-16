import type { RankedRecipe } from '../libraryMatch';
import type { RecipeMacros } from '../macros';
import type { matchIngredients } from '../pantryMatch';
import type { SavedRecipe } from '../saved';
import type { Recipe } from '../usage';
import type { RecipeViewModel } from './types';

// AI-recept: varorna kommer från lagret (uses), resten står i missing
// candidatesPerUse (valfri): lagerförslag per vara. Har alla förslag needsReview är varan inte "hemma".
// Utan uppgift behålls tidigare beteende (have: true).
export function fromAiRecipe(
  recipe: Recipe,
  candidatesPerUse?: ReadonlyArray<ReadonlyArray<{ needsReview: boolean }> | undefined>,
): RecipeViewModel {
  return {
    id: recipe.title,
    source: 'ai',
    title: recipe.title,
    badge: 'AI-recept',
    portions: recipe.portions,
    minutes: recipe.minutes,
    category: recipe.category,
    ingredients: recipe.uses.map((use, index) => {
      const candidates = candidatesPerUse?.[index];
      const allNeedReview = Boolean(candidates?.length) && candidates!.every(({ needsReview }) => needsReview);
      return {
        text: use.amount_note ? `${use.name} · ${use.amount_note}` : use.name,
        have: !allNeedReview,
      };
    }),
    missing: recipe.missing,
    steps: recipe.steps,
    macros: recipe.macros ?? null,
  };
}

// Sparat recept. Har hemma/Saknas kommer från matchIngredients (pantryMatch.ts), som sidan redan kör.
// Utan matchning visas ingredienserna utan status.
export function fromSaved(
  recipe: SavedRecipe,
  matches?: ReturnType<typeof matchIngredients> | null,
): RecipeViewModel {
  const matched = matches && matches.length > 0;
  return {
    id: recipe.id,
    source: 'saved',
    title: recipe.title,
    badge: 'Sparat recept',
    portions: recipe.portions,
    minutes: recipe.minutes,
    category: recipe.category,
    ingredients: matched
      ? matches.map(({ ingredient, status }) => ({ text: ingredient.raw, have: status === 'have' }))
      : recipe.ingredients.map((text) => ({ text })),
    missing: matched ? matches.filter(({ status }) => status === 'missing').map(({ ingredient }) => ingredient.name) : [],
    steps: recipe.steps,
    macros: recipe.macros ?? null,
  };
}

// Biblioteksrecept. Poängen kommer från libraryMatch (score), stegen hämtas separat med fetchLibraryRecipeSteps.
export function fromLibrary(
  ranked: RankedRecipe,
  steps: string[],
  macros?: RecipeMacros | null,
): RecipeViewModel {
  const { recipe, score } = ranked;
  const missing = new Set(score.missing);
  const substituted = new Set(score.substitutions.map(({ from }) => from));
  return {
    id: recipe.id,
    source: 'library',
    title: recipe.title,
    badge: 'Biblioteksrecept',
    portions: recipe.portions,
    minutes: recipe.minutes,
    category: recipe.category,
    ingredients: recipe.ingredients_parsed.map(({ name, raw }) => ({
      text: raw || name,
      have: !missing.has(name),
      ...(substituted.has(name) ? { substituted: true } : {}),
    })),
    missing: score.missing,
    steps,
    macros: macros ?? null,
  };
}
