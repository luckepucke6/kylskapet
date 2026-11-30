import { describe, expect, it } from 'vitest';
import type { Item, Staple } from '../inventory/types';
import { matchPantry, suggestRestock } from './match';

const item = (name: string, values: Partial<Item> = {}): Item => ({
  id: name,
  household_id: 'household',
  place_id: 'fridge',
  name,
  category: 'other',
  qty_type: 'level',
  level: 2,
  count: null,
  amount: null,
  unit: null,
  expires_on: null,
  barcode: null,
  image_url: null,
  nutrition: null,
  created_at: '',
  updated_at: '',
  ...values,
});

const staple = (name: string): Staple => ({ id: name, household_id: 'household', name });

describe('matchPantry', () => {
  it('matches names without case or accent differences and returns the item', () => {
    expect(matchPantry('CREME FRAICHE', [item('Crème fraîche')], [])).toEqual({
      type: 'item',
      item: item('Crème fraîche'),
    });
  });

  it('matches partial names and ignores items that are out', () => {
    expect(matchPantry('havremjölk', [
      item('Mjölk', { level: 0 }),
      item('Havremjölk', { level: 3 }),
    ], [])).toMatchObject({ type: 'item', item: { name: 'Havremjölk' } });
  });

  it('recognizes count and weight items only when a positive amount remains', () => {
    expect(matchPantry('ägg', [item('Ägg', { qty_type: 'count', count: 0, level: null })], [])).toBeNull();
    expect(matchPantry('ost', [item('Ost', { qty_type: 'weight', amount: 120, unit: 'g', level: null })], []))
      .toMatchObject({ type: 'item', item: { name: 'Ost' } });
  });

  it('returns a staple match as always available', () => {
    expect(matchPantry('olivolja', [], [staple('Olivolja')])).toEqual({
      type: 'staple',
      staple: staple('Olivolja'),
    });
  });

  it('returns null when no pantry match exists', () => {
    expect(matchPantry('Pasta', [item('Mjölk')], [])).toBeNull();
  });

  it('matches whole words and useful word starts without matching inside words', () => {
    expect(matchPantry('Ris', [item('Sparris'), item('Grissini')], [])).toBeNull();
    expect(matchPantry('mjöl', [item('mjölk')], [])).toBeNull();
    expect(matchPantry('tomat', [item('Tomater')], []))
      .toMatchObject({ type: 'item', item: { name: 'Tomater' } });
    expect(matchPantry('Te', [item('Tomater')], [])).toBeNull();
  });

  it('prefers an exact name before a longer partial match', () => {
    expect(matchPantry('äpple', [item('äppelmos'), item('äpple')], []))
      .toMatchObject({ type: 'item', item: { name: 'äpple' } });
  });
});

describe('suggestRestock', () => {
  it('suggests items that are out of stock', () => {
    const milk = item('Mjölk', { level: 0 });
    const eggs = item('Ägg', { qty_type: 'count', count: 0, level: null });
    const flour = item('Mjöl', { qty_type: 'weight', amount: 0, unit: 'g', level: null });

    expect(suggestRestock([milk, eggs, flour], [], [])).toEqual([flour, milk, eggs]);
  });

  it('ignores items that are still available', () => {
    const items = [
      item('Mjölk', { level: 2 }),
      item('Ägg', { qty_type: 'count', count: 2, level: null }),
      item('Ost', { qty_type: 'weight', amount: 120, unit: 'g', level: null }),
    ];

    expect(suggestRestock(items, [], [])).toEqual([]);
  });

  it('ignores out-of-stock items that match a staple', () => {
    // Staples are assumed to always be kept at home, so they should not be suggested.
    const items = [item('Olivolja', { level: 0 })];

    expect(suggestRestock(items, [staple('olivolja')], [])).toEqual([]);
  });

  it('ignores out-of-stock items already on the shopping list', () => {
    const items = [item('Havremjölk', { level: 0 })];

    expect(suggestRestock(items, [], ['havremjölk'])).toEqual([]);
  });

  it('deduplicates out-of-stock items with the same normalized name', () => {
    // Case, accent, and punctuation differences normalize to the same token string.
    const first = item('Crème fraîche', { id: 'first', level: 0 });
    const duplicate = item('CREME FRAICHE!', { id: 'second', level: 0 });

    const result = suggestRestock([first, duplicate], [], []);
    expect(result).toHaveLength(1);
    expect(result[0]).toEqual(first);
  });

  it('ignores an out-of-stock item when another matching item is available', () => {
    // E.g. an empty package next to an opened/full one means the item is not out overall.
    const emptyMilk = item('Mjölk', { id: 'empty', level: 0 });
    const fullMilk = item('Mjölk', { id: 'full', level: 2 });

    expect(suggestRestock([emptyMilk, fullMilk], [], [])).toEqual([]);
  });

  it('sorts suggestions by name using Swedish locale order (å, ä, ö last)', () => {
    const items = [
      item('Ägg', { level: 0 }),
      item('Ål', { level: 0 }),
      item('Öl', { level: 0 }),
      item('Banan', { level: 0 }),
      item('Smör', { level: 0 }),
    ];

    const names = suggestRestock(items, [], []).map((entry) => entry.name);
    expect(names).toEqual(['Banan', 'Smör', 'Ål', 'Ägg', 'Öl']);
  });
});
