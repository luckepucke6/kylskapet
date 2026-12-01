import { describe, expect, it } from 'vitest';
import { expiryTip } from './expiryTips';
import type { ItemCategory } from './types';

describe('expiryTip', () => {
  it('ger förväntade dagar och etiketter för oöppnade kategorier', () => {
    const cases: Array<[ItemCategory, number, string]> = [
      ['dairy', 7, 'Kyl och mejeri'],
      ['meat', 2, 'Kött'],
      ['produce', 5, 'Grönsaker'],
      ['dry', 90, 'Skafferivaror'],
      ['spice', 180, 'Kryddor'],
      ['frozen', 90, 'Fryst'],
      ['bread', 4, 'Bröd'],
      ['drink', 7, 'Dryck'],
      ['other', 3, 'Övrigt'],
    ];

    for (const [category, days, label] of cases) {
      const tip = expiryTip(category);
      expect(tip).toEqual({
        days,
        label,
        note: 'Allmänt tips – kontrollera alltid förpackningens datum och skicket.',
      });
    }
  });

  it('ger kortare hållbarhet när förpackningen är öppnad', () => {
    expect(expiryTip('dairy', { opened: true })?.days).toBe(3);
    expect(expiryTip('meat', { opened: true })?.days).toBe(1);
    expect(expiryTip('produce', { opened: true })?.days).toBe(3);
    expect(expiryTip('dry', { opened: true })?.days).toBe(30);
    expect(expiryTip('spice', { opened: true })?.days).toBe(90);
    expect(expiryTip('frozen', { opened: true })?.days).toBe(30);
    expect(expiryTip('bread', { opened: true })?.days).toBe(2);
    expect(expiryTip('drink', { opened: true })?.days).toBe(3);
    expect(expiryTip('other', { opened: true })?.days).toBe(1);
  });

  it('returnerar null för okänd kategori', () => {
    expect(expiryTip('unknown' as ItemCategory)).toBeNull();
  });
});
