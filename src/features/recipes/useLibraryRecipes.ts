import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '../../lib/supabase';
import type { CandidateRecipe } from './libraryMatch';
import { useSavedRecipes } from './useSavedRecipes';
import type { ParsedIngredient } from './saved';
import { parseMacros } from './macros';

interface LibraryRecipeRow {
  id: string;
  slug: string;
  title: string;
  category: CandidateRecipe['category'];
  portions: number;
  minutes: number;
  health: string | null;
  tags: string[];
  diets: string[];
  ingredients_parsed: unknown;
  source: string;
  license: string | null;
  macros?: unknown;
}

type RecipeCandidate = CandidateRecipe & { steps?: string[] };

// Ingen ingrediens får försvinna ur allergikontrollen: felformade poster behålls med raw/text som namn
function parsedIngredients(value: unknown): ParsedIngredient[] {
  if (!Array.isArray(value)) return [];
  return value.map((ingredient): ParsedIngredient => {
    if (typeof ingredient === 'string') return { name: ingredient, amount: null, unit: null, raw: ingredient };
    if (!ingredient || typeof ingredient !== 'object') {
      const text = String(ingredient ?? '');
      return { name: text, amount: null, unit: null, raw: text };
    }
    const c = ingredient as Record<string, unknown>;
    const raw = typeof c.raw === 'string' ? c.raw : '';
    // Namn saknas: fall tillbaka på raw, annars hela posten som text
    const name = typeof c.name === 'string' && c.name ? c.name : raw || JSON.stringify(ingredient);
    return {
      name,
      amount: typeof c.amount === 'number' ? c.amount : null,
      unit: typeof c.unit === 'string' ? c.unit : null,
      raw: raw || name,
    };
  });
}

async function fetchLibraryRecipes(): Promise<LibraryRecipeRow[]> {
  const { data, error } = await supabase
    .from('library_recipes')
    // OBS driftsordning: macros kommer från migration 0039. Kör den innan denna kod driftsätts.
    .select('id, macros, slug, title, category, portions, minutes, health, tags, diets, ingredients_parsed, source, license')
    .range(0, 999);
  if (error) {
    // Saknad tabell (äldre databas) cachas som tomt; övriga fel kastas så react-query försöker igen
    if (error.code === '42P01' || error.code === 'PGRST205') return [];
    throw error;
  }
  return (data ?? []) as LibraryRecipeRow[];
}

// Hämtar hela raden (inkl. steg) för ett bibliotekrecept, används vid sparning
export async function fetchLibraryRecipeSteps(id: string): Promise<string[]> {
  const { data, error } = await supabase.from('library_recipes').select('steps').eq('id', id).single();
  if (error) throw error;
  return ((data as { steps: string[] | null } | null)?.steps) ?? [];
}

function savedCandidate(recipe: ReturnType<typeof useSavedRecipes>['recipes'][number]): RecipeCandidate {
  const ingredients = recipe.ingredients_parsed?.length
    ? recipe.ingredients_parsed
    : recipe.ingredients.map((raw) => ({ name: raw, amount: null, unit: null, raw }));
  return {
    id: recipe.id,
    source: 'saved',
    title: recipe.title,
    category: recipe.category,
    portions: recipe.portions,
    minutes: recipe.minutes,
    diets: [],
    tags: [],
    ingredients_parsed: ingredients,
    favorite: recipe.favorite,
    steps: recipe.steps,
  };
}

export function useLibraryRecipes(householdId: string | null) {
  const libraryQuery = useQuery({
    queryKey: ['libraryRecipes'],
    queryFn: fetchLibraryRecipes,
    staleTime: 60 * 60 * 1000,
  });
  const { recipes: savedRecipes, loading: savedLoading, error: savedError } = useSavedRecipes(householdId);
  const candidates = useMemo(() => [
    ...(libraryQuery.data ?? []).map((recipe): RecipeCandidate => ({
      id: recipe.id,
      source: 'library',
      title: recipe.title,
      category: recipe.category,
      portions: recipe.portions,
      minutes: recipe.minutes,
      diets: recipe.diets ?? [],
      tags: recipe.tags ?? [],
      ingredients_parsed: parsedIngredients(recipe.ingredients_parsed),
    })),
    ...savedRecipes.map(savedCandidate),
  ], [libraryQuery.data, savedRecipes]);

  // Nyttighetsnivå per biblioteksrecept (CandidateRecipe saknar health)
  const healthById = useMemo(() => new Map(
    (libraryQuery.data ?? []).map((recipe) => [recipe.id, recipe.health] as const),
  ), [libraryQuery.data]);

  // Makron per biblioteksrecept (CandidateRecipe saknar macros)
  // Sparade recept ingår också, så träffraderna kan visa deras makron
  const macrosById = useMemo(() => new Map([
    ...(libraryQuery.data ?? []).map((recipe) => [recipe.id, parseMacros(recipe.macros)] as const),
    ...savedRecipes.map((recipe) => [recipe.id, recipe.macros ?? null] as const),
  ]), [libraryQuery.data, savedRecipes]);

  return {
    candidates,
    macrosById,
    healthById,
    libraryFailed: libraryQuery.isError,
    loading: libraryQuery.isPending || savedLoading,
    error: savedError,
  };
}
