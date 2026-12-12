import { describe, expect, it } from 'vitest';
import { renamedSearchTerms, validateProductName } from './productName';

describe('validateProductName', () => {
  it('trimmar namnet', () => {
    expect(validateProductName('  Mjölk  ')).toBe('Mjölk');
  });

  it('avvisar tomt namn och bara blanksteg', () => {
    expect(() => validateProductName('')).toThrow('Fyll i produktens namn.');
    expect(() => validateProductName('   ')).toThrow('Fyll i produktens namn.');
  });

  it('godtar 100 tecken men avvisar 101', () => {
    expect(validateProductName('a'.repeat(100))).toBe('a'.repeat(100));
    expect(() => validateProductName('a'.repeat(101))).toThrow('högst 100 tecken');
  });
});

describe('renamedSearchTerms', () => {
  it('lägger nya namnet först och tar bort det gamla', () => {
    expect(renamedSearchTerms(['gammal', 'annat'], 'Gammal', 'Ny', 20)).toEqual(['Ny', 'annat']);
  });
});
