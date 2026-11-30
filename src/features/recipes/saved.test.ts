import { describe, expect, it, vi } from 'vitest';

// Mocka supabase-klienten så att modulen kan importeras utan nätverk eller miljövariabler.
vi.mock('../../lib/supabase', () => ({ supabase: {} }));

import { recipeToSaved } from './saved';
import type { Recipe } from './usage';

const baseRecipe: Recipe = {
  title: 'Pannkakor',
  minutes: 25,
  category: 'dinner',
  portions: 4,
  uses: [
    { item_id: 'item-1', name: 'Mjölk', amount_note: '6 dl' },
    { item_id: 'item-2', name: 'Vetemjöl', amount_note: '3 dl' },
  ],
  missing: ['Smör', 'Sylt'],
  steps: ['Vispa ihop smeten.', 'Stek tunna pannkakor i smör.'],
};

describe('recipeToSaved', () => {
  it('bygger ingredienser från uses som "namn – mängd" följt av missing', () => {
    const saved = recipeToSaved(baseRecipe, 'household-1');

    expect(saved.ingredients).toEqual([
      'Mjölk – 6 dl',
      'Vetemjöl – 3 dl',
      'Smör',
      'Sylt',
    ]);
  });

  it('sätter household_id, source till ai, source_url till null och favorite till true', () => {
    const saved = recipeToSaved(baseRecipe, 'household-42');

    expect(saved.household_id).toBe('household-42');
    expect(saved.source).toBe('ai');
    expect(saved.source_url).toBeNull();
    expect(saved.favorite).toBe(true);
  });

  it('för över title, category, portions, minutes och steps', () => {
    const breakfastRecipe: Recipe = {
      ...baseRecipe,
      title: 'Havregrynsgröt',
      category: 'breakfast',
      portions: 1,
      minutes: 10,
      steps: ['Koka upp vatten och gryn.'],
    };

    const saved = recipeToSaved(breakfastRecipe, 'household-1');

    expect(saved.title).toBe('Havregrynsgröt');
    expect(saved.category).toBe('breakfast');
    expect(saved.portions).toBe(1);
    expect(saved.minutes).toBe(10);
    expect(saved.steps).toEqual(['Koka upp vatten och gryn.']);
  });

  it('ger bara namnet när amount_note är tom', () => {
    // Tom mängdnotering ska inte lämna ett avslutande tankestreck efter namnet.
    const recipeWithEmptyNote: Recipe = {
      ...baseRecipe,
      uses: [
        { item_id: 'item-1', name: 'Ägg', amount_note: '' },
        { item_id: 'item-2', name: 'Mjölk', amount_note: '2 dl' },
      ],
      missing: ['Salt'],
    };

    const saved = recipeToSaved(recipeWithEmptyNote, 'household-1');

    expect(saved.ingredients).toEqual(['Ägg', 'Mjölk – 2 dl', 'Salt']);
  });
});
