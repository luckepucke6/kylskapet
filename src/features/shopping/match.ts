import type { Item, Staple } from '../inventory/types';
import { isAvailable } from '../inventory/availability';
import { normalizeItemName } from '../inventory/itemMemory';

export type PantryMatch =
  | { type: 'item'; item: PantryItem }
  | { type: 'staple'; staple: Staple }
  | null;

export type PantryItem = Item & {
  searchTerms?: string[] | null;
  search_terms?: string[] | null;
};

// Behåller bara strängar (databasen kan ge ARRAY[NULL] eller annat skräp)
export function onlyStrings(v: unknown): string[] {
  return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : [];
}

function words(name: string): string[] {
  const normalized = name.toLocaleLowerCase('sv')
    .normalize('NFD')
    .replace(/a\u030a/gu, 'å')
    .replace(/a\u0308/gu, 'ä')
    .replace(/o\u0308/gu, 'ö')
    .replace(/\p{M}/gu, '')
    .normalize('NFC');
  return normalized.match(/[\p{L}\p{N}]+/gu) ?? [];
}

export function matchShoppingItems(
  scanned: { name: string; searchTerms?: string[] },
  shoppingNames: { id: string; name: string }[],
): { id: string; name: string }[] {
  const scannedWords = [scanned.name, ...onlyStrings(scanned.searchTerms)].flatMap(words);
  if (!scannedWords.length) return [];

  return shoppingNames.filter(({ name }) => {
    const shoppingWords = words(name);
    return shoppingWords.some((shoppingWord) => (
      scannedWords.some((scannedWord) => (
        shoppingWord.length >= 3
        && scannedWord.length >= 3
        && (shoppingWord.startsWith(scannedWord) || scannedWord.startsWith(shoppingWord))
      ))
    ));
  });
}

function matchScore(shoppingName: string, pantryName: string): { rank: number; length: number } | null {
  const shopping = words(shoppingName);
  const pantry = words(pantryName);
  if (!shopping.length || !pantry.length) return null;

  const exactName = shopping.join(' ') === pantry.join(' ');
  let bestLength = 0;
  let hasExactWord = false;
  for (const shoppingWord of shopping) {
    for (const pantryWord of pantry) {
      if (shoppingWord === pantryWord) {
        hasExactWord = true;
        bestLength = Math.max(bestLength, shoppingWord.length);
      } else if (
        shoppingWord.length >= 3
        && pantryWord.startsWith(shoppingWord)
        && pantryWord.length - shoppingWord.length >= 2
      ) {
        bestLength = Math.max(bestLength, shoppingWord.length);
      }
    }
  }
  if (exactName) return { rank: 2, length: bestLength };
  if (hasExactWord) return { rank: 1, length: bestLength };
  return bestLength ? { rank: 0, length: bestLength } : null;
}

export function namesMatch(shoppingName: string, pantryName: string): boolean {
  return matchScore(shoppingName, pantryName) !== null;
}

function itemMatchScore(shoppingName: string, item: PantryItem): { rank: number; length: number } | null {
  const nameScore = matchScore(shoppingName, item.name);
  if (nameScore) return nameScore;

  const terms = onlyStrings(item.searchTerms ?? item.search_terms);
  const termScores = terms
    .map((term) => matchScore(shoppingName, term))
    .filter((score): score is { rank: number; length: number } => score !== null);
  if (!termScores.length) return null;

  const bestTermScore = termScores.reduce((best, score) => (
    score.rank > best.rank || (score.rank === best.rank && score.length > best.length) ? score : best
  ));
  return { rank: bestTermScore.rank - 3, length: bestTermScore.length };
}

function normalizedName(name: string): string {
  // Use the same token normalization as matching so spelling and punctuation variants deduplicate.
  return words(name).join(' ');
}

export function asDepleted(item: Item): Item {
  if (item.qty_type === 'level') return { ...item, level: 0 };
  if (item.qty_type === 'count') return { ...item, count: 0 };
  return { ...item, amount: 0 };
}

export function restockAfterDeletion(items: Item[], deleted: Item): Item[] | null {
  // Vid radering räknas även ett exemplar som snart är slut som kvarvarande.
  if (!isAvailable(deleted) || items.some((item) => (
    item.id !== deleted.id && isAvailable(item) && namesMatch(deleted.name, item.name)
  ))) return null;

  // Behåll id:t så att inköpsfrågan ser att den raderade varan har tagit slut.
  return items.map((item) => (item.id === deleted.id ? asDepleted(item) : item));
}

// Behåll gränsen som används i Alltid hemma och vid påfyllningsfrågan.
export function isGroupLow(items: Item[]): boolean {
  return availableItemsAreLow(items);
}

