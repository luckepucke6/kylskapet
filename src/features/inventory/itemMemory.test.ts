import { expect, it } from 'vitest';
import { findItemMemory } from './itemMemory';
import type { ItemMemory } from './types';

it('byter index när en ny lista ersätter varuminnet', () => {
  const milk: ItemMemory = {
    household_id: 'hh', name_norm: 'mjölk', category: 'dairy', place_id: 'kyl', qty_type: 'count', updated_at: '',
  };
  const before = [milk, { ...milk, name_norm: 'fil' }];
  const after = [{ ...milk, place_id: 'dörr' }];
  expect(findItemMemory(before, ' MJÖLK ')).toBe(milk);
  expect(findItemMemory(after, 'mjölk')).toBe(after[0]);
  expect(findItemMemory(after, 'fil')).toBeUndefined();
  expect(findItemMemory(before, 'fil')).toBe(before[1]);
});
