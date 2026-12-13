import type { Item, PlaceKind, Staple } from '../inventory/types';
import type { HealthLevel, RecipeCategory } from './api';
import { pantryCandidates } from './pantryCandidates';
import type { ParsedIngredient } from './saved';

export interface RecipeUse {
  item_id: string;
  name: string;
  amount_note: string;
}

export interface Recipe {
  title: string;
  minutes: number;
  category: RecipeCategory;
  portions: number;
  uses: RecipeUse[];
  missing: string[];
  steps: string[];
  health?: HealthLevel;
  cooked?: boolean;
}

export type ItemUsage = {
  item_id: string;
} & (
  | { steps: number }
  | { count: number }
  | { amount: number }
);

const LEADING_NUMBER = /^\s*(?:ca\.?\s*)?(\d+(?:[.,]\d+)?)(?:\s*[–-]\s*\d+(?:[.,]\d+)?)?\s*([^\s,;.()]*)/i;

function parseLeading(note: string): { value: number; word: string } | null {
  const match = LEADING_NUMBER.exec(note);
  if (!match) return null;
  const value = Number(match[1].replace(',', '.'));
  if (!Number.isFinite(value) || value <= 0) return null;
  return { value, word: match[2].toLocaleLowerCase('sv') };
}

function notedCount(note: string): number | null {
  const parsed = parseLeading(note);
  if (!parsed) return null;
  // Vikt-/volymangivelser räknas inte som antal.
  if (['g', 'kg', 'ml', 'dl', 'cl', 'l', 'msk', 'tsk', 'krm'].includes(parsed.word)) return null;
  return parsed.value;
}

const UNIT_FACTORS: Record<string, { base: 'g' | 'ml'; factor: number }> = {
  g: { base: 'g', factor: 1 },
  kg: { base: 'g', factor: 1000 },
  ml: { base: 'ml', factor: 1 },
  cl: { base: 'ml', factor: 10 },
  dl: { base: 'ml', factor: 100 },
  l: { base: 'ml', factor: 1000 },
};

function notedWeight(note: string, unit: 'g' | 'ml' | null): number | null {
  const parsed = parseLeading(note);
  if (!parsed || !unit) return null;
  const known = UNIT_FACTORS[parsed.word];
  if (known) return known.base === unit ? parsed.value * known.factor : null;
  return parsed.word === '' ? parsed.value : null;
}

export function buildUsage(recipe: Recipe, items: Item[]): ItemUsage[] {
  const itemsById = new Map(items.map((item) => [item.id, item]));

  return recipe.uses.flatMap<ItemUsage>(({ item_id, amount_note }) => {
    const item = itemsById.get(item_id);
    if (!item) return [];

    return [usageForItem(item, amount_note)];
  });
}

export function usageForItem(item: Item, amountNote: string): ItemUsage {
  if (item.qty_type === 'level') return { item_id: item.id, steps: 1 };
  if (item.qty_type === 'count') {
    return { item_id: item.id, count: notedCount(amountNote) ?? 1 };
  }
  return { item_id: item.id, amount: notedWeight(amountNote, item.unit) ?? 0 };
}

export function buildSavedUsage(
  parsed: ParsedIngredient[],
  items: Item[],
  staples: Staple[],
  now: Date = new Date(),
  placeKinds?: ReadonlyMap<string, PlaceKind>,
): ItemUsage[] {
  return parsed.flatMap<ItemUsage>((ingredient) => {
    const [candidate] = pantryCandidates(ingredient.name, items, staples, now, placeKinds);
    if (!candidate || candidate.needsReview) return [];

    const note = ingredient.raw !== ''
      ? ingredient.raw
      : ingredient.amount !== null
        ? `${ingredient.amount} ${ingredient.unit ?? ''}`
        : '';
    return [usageForItem(candidate.item, note)];
  });
}
