// Ren logik för att matcha recept (bibliotek eller sparade) mot lagret. Inga nätverksanrop.
import { matchPantry, type PantryItem } from '../shopping/match';
import { checkProduct } from '../shopping/preferences';
import type { Staple } from '../inventory/types';
import { isAvailable } from '../inventory/availability';
import type { HouseholdSettings } from '../settings/types';
import type { RecipeCategory } from './api';
import type { ParsedIngredient } from './saved';
import { findSubstitute } from './substitutes';
import { allergyViolation, isAllergyLikeDiet, normText, recipeHasDiet } from './allergens';

// Trösklar som kan justeras
export const SUBSTITUTE_WEIGHT = 0.5; // utbyte räknas som halv träff
export const GOOD_COVERAGE = 0.75; // "tillräckligt bra" träff
export const DEFAULT_MIN_HITS = 3; // färre bra träffar än så => reserv till AI
export const DEFAULT_MAX_MISSING = 3;
export const DEFAULT_LIMIT = 10;

// Basvaror som alltid räknas som hemma
export const ALWAYS_HOME = ['salt', 'peppar', 'svartpeppar', 'vatten', 'kranvatten'];

export interface CandidateRecipe {
  id: string;
  source: 'library' | 'saved';
  title: string;
  category: RecipeCategory;
  portions: number;
  minutes: number;
  diets: string[];
  tags: string[];
  ingredients_parsed: ParsedIngredient[];
  favorite?: boolean; // sparade favoriter rankas högre
}

export interface Pantry {
  items: PantryItem[];
  staples: Staple[];
}

export type Profile = Pick<HouseholdSettings, 'allergies' | 'diets' | 'dislikes'>;

export interface RecipeScore {
  haveCount: number;
  placeCounts: Record<string, number>; // Träffar per place_id
  unplacedCount: number; // Basvaror och ingredienser i ALWAYS_HOME saknar plats
  substitutedCount: number;
  missing: string[];
  substitutions: { from: string; to: string }[];
  coverage: number; // 0-1
  blocked: boolean;
  blockReason?: string;
}

// Normaliserar kostnamn för jämförelse
const dietKey = (d: string) => normText(d).trim();
const isVegan = (d: string) => /vegan/.test(dietKey(d));
const isVegetarian = (d: string) => /vegetarisk|vegetarian/.test(dietKey(d)) && !isVegan(d);

// Bryter texten mot allergi/kost/ogillar? Allergier kontrolleras med receptregeln (allergens.ts) och
// okontrollerbar allergi blockerar. Kost och ogillar går via klientens checkProduct, där "unknown" får passera.
function violation(text: string, profile: Profile, opts: { strict?: boolean } = {}): string | null {
  // Allergier + allergiliknande kost (Glutenfri, Laktosfri ...) kontrolleras som allergier
  const allergyEntries = [...profile.allergies, ...profile.diets.filter(isAllergyLikeDiet)];
  const allergy = allergyViolation(text, allergyEntries, opts);
  if (allergy) return allergy;
  const res = checkProduct(
    { name: text, allergens: [], traces: [], ingredientsText: text, ingredientsKnown: true },
    // Allergier är redan kontrollerade ovan
    { allergies: [], diets: profile.diets.filter((d) => !isAllergyLikeDiet(d)), dislikes: profile.dislikes },
  );
  return res.status === 'warning' ? res.reasons[0] ?? 'Bryter mot profilen' : null;
}

// Receptnivå: kosten måste stå i biblioteksreceptets diets (Glutenfri, Vegetarisk ...), annars blockeras det.
// Sparade recept saknar ofta diets, där räcker ingrediens- och titelkontrollen.
function dietBlock(recipe: CandidateRecipe, profile: Profile): string | null {
  const hasInfo = recipe.diets.length > 0;
  for (const diet of profile.diets) {
    if (isAllergyLikeDiet(diet)) {
      if (recipe.source === 'library' && !recipeHasDiet(recipe.diets, diet)) return `Receptet är inte märkt ${diet}`;
    } else if (isVegan(diet)) {
      if (hasInfo && !recipe.diets.some(isVegan)) return `Receptet är inte märkt ${diet}`;
    } else if (isVegetarian(diet)) {
      if (hasInfo && !recipe.diets.some((d) => isVegan(d) || isVegetarian(d))) return `Receptet är inte märkt ${diet}`;
    }
  }
  return null;
}

