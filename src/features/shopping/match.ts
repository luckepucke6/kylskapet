import type { Item, Staple } from '../inventory/types';
import { isAvailable } from '../inventory/availability';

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

function namesMatch(shoppingName: string, pantryName: string): boolean {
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
