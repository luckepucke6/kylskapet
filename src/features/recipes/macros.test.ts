import { describe, expect, it } from 'vitest';
import { formatMacros, parseMacros } from './macros';

describe('parseMacros', () => {
  it('godtar giltiga värden', () => {
    expect(parseMacros({ kcal: 420, protein: 28, carbs: 40, fat: 12, approx: true }))
      .toEqual({ kcal: 420, protein: 28, carbs: 40, fat: 12, approx: true });
  });
  it('approx blir false om det saknas', () => {
    expect(parseMacros({ kcal: 1, protein: 0, carbs: 0, fat: 0 })?.approx).toBe(false);
  });
  it('avvisar ogiltigt', () => {
    expect(parseMacros(null)).toBeNull();
    expect(parseMacros([])).toBeNull();
    expect(parseMacros({ kcal: -1, protein: 1, carbs: 1, fat: 1 })).toBeNull();
    expect(parseMacros({ kcal: 3001, protein: 1, carbs: 1, fat: 1 })).toBeNull();
    expect(parseMacros({ kcal: 1, protein: 501, carbs: 1, fat: 1 })).toBeNull();
    expect(parseMacros({ kcal: NaN, protein: 1, carbs: 1, fat: 1 })).toBeNull();
    expect(parseMacros({ kcal: 1, protein: '2', carbs: 1, fat: 1 })).toBeNull();
    expect(parseMacros({ kcal: 1 })).toBeNull();
  });
});

describe('formatMacros', () => {
  it('skriver ca bara vid approx', () => {
    const m = { kcal: 420, protein: 28, carbs: 40, fat: 12, approx: true };
    expect(formatMacros(m)).toBe('ca 420 kcal · 28 g protein · 40 g kolhydrater · 12 g fett');
    expect(formatMacros({ ...m, approx: false })).toBe('420 kcal · 28 g protein · 40 g kolhydrater · 12 g fett');
  });
});