const isAlwaysHome = (name: string) =>
  ALWAYS_HOME.includes(name.toLocaleLowerCase('sv').trim());

export function scoreRecipe(recipe: CandidateRecipe, pantry: Pantry, profile: Profile): RecipeScore {
  const ingredients = recipe.ingredients_parsed;
  const pantryNames = [
    ...pantry.items.filter((i) => isAvailable(i)).map((i) => i.name),
    ...pantry.staples.map((s) => s.name),
  ];
  const missing: string[] = [];
  const substitutions: { from: string; to: string }[] = [];
  const placeCounts: Record<string, number> = Object.create(null);
  let unplacedCount = 0;
  // Recept-nivå: kostmärkning och titel
  let blockReason: string | undefined = dietBlock(recipe, profile) ?? violation(recipe.title, profile) ?? undefined;

  for (const ing of ingredients) {
    // Allergen/kost i receptet blockerar oavsett lager
    // (namn + originaltext, inte steg)
    blockReason ??= violation(`${ing.name} ${ing.raw ?? ''}`, profile) ?? undefined;
    // Det som alltid finns hemma räknas utan plats även om det finns i lagret.
    if (isAlwaysHome(ing.name)) {
      unplacedCount++;
      continue;
    }
    const match = matchPantry(ing.name, pantry.items, pantry.staples);
    if (match) {
      if (match.type === 'staple') {
        unplacedCount++;
      } else {
        const placeId = match.item.place_id;
        placeCounts[placeId] = (placeCounts[placeId] ?? 0) + 1;
      }
      continue;
    }
    // Försök med utbyte, aldrig med något som bryter mot profilen
    const sub = findSubstitute(ing.name, pantryNames, {
      // strict: osäkra produkter (margarin) räknas som allergen vid utbyte
      isAllowed: (name) => violation(name, profile, { strict: true }) === null,
    });
    if (sub) substitutions.push({ from: ing.name, to: sub });
    else missing.push(ing.name);
  }

  const total = ingredients.length;
  const have = Object.values(placeCounts).reduce((sum, count) => sum + count, unplacedCount);
  const coverage = total ? (have + substitutions.length * SUBSTITUTE_WEIGHT) / total : 0;
  return {
    haveCount: have,
    placeCounts,
    unplacedCount,
    substitutedCount: substitutions.length,
    missing,
    substitutions,
    coverage,
    blocked: blockReason !== undefined,
    blockReason,
  };
}

export interface RankedRecipe {
  recipe: CandidateRecipe;
  score: RecipeScore;
}

export interface RankOptions {
  category?: RecipeCategory;
  maxMissing?: number;
  limit?: number;
  useAll?: boolean; // true: ta med alla (även med många saknade), bara blockerade sållas bort
}

// Rangordnar: täckning (fallande), färre saknade, sparat/favorit före bibliotek
export function rankRecipes(
  candidates: CandidateRecipe[],
  pantry: Pantry,
  profile: Profile,
  opts: RankOptions = {},
): RankedRecipe[] {
  const maxMissing = opts.maxMissing ?? DEFAULT_MAX_MISSING;
  const rank = (r: CandidateRecipe) => (r.source === 'saved' ? (r.favorite ? 2 : 1) : 0);
  return candidates
    .filter((r) => !opts.category || r.category === opts.category)
    .filter((r) => r.ingredients_parsed.length > 0)
    .map((recipe) => ({ recipe, score: scoreRecipe(recipe, pantry, profile) }))
    .filter(({ score }) => !score.blocked && (opts.useAll || score.missing.length <= maxMissing))
    .sort((a, b) =>
      b.score.coverage - a.score.coverage
      || a.score.missing.length - b.score.missing.length
      || rank(b.recipe) - rank(a.recipe))
    .slice(0, opts.limit ?? DEFAULT_LIMIT);
}

export interface FallbackOptions {
  minHits?: number;
  maxMissing?: number;
}

// Sant om för få träffar är tillräckligt bra, då bör AI (Haiku) användas som reserv
export function shouldFallbackToAI(ranked: RankedRecipe[], opts: FallbackOptions = {}): boolean {
  const maxMissing = opts.maxMissing ?? DEFAULT_MAX_MISSING;
  const good = ranked.filter(
    ({ score }) => score.coverage >= GOOD_COVERAGE && score.missing.length <= maxMissing,
  );
  return good.length < (opts.minHits ?? DEFAULT_MIN_HITS);
}
