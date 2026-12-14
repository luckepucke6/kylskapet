import { describe, expect, it } from 'vitest';
import { normalizeItemName } from './api';

describe('normalizeItemName', () => {
  it('trimmar och gör gemener som SQL lower(trim())', () => {
    expect(normalizeItemName('  Mjölk ')).toBe('mjölk');
    expect(normalizeItemName('ÄGG')).toBe('ägg');
  });
  it('kollapsar blanksteg och normaliserar till NFC', () => {
    expect(normalizeItemName('Havre   \t gryn')).toBe('havre gryn');
    expect(normalizeItemName('e\u0301')).toBe('\u00e9');
  });
});
