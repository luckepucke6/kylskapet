import { describe, expect, it, vi } from 'vitest';

const invoke = vi.hoisted(() => vi.fn());

vi.mock('../../lib/supabase', () => ({
  supabase: { functions: { invoke } },
}));

import { fetchRecipes } from './api';

describe('fetchRecipes', () => {
  it('sends the selected count and health level in the recipes request', async () => {
    invoke.mockResolvedValue({ data: { recipes: [] }, error: null });

    await fetchRecipes({
      category: 'dessert',
      portions: 4,
      maxMissing: 2,
      count: 5,
      healthLevel: 'healthy',
    });

    expect(invoke).toHaveBeenCalledWith('recipes', {
      body: {
        category: 'dessert',
        portions: 4,
        max_missing: 2,
        count: 5,
        health_level: 'healthy',
      },
    });
  });
});
