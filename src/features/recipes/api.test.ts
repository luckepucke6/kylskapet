import { beforeEach, describe, expect, it, vi } from 'vitest';

const invoke = vi.hoisted(() => vi.fn());

vi.mock('../../lib/supabase', () => ({
  supabase: { functions: { invoke } },
}));

import { fetchRecipes } from './api';

describe('fetchRecipes', () => {
  beforeEach(() => {
    invoke.mockReset();
  });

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

  it('utelämnar must_use när mustUse är en tom lista', async () => {
    invoke.mockResolvedValue({ data: { recipes: [] }, error: null });

    await fetchRecipes({
      category: 'dinner',
      portions: 2,
      maxMissing: 1,
      count: 3,
      healthLevel: 'any',
      mustUse: [],
    });

    const [, request] = invoke.mock.calls[0] as [string, { body: Record<string, unknown> }];
    expect(request.body).not.toHaveProperty('must_use');
  });

  it('skickar must_use när varor är valda och begränsar till högst 20 poster', async () => {
    invoke.mockResolvedValue({ data: { recipes: [] }, error: null });

    await fetchRecipes({
      category: 'lunch',
      portions: 2,
      maxMissing: 2,
      count: 3,
      healthLevel: 'balanced',
      mustUse: ['Mjölk', 'Ägg'],
    });

    expect(invoke).toHaveBeenCalledWith('recipes', {
      body: {
        category: 'lunch',
        portions: 2,
        max_missing: 2,
        count: 3,
        health_level: 'balanced',
        must_use: ['Mjölk', 'Ägg'],
      },
    });

    // Fler än 20 valda varor ska trunkeras till de 20 första.
    const manyItems = Array.from({ length: 25 }, (_, index) => `Vara ${index + 1}`);
    await fetchRecipes({
      category: 'any',
      portions: 2,
      maxMissing: 2,
      count: 3,
      healthLevel: 'any',
      mustUse: manyItems,
    });

    const [, secondRequest] = invoke.mock.calls[1] as [string, { body: { must_use?: string[] } }];
    expect(secondRequest.body.must_use).toEqual(manyItems.slice(0, 20));
  });
});
