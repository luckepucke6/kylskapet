import type { Item, Staple } from '../inventory/types';
import { isAvailable } from '../inventory/availability';

export type PantryMatch =
  | { type: 'item'; item: Item }
  | { type: 'staple'; staple: Staple }
  | null;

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
  items: Item[],
  staples: Staple[],
): PantryMatch {
  const staple = staples.find((candidate) => namesMatch(shoppingName, candidate.name));
  if (staple) return { type: 'staple', staple };

  const matchingItems = items
    .filter((item) => isAvailable(item))
    .map((item) => ({ item, score: matchScore(shoppingName, item.name) }))
    .filter((entry): entry is { item: Item; score: { rank: number; length: number } } => entry.score !== null);
  matchingItems.sort((left, right) => (
    right.score.rank - left.score.rank
    || right.score.length - left.score.length
    || left.item.name.length - right.item.name.length
  ));
  return matchingItems[0] ? { type: 'item', item: matchingItems[0].item } : null;
}
