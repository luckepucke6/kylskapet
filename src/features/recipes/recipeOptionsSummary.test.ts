import { describe, expect, it } from 'vitest';
import { formatRecipeOptionsSummary } from './recipeOptionsSummary';

describe('formatRecipeOptionsSummary', () => {
  it('uses the exact default format', () => {
    expect(formatRecipeOptionsSummary(2, 2)).toBe('2 portioner · högst 2 saknade');
  });

  it('uses singular for one portion', () => {
    expect(formatRecipeOptionsSummary(1, 2)).toBe('1 portion · högst 2 saknade');
  });

  it('uses singular for one missing item', () => {
    expect(formatRecipeOptionsSummary(4, 1)).toBe('4 portioner · högst 1 saknad');
  });

  it('uses plural for zero missing items', () => {
    expect(formatRecipeOptionsSummary(3, 0)).toBe('3 portioner · högst 0 saknade');
  });

  it('handles singular for both', () => {
    expect(formatRecipeOptionsSummary(1, 1)).toBe('1 portion · högst 1 saknad');
  });
});