function availableItemsAreLow(items: Item[], weightLimit: (group: Item[]) => number = () => 100): boolean {
  const groups = new Map<string, Item[]>();
  for (const item of items.filter(isAvailable)) {
    const unit = item.qty_type === 'weight' ? item.unit ?? 'null' : '';
    const key = `${item.qty_type}:${unit}`;
    const group = groups.get(key);
    if (group) group.push(item);
    else groups.set(key, [item]);
  }
  if (!groups.size) return false;

  // Summera bara varor med samma mängdtyp och enhet.
  return [...groups.values()].every((group) => {
    const first = group[0];
    if (first.qty_type === 'level') {
      return group.reduce((sum, item) => sum + (item.level ?? 0), 0) === 1;
    }
    if (first.qty_type === 'count') {
      return group.reduce((sum, item) => sum + (item.count ?? 0), 0) <= 1;
    }
    return group.reduce((sum, item) => sum + (item.amount ?? 0), 0) < weightLimit(group);
  });
}

export function lowStockSuggestions(
  items: Item[],
  staples: Staple[],
  shoppingNames: string[],
  stapleNames: ReadonlySet<string>,
  packageWeights: ReadonlyMap<string, number> = new Map(),
): Item[] {
  const groups = new Map<string, Item[]>();
  for (const item of items) {
    const key = normalizeItemName(item.name);
    if (!stapleNames.has(key) || !isAvailable(item)) continue;
    const group = groups.get(key);
    if (group) group.push(item);
    else groups.set(key, [item]);
  }

  const weightLimit = (group: Item[]) => {
    // När flera förpackningar delar namn, jämför den totala mängden med den största kända förpackningen.
    const packageSize = Math.max(...group.map(({ barcode }) => packageWeights.get(barcode ?? '') ?? 0));
    return packageSize > 0 ? packageSize * 0.25 : 100;
  };
  const knownNames = [...staples.map(({ name }) => name), ...shoppingNames];
  return [...groups.values()]
    .filter((group) => !knownNames.some((name) => namesMatch(group[0].name, name)))
    .filter((group) => availableItemsAreLow(group, weightLimit))
    .map((group) => ({
      item: group[0],
      // Senaste ändringen av lagret är den närmaste sparade tiden för när gruppen blev låg.
      changedAt: Math.max(...group.map((item) => Date.parse(item.updated_at) || Date.parse(item.created_at) || 0)),
    }))
    .sort((left, right) => (
      left.changedAt - right.changedAt || left.item.name.localeCompare(right.item.name, 'sv')
    ))
    .map(({ item }) => item);
}

export function shouldAskRestock(
  removed: Item,
  items: Item[],
  staples: Staple[],
  shoppingNames: string[],
): boolean {
  if (isAvailable(removed)) return false;
  const knownNames = [...staples.map(({ name }) => name), ...shoppingNames];
  if (knownNames.some((name) => namesMatch(removed.name, name))) return false;

  const remaining = items.filter((item) => (
    item.id !== removed.id && namesMatch(removed.name, item.name)
  ));
  const availableRemaining = remaining.filter(isAvailable);
  return availableRemaining.length === 0 || availableItemsAreLow(availableRemaining);
}

export function suggestRestock(items: Item[], staples: Staple[], shoppingNames: string[]): Item[] {
  const knownNames = [...staples.map(({ name }) => name), ...shoppingNames];
  const seen = new Set<string>();
  return items
    .filter((item) => !isAvailable(item))
    .filter((item) => !knownNames.some((name) => namesMatch(item.name, name)))
    // Finns samma sak kvar i en annan vara (t.ex. ett öppnat paket) är den inte slut.
    .filter((item) => !items.some((other) => isAvailable(other) && namesMatch(item.name, other.name)))
    .filter((item) => {
      const normalized = normalizedName(item.name);
      if (!normalized || seen.has(normalized)) return false;
      seen.add(normalized);
      return true;
    })
    .sort((left, right) => left.name.localeCompare(right.name, 'sv'));
}

export function matchPantry(
  shoppingName: string,
  items: PantryItem[],
  staples: Staple[],
): PantryMatch {
  const staple = staples.find((candidate) => namesMatch(shoppingName, candidate.name));
  if (staple) return { type: 'staple', staple };

  const matchingItems = items
    .filter((item) => isAvailable(item))
    .map((item) => ({ item, score: itemMatchScore(shoppingName, item) }))
    .filter((entry): entry is { item: Item; score: { rank: number; length: number } } => entry.score !== null);
  matchingItems.sort((left, right) => (
    right.score.rank - left.score.rank
    || right.score.length - left.score.length
    || left.item.name.length - right.item.name.length
  ));
  return matchingItems[0] ? { type: 'item', item: matchingItems[0].item } : null;
}

export function searchItems(query: string, items: PantryItem[]): PantryItem[] {
  return items
    .map((item) => ({ item, score: itemMatchScore(query, item) }))
    .filter((entry): entry is { item: PantryItem; score: { rank: number; length: number } } => entry.score !== null)
    .sort((left, right) => (
      right.score.rank - left.score.rank
      || right.score.length - left.score.length
      || left.item.name.localeCompare(right.item.name, 'sv')
    ))
    .map(({ item }) => item);
}
