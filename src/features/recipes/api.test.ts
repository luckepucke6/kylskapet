import { beforeEach, describe, expect, it, vi } from 'vitest';

const invoke = vi.hoisted(() => vi.fn());
const inFn = vi.hoisted(() => vi.fn());
const rpc = vi.hoisted(() => vi.fn());

vi.mock('../../lib/supabase', () => ({
  supabase: {
    functions: { invoke },
    from: () => ({ select: () => ({ in: inFn }) }),
    rpc,
  },
}));

import { cookRecipe, fetchRecipes, InsufficientUsageError, StaleUsageError } from './api';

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

describe('cookRecipe', () => {
  // Rad som supabase returnerar för en förpackning i kylen.
  const row = (over: Record<string, unknown> = {}) => ({
    id: 'a', name: 'Mjöl', category: 'dry', expires_on: null, date_kind: null,
    updated_at: 't1', qty_type: 'weight', level: null, count: null, amount: 500, unit: 'g',
    place: { kind: 'pantry' }, ...over,
  });

  beforeEach(() => {
    inFn.mockReset();
    rpc.mockReset();
  });

  it('kastar StaleUsageError när raden saknas', async () => {
    inFn.mockResolvedValue({ data: [], error: null });
    await expect(cookRecipe([{ item_id: 'a', amount: 100 }])).rejects.toBeInstanceOf(StaleUsageError);
    expect(rpc).not.toHaveBeenCalled();
  });

  it('kastar StaleUsageError när updated_at ändrats', async () => {
    inFn.mockResolvedValue({ data: [row({ updated_at: 't2' })], error: null });
    await expect(cookRecipe([{ item_id: 'a', amount: 100 }], { a: { updated_at: 't1' } }))
      .rejects.toBeInstanceOf(StaleUsageError);
    expect(rpc).not.toHaveBeenCalled();
  });

  it('kastar StaleUsageError när use_by passerat', async () => {
    inFn.mockResolvedValue({ data: [row({ expires_on: '2000-01-01', date_kind: 'use_by' })], error: null });
    await expect(cookRecipe([{ item_id: 'a', amount: 100 }], { a: { updated_at: 't1' } }))
      .rejects.toBeInstanceOf(StaleUsageError);
    expect(rpc).not.toHaveBeenCalled();
  });

  it('kastar InsufficientUsageError när lagret inte räcker', async () => {
    inFn.mockResolvedValue({ data: [row()], error: null });
    await expect(cookRecipe([{ item_id: 'a', amount: 600 }])).rejects.toBeInstanceOf(InsufficientUsageError);
    expect(rpc).not.toHaveBeenCalled();
  });

  it('summerar per id före kontrollen och skickar den summerade raden', async () => {
    inFn.mockResolvedValue({ data: [row()], error: null });
    await expect(cookRecipe([{ item_id: 'a', amount: 300 }, { item_id: 'a', amount: 300 }]))
      .rejects.toBeInstanceOf(InsufficientUsageError);

    rpc.mockResolvedValue({ data: [{ id: 'a' }], error: null });
    await cookRecipe([{ item_id: 'a', amount: 200 }, { item_id: 'a', amount: 300 }]);
    expect(rpc).toHaveBeenCalledTimes(1);
    expect(rpc).toHaveBeenCalledWith('apply_usage', {
      usage: [{ item_id: 'a', amount: 500, expected_updated_at: 't1', strict: true }],
    });
  });

  it('skickar avdragen i stigande id-ordning', async () => {
    inFn.mockResolvedValue({ data: [row({ id: 'b' }), row()], error: null });
    rpc.mockResolvedValue({ data: [{ id: 'b' }, { id: 'a' }], error: null });

    await cookRecipe([{ item_id: 'b', amount: 100 }, { item_id: 'a', amount: 200 }]);

    expect(rpc).toHaveBeenCalledWith('apply_usage', {
      usage: [
        { item_id: 'a', amount: 200, expected_updated_at: 't1', strict: true },
        { item_id: 'b', amount: 100, expected_updated_at: 't1', strict: true },
      ],
    });
  });

  it('mappar rpc-fel 40001 till StaleUsageError med ids', async () => {
    inFn.mockResolvedValue({ data: [row()], error: null });
    rpc.mockResolvedValue({ data: null, error: { message: 'x', code: '40001' }, status: 409 });
    const err = await cookRecipe([{ item_id: 'a', amount: 100 }]).catch((e) => e);
    expect(err).toBeInstanceOf(StaleUsageError);
    expect(JSON.stringify(err)).toContain('a');
  });

  it('mappar rpc-fel 22003 till InsufficientUsageError', async () => {
    inFn.mockResolvedValue({ data: [row()], error: null });
    rpc.mockResolvedValue({ data: null, error: { message: 'x', code: '22003' }, status: 400 });
    await expect(cookRecipe([{ item_id: 'a', amount: 100 }])).rejects.toBeInstanceOf(InsufficientUsageError);
  });

  it('övriga rpc-fel mappas inte till Stale/Insufficient', async () => {
    inFn.mockResolvedValue({ data: [row()], error: null });
    rpc.mockResolvedValue({ data: null, error: { message: 'x', code: 'P0001' }, status: 400 });
    const err = await cookRecipe([{ item_id: 'a', amount: 100 }]).catch((e) => e);
    expect(err).not.toBeInstanceOf(StaleUsageError);
    expect(err).not.toBeInstanceOf(InsufficientUsageError);
  });

  it('ger "Oklart om lagret uppdaterades" vid rpc-fel utan nytt anrop', async () => {
    inFn.mockResolvedValue({ data: [row()], error: null });
    rpc.mockResolvedValue({ data: null, error: { message: 'x' } });
    await expect(cookRecipe([{ item_id: 'a', amount: 100 }])).rejects.toThrow('Oklart om lagret uppdaterades');
    expect(rpc).toHaveBeenCalledTimes(1);
  });

  it('ger "Oklart om lagret uppdaterades" vid nätfel utan nytt anrop', async () => {
    inFn.mockResolvedValue({ data: [row()], error: null });
    rpc.mockRejectedValue(new TypeError('Failed to fetch'));
    await expect(cookRecipe([{ item_id: 'a', amount: 100 }])).rejects.toThrow('Oklart om lagret uppdaterades');
    expect(rpc).toHaveBeenCalledTimes(1);
  });

  it('kastar StaleUsageError för passerat expires_on utan date_kind', async () => {
    inFn.mockResolvedValue({ data: [row({ expires_on: '2000-01-01', date_kind: null })], error: null });
    await expect(cookRecipe([{ item_id: 'a', amount: 100 }])).rejects.toBeInstanceOf(StaleUsageError);
    expect(rpc).not.toHaveBeenCalled();
  });

  it('passerat best_before stoppar inte avdraget', async () => {
    inFn.mockResolvedValue({ data: [row({ expires_on: '2000-01-01', date_kind: 'best_before' })], error: null });
    rpc.mockResolvedValue({ data: [{ id: 'a' }], error: null });
    await expect(cookRecipe([{ item_id: 'a', amount: 100 }])).resolves.toEqual([{ id: 'a' }]);
  });

  it('ger "Avdraget gick inte igenom" vid serverfel med code och status', async () => {
    inFn.mockResolvedValue({ data: [row()], error: null });
    rpc.mockResolvedValue({ data: null, error: { message: 'x', code: 'P0001' }, status: 400 });
    await expect(cookRecipe([{ item_id: 'a', amount: 100 }]))
      .rejects.toThrow('Avdraget gick inte igenom. Lagret är oförändrat.');
    expect(rpc).toHaveBeenCalledTimes(1);
  });

  it('ger "Oklart" för rpc-error utan code och status', async () => {
    inFn.mockResolvedValue({ data: [row()], error: null });
    rpc.mockResolvedValue({ data: null, error: { message: 'Failed to fetch' } });
    await expect(cookRecipe([{ item_id: 'a', amount: 100 }])).rejects.toThrow('Oklart om lagret uppdaterades');
    expect(rpc).toHaveBeenCalledTimes(1);
  });
});
