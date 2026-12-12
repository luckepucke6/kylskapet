import { onlyStrings, type PantryItem } from '../shopping/match';

function normalizeText(text: string): string {
  return text.normalize('NFC').toLocaleLowerCase('sv').trim().replace(/\s+/gu, ' ');
}

export function filterInventoryItems<T extends PantryItem>(items: T[], query: string): T[] {
  const normalizedQuery = normalizeText(query);
  if (!normalizedQuery) return items;

  const queryWords = normalizedQuery.split(' ');
  return items.filter((item) => {
    const name = normalizeText(item.name);
    const searchTerms = onlyStrings(item.searchTerms ?? item.search_terms).map(normalizeText);
    const barcode = (item.barcode ?? '').replace(/[^0-9]/gu, '');

    return queryWords.every((word) => (
      name.includes(word)
      || searchTerms.some((term) => term.includes(word))
      || (/^[0-9]+$/u.test(word) && barcode.includes(word))
    ));
  });
}
