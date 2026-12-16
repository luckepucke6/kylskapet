import { supabase } from '../../lib/supabase';
import type { RecipeCategory } from './api';
import { ingredientFromLine, type Recipe } from './usage';
import { parseMacros, type RecipeMacros } from './macros';

export type { RecipeCategory } from './api';

export type SavedRecipeSource = 'manual' | 'link' | 'photo' | 'ai';

export interface ParsedIngredient {
  name: string;
  amount: number | null;
  unit: string | null;
  raw: string;
}

export interface SavedRecipe {
  id: string;
  household_id: string;
  title: string;
  category: RecipeCategory;
  portions: number;
  minutes: number;
  ingredients: string[];
  ingredients_parsed?: ParsedIngredient[] | null;
  steps: string[];
  // Uppskattade makron per portion. Kräver migration 0039 (kolumnen macros).
  macros?: RecipeMacros | null;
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

function readParsedIngredients(value: unknown): ParsedIngredient[] | null {
  if (!Array.isArray(value) || value.length > 100) return null;
  const parsed: ParsedIngredient[] = [];
  for (const ingredient of value) {
    if (!ingredient || typeof ingredient !== 'object' || Array.isArray(ingredient)) return null;
    const candidate = ingredient as Record<string, unknown>;
    const fields = Object.keys(candidate);
    if (
      fields.length !== 4
      || !fields.includes('name')
      || !fields.includes('amount')
      || !fields.includes('unit')
      || !fields.includes('raw')
      || typeof candidate.name !== 'string'
      || (candidate.amount !== null
        && (typeof candidate.amount !== 'number' || !Number.isFinite(candidate.amount)))
      || (candidate.unit !== null && typeof candidate.unit !== 'string')
      || typeof candidate.raw !== 'string'
    ) return null;
    parsed.push({
      // Kapar till serverns gränser i stället för att förkasta hela listan
      name: candidate.name.slice(0, 300),
      amount: candidate.amount,
      unit: typeof candidate.unit === 'string' ? candidate.unit.slice(0, 40) : null,
      raw: candidate.raw.slice(0, 300),
    });
  }
  return parsed;
}

export async function fetchSavedRecipes(householdId: string): Promise<SavedRecipe[]> {
  const { data, error } = await supabase
    .from('saved_recipes')
    // OBS driftsordning: kolumnen macros kommer från migration 0039. Kör den innan denna kod driftsätts.
    .select('*')
    .eq('household_id', householdId)
    .order('favorite', { ascending: false })
    .order('title');
  if (error) throw new Error('Kunde inte hämta dina recept.');
  return data.map((recipe) => ({
    ...recipe,
    ingredients_parsed: readParsedIngredients(recipe.ingredients_parsed),
    macros: parseMacros((recipe as { macros?: unknown }).macros),
  })) as SavedRecipe[];
}

export async function addSavedRecipe(input: SavedRecipeInput): Promise<SavedRecipe> {
  const { data, error } = await supabase
    .from('saved_recipes')
    .insert(input)
    .select('*')
    .single();
  if (error) throw new Error('Kunde inte lägga till receptet.');
  return {
    ...data,
    ingredients_parsed: readParsedIngredients(data.ingredients_parsed),
    macros: parseMacros((data as { macros?: unknown }).macros),
  } as SavedRecipe;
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
  return {
    ...data,
    ingredients_parsed: readParsedIngredients(data.ingredients_parsed),
    macros: parseMacros((data as { macros?: unknown }).macros),
  } as SavedRecipe;
}

export async function deleteSavedRecipe(id: string): Promise<void> {
  const { error } = await supabase.from('saved_recipes').delete().eq('id', id);
  if (error) throw new Error('Kunde inte ta bort receptet.');
}

export function recipeToSaved(recipe: Recipe, householdId: string): SavedRecipeInput {
  // Behåll AI-förslagets ordning och spara namnet separat för lagermatchningen.
  const ingredientsParsed: ParsedIngredient[] = [
    ...recipe.uses.map(({ name, amount_note }) => {
      const note = amount_note.trim();
      return { name, amount: null, unit: null, raw: note ? `${name} – ${note}` : name };
    }),
    ...recipe.missing.map(ingredientFromLine),
  ];
  return {
    household_id: householdId,
    title: recipe.title,
    category: recipe.category,
    portions: recipe.portions,
    minutes: recipe.minutes,
    ingredients: ingredientsParsed.map(({ raw }) => raw),
    ingredients_parsed: ingredientsParsed,
    steps: recipe.steps,
    macros: recipe.macros ?? null,
    source: 'ai',
    source_url: null,
    favorite: true,
  };
}

// Recept som läses in från länk eller bild (ännu ej sparat).
export interface ImportedRecipe {
  title: string;
  category: RecipeCategory;
  portions: number;
  minutes: number;
  ingredients: string[];
  ingredients_parsed?: ParsedIngredient[] | null;
  steps: string[];
  macros?: RecipeMacros | null;
}

const MAX_IMAGE_SIDE = 1600;
const MAX_IMAGE_BYTES = 3 * 1024 * 1024;
const IMAGE_ERROR = 'Kunde inte läsa bilden.';

// Läser felmeddelandet från Edge Function-svaret, annars svenskt reservmeddelande.
async function importErrorMessage(error: unknown): Promise<string> {
  const fallback = 'Kunde inte läsa receptet.';
  const context = error && typeof error === 'object' && 'context' in error ? error.context : undefined;
  if (context instanceof Response) {
    try {
      const body = (await context.json()) as { error?: unknown };
      if (typeof body.error === 'string' && body.error) return body.error;
    } catch {
      // Svaret var inte JSON, använd reservmeddelandet.
    }
  }
  return fallback;
}

// Skalar ner bilden, gör JPEG och returnerar base64 utan data:-prefix.
async function imageToBase64(file: File): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error(IMAGE_ERROR));
      el.src = url;
    });
    const scale = Math.min(1, MAX_IMAGE_SIDE / Math.max(img.naturalWidth, img.naturalHeight));
    const width = Math.max(1, Math.round(img.naturalWidth * scale));
    const height = Math.max(1, Math.round(img.naturalHeight * scale));
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext('2d');
    if (!context) throw new Error(IMAGE_ERROR);
    context.drawImage(img, 0, 0, width, height);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.8));
    if (!blob) throw new Error(IMAGE_ERROR);
    if (blob.size > MAX_IMAGE_BYTES) throw new Error('Bilden är för stor. Prova en mindre bild.');
    const bytes = new Uint8Array(await blob.arrayBuffer());
    let binary = '';
    for (let i = 0; i < bytes.length; i += 0x8000) {
      binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
    }
    return btoa(binary);
  } finally {
    URL.revokeObjectURL(url);
  }
}

// Hämtar ett recept från en länk eller en bild via Edge Function recipe-import.
export async function importRecipe(
  input: { url: string } | { file: File } | { text: string },
): Promise<ImportedRecipe> {
  const body = 'url' in input
    ? { url: input.url }
    : 'text' in input
    ? { text: input.text }
    : { image_base64: await imageToBase64(input.file), media_type: 'image/jpeg' };
  const { data, error } = await supabase.functions.invoke<{ recipe?: ImportedRecipe }>(
    'recipe-import',
    { body },
  );
  if (error) throw new Error(await importErrorMessage(error));
  if (!data?.recipe) throw new Error('Kunde inte läsa receptet.');
  return {
    ...data.recipe,
    ingredients_parsed: readParsedIngredients(data.recipe.ingredients_parsed),
    macros: parseMacros(data.recipe.macros),
  };
}
