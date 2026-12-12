import { describe, expect, it } from 'vitest';
import type { PantryItem } from '../shopping/match';
import { filterInventoryItems } from './searchItems';

function makeItem(id: string, name: string, overrides: Partial<PantryItem> = {}): PantryItem {
  return {
    id,
    name,
    household_id: 'hh-1',
    place_id: 'kyl',
    category: 'dairy',
    qty_type: 'level',
    level: 4,
    count: null,
    amount: null,
    unit: null,
    expires_on: null,
    barcode: null,
    image_url: null,
    nutrition: null,
    created_at: '2026-01-01',
    updated_at: '2026-01-01',
    ...overrides,
  };
}

describe('filterInventoryItems', () => {
  const cheese = makeItem('ost', 'Färskost naturell', {
    barcode: '7312345678901',
    searchTerms: ['Bredbar'],
  });
  const milk = makeItem('mjölk', 'Mjölk');
  const crackers = makeItem('kex', 'Ostkex', {
    place_id: 'skafferi',
    search_terms: ['Bredbara pålägg'],
  });
  const items = [crackers, milk, cheese];

  it.each(['', '   ', ' \t\n '])('returnerar samma array för en tom eller blank fråga (%j)', (query) => {
    expect(filterInventoryItems(items, query)).toBe(items);
  });

  it('matchar delord oavsett skiftläge och behåller ordningen över två platser', () => {
    expect(filterInventoryItems(items, 'OST')).toEqual([crackers, cheese]);
  });

  it('bortser från omgivande och dubbla blanksteg och kräver alla ord', () => {
    expect(filterInventoryItems(items, '  ost  natur  ')).toEqual([cheese]);
    expect(filterInventoryItems(items, 'ost mjölk')).toEqual([]);
  });

  it('matchar en del av streckkoden', () => {
    expect(filterInventoryItems(items, '45678')).toEqual([cheese]);
  });

  it('matchar delord i både searchTerms och search_terms', () => {
    expect(filterInventoryItems(items, 'bredbar')).toEqual([crackers, cheese]);
    expect(filterInventoryItems(items, 'pålägg')).toEqual([crackers]);
  });

  it('låter olika ord matcha namn, sökterm och streckkod på samma vara', () => {
    expect(filterInventoryItems(items, 'natur bredbar 45678')).toEqual([cheese]);
  });

  it('håller isär å, ä, ö och deras motsvarigheter utan diakritiska tecken', () => {
    const swedishItems = [
      makeItem('skal', 'Skal'),
      makeItem('skål', 'Skål'),
      makeItem('skäl', 'Skäl'),
      makeItem('ol', 'Oliv'),
      makeItem('öl', 'Öl'),
    ];

    expect(filterInventoryItems(swedishItems, 'a')).toEqual([swedishItems[0]]);
    expect(filterInventoryItems(swedishItems, 'Å')).toEqual([swedishItems[1]]);
    expect(filterInventoryItems(swedishItems, 'Ä')).toEqual([swedishItems[2]]);
    expect(filterInventoryItems(swedishItems, 'o')).toEqual([swedishItems[3]]);
    expect(filterInventoryItems(swedishItems, 'Ö')).toEqual([swedishItems[4]]);
  });

  it('matchar inte a mot ä skrivet med ett kombinerande tecken', () => {
    // Samma synliga ä kan vara lagrat som a följt av ett kombinerande tecken.
    const item = makeItem('äpple', 'Äpple'.normalize('NFD'));

    expect(filterInventoryItems([item], 'a')).toEqual([]);
  });
});
