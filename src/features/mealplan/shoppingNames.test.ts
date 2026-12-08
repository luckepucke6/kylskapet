import { describe, expect, it } from 'vitest';
import { capMealMissing, capNames, collectShoppingNames } from './shoppingNames';

describe('shoppingNames', () => {
  it('kapar och trimmar namn och släpper tomma', () => {
    expect(capNames(['  mjölk ', '', 'x'.repeat(250)], 100)).toEqual(['mjölk', 'x'.repeat(100)]);
  });
  it('kapar missing till 30 st och 200 tecken', () => {
    const result = capMealMissing(Array.from({ length: 40 }, (_, i) => `${i}${'a'.repeat(300)}`));
    expect(result).toHaveLength(30);
    expect(result.every((n) => n.length <= 200)).toBe(true);
  });
  it('samlar listor, kapar till 100 tecken och tar bort dubbletter', () => {
    const result = collectShoppingNames([['Mjölk', 'a'.repeat(150)], ['mjölk', 'Ägg']]);
    expect(result).toEqual(['Mjölk', 'a'.repeat(100), 'Ägg']);
  });
});
