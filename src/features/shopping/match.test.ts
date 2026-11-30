import { describe, expect, it } from 'vitest';
import type { Item, Staple } from '../inventory/types';
import { matchPantry } from './match';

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
