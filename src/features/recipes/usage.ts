import type { Item, PlaceKind, Staple } from '../inventory/types';
import { namesMatch } from '../shopping/match';
import type { HealthLevel, RecipeCategory } from './api';
import { pantryCandidates, type PantryCandidate } from './pantryCandidates';
import type { ParsedIngredient } from './saved';
import type { RecipeMacros } from './macros';

export interface RecipeUse {
  item_id: string;
  name: string;
  amount_note: string;
}

export interface Recipe {
  // Klientgenererat id för React-nycklar; sparas/valideras inte mot servern.
  clientId?: string;
  title: string;
  minutes: number;
  category: RecipeCategory;
  portions: number;
  uses: RecipeUse[];
  missing: string[];
  steps: string[];
  health?: HealthLevel;
  // Uppskattade makron per portion (kan saknas)
  macros?: RecipeMacros | null;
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

function parseLeading(note: string): { value: number; word: string; remainder: string } | null {
  const match = LEADING_NUMBER.exec(note);
  if (!match) return null;
  const value = Number(match[1].replace(',', '.'));
  if (!Number.isFinite(value) || value <= 0) return null;
  return {
    value,
    word: match[2].toLocaleLowerCase('sv'),
    remainder: note.slice(match[0].length - match[2].length),
  };
}

const COUNT_UNITS = new Set([
  '', 'st', 'stk', 'stycken', 'styck', 'burk', 'burkar', 'förpackning', 'förpackningar', 'paket',
]);

const PART_UNITS = new Set(['klyfta', 'klyftor', 'skiva', 'skivor', 'bit', 'bitar']);

function notedCount(note: string, ingredientName: string): number | null {
  const parsed = parseLeading(note);
  if (!parsed || PART_UNITS.has(parsed.word)) return null;
  // Ingrediensnamnet kan stå direkt efter ett enhetslöst antal, som i ”2 ägg”.
  const name = parsed.remainder.split(/[,;.()]/, 1)[0].trim().toLocaleLowerCase('sv');
  const unit = name === ingredientName.trim().toLocaleLowerCase('sv') ? '' : parsed.word;
  return COUNT_UNITS.has(unit) ? parsed.value : null;
}

const UNIT_SCALES: Record<string, { base: 'g' | 'ml'; power: number }> = {
  g: { base: 'g', power: 0 },
  kg: { base: 'g', power: 3 },
  ml: { base: 'ml', power: 0 },
  cl: { base: 'ml', power: 1 },
  dl: { base: 'ml', power: 2 },
  l: { base: 'ml', power: 3 },
};

function notedWeight(note: string, unit: 'g' | 'ml' | null): number | null {
  const parsed = parseLeading(note);
  if (!parsed || !unit) return null;
  const known = UNIT_SCALES[parsed.word];
  if (known?.base !== unit) return null;
  // Flytta decimaltecknet så att till exempel 0,07 dl blir exakt 7 ml.
  const [digits, exponent = '0'] = String(parsed.value).split('e');
  const value = Number(`${digits}e${Number(exponent) + known.power}`);
  return Number.isFinite(value) ? value : null;
}

const RECIPE_UNITS = new Set([
  ...COUNT_UNITS, ...PART_UNITS, ...Object.keys(UNIT_SCALES),
  'gram', 'kilo', 'liter', 'msk', 'tsk', 'krm', 'matsked', 'matskedar', 'tesked', 'teskedar',
  'förp', 'näve', 'nävar', 'nypa', 'nypor', 'skvätt', 'tbsp', 'tsp', 'cup', 'cups', 'clove', 'cloves',
]);
const LEADING_FRACTION = /^\s*(?:ca\.?\s*)?(?:\d*\s*[¼½¾⅓⅔⅛]|(?:\d+\s+)?\d+\/\d+)\s*/i;
const VAGUE_AMOUNT = /^(?:en|ett|några)\s+/i;

export function ingredientFromLine(raw: string): ParsedIngredient {
  // Skilj ut namnet för lagersökningen. Mängden läses från originalraden vid avdraget.
  const remainder = LEADING_FRACTION.test(raw) ? raw.replace(LEADING_FRACTION, '')
    : parseLeading(raw)?.remainder ?? raw;
  const unitAndName = remainder.trim().replace(VAGUE_AMOUNT, '');
  const unit = /^([^\s.]+)\.?\s+/.exec(unitAndName);
  let name = remainder.trim();
  if ((remainder !== raw || unitAndName !== name) && unit && RECIPE_UNITS.has(unit[1].toLocaleLowerCase('sv'))) {
    name = unitAndName.slice(unit[0].length).replace(/^(av|of)\s+/i, '');
  }
  name = name.split(/[,;.(]|\s+(?:efter smak|till servering|till garnering)\b/i, 1)[0].trim();
  return { name: name || raw, raw, amount: null, unit: null };
}

export interface UsageOption {
  key: string;
  ingredientName: string;
  amountNote: string;
  candidates: PantryCandidate[];
  requiresSelection?: boolean;
}

export function buildUsageOptions(
  source: Recipe | ParsedIngredient[],
  items: Item[],
  staples: Staple[] = [],
  now: Date = new Date(),
  placeKinds?: ReadonlyMap<string, PlaceKind>,
): UsageOption[] {
  const ingredients = Array.isArray(source)
    ? source.map(({ name, raw, amount, unit }) => ({
      name,
      amountNote: raw || (amount !== null ? `${amount} ${unit ?? ''}` : ''),
      itemId: null,
    }))
    : source.uses.map(({ name, amount_note, item_id }) => ({ name, amountNote: amount_note, itemId: item_id }));

  return ingredients.map(({ name, amountNote, itemId }, index) => {
    // Förpackningar som måste bedömas hamnar sist, även om receptet pekar ut dem.
    const candidates = pantryCandidates(name, items, staples, now, placeKinds).sort((left, right) => (
      Number(left.needsReview) - Number(right.needsReview)
      || Number(right.item.id === itemId) - Number(left.item.id === itemId)
    ));
    const option = { key: String(index), ingredientName: name, amountNote, candidates };
    if (itemId === null || candidates.some(({ item }) => item.id === itemId)) return option;
    if (!candidates.length && staples.some((staple) => namesMatch(name, staple.name))) return option;
    return { ...option, requiresSelection: true };
  });
}

export function initialUsageForOptions(options: UsageOption[]): ItemUsage[] {
  return options.flatMap(({ candidates: [first], amountNote, ingredientName, requiresSelection }) => (
    first && !first.needsReview && !requiresSelection ? [usageForItem(first.item, amountNote, ingredientName)] : []
  ));
}

export function groupUsageOptions(options: UsageOption[]): Record<string, UsageOption[]> {
  const byId: Record<string, UsageOption[]> = {};
  for (const option of options) {
    const first = option.candidates[0];
    if (first || option.requiresSelection) (byId[first?.item.id ?? option.key] ??= []).push(option);
  }
  return byId;
}

export function buildUsage(
  recipe: Recipe,
  items: Item[],
  staples: Staple[] = [],
  now: Date = new Date(),
  placeKinds?: ReadonlyMap<string, PlaceKind>,
): ItemUsage[] {
  return initialUsageForOptions(buildUsageOptions(recipe, items, staples, now, placeKinds));
}

export function usageForItem(item: Item, amountNote: string, ingredientName = item.name): ItemUsage {
  if (item.qty_type === 'level') {
    const unit = parseLeading(amountNote)?.word ?? '';
    return { item_id: item.id, steps: PART_UNITS.has(unit) ? 0 : 1 };
  }
  if (item.qty_type === 'count') {
    return { item_id: item.id, count: notedCount(amountNote, ingredientName) ?? 0 };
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
  return initialUsageForOptions(buildUsageOptions(parsed, items, staples, now, placeKinds));
}

export function usageValue(usage: ItemUsage): number {
  if ('steps' in usage) return usage.steps;
  if ('count' in usage) return usage.count;
  return usage.amount;
}

function decimalPlaces(value: number): number {
  const [digits, exponent = '0'] = String(value).split('e');
  return (digits.split('.')[1]?.length ?? 0) - Number(exponent);
}

function addQuantities(left: number, right: number): number {
  // Behåll precisionen som angavs, så att exempelvis 0,1 + 0,2 ryms i 0,3.
  const places = Math.min(100, Math.max(0, decimalPlaces(left), decimalPlaces(right)));
  return Number((left + right).toFixed(places));
}

export function mergeUsage(entries: ItemUsage[]): ItemUsage[] {
  const merged = new Map<string, ItemUsage>();
  for (const entry of entries) {
    const prev = merged.get(entry.item_id);
    if (!prev) {
      merged.set(entry.item_id, entry);
    } else if ('steps' in prev && 'steps' in entry) {
      merged.set(entry.item_id, { item_id: entry.item_id, steps: prev.steps + entry.steps });
    } else if ('count' in prev && 'count' in entry) {
      merged.set(entry.item_id, { item_id: entry.item_id, count: addQuantities(prev.count, entry.count) });
    } else if ('amount' in prev && 'amount' in entry) {
      merged.set(entry.item_id, { item_id: entry.item_id, amount: addQuantities(prev.amount, entry.amount) });
    } else {
      throw new Error('Lageravdragen för samma förpackning har olika mängdenheter.');
    }
  }
  return [...merged.values()];
}

export function hasSufficientStock(
  item: Pick<Item, 'qty_type' | 'level' | 'count' | 'amount' | 'unit'>,
  usage: ItemUsage,
): boolean {
  const value = usageValue(usage);
  if (!Number.isFinite(value) || value <= 0) return false;
  if (item.qty_type === 'level') return 'steps' in usage && Number.isInteger(value) && value <= (item.level ?? 0);
  if (item.qty_type === 'count') return 'count' in usage && value <= (item.count ?? 0);
  return 'amount' in usage && item.unit !== null && value <= (item.amount ?? 0);
}
