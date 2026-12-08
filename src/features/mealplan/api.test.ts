import { beforeEach, describe, expect, it, vi } from 'vitest';

const insert = vi.fn();
vi.mock('../../lib/supabase', () => ({
  supabase: {
    from: () => ({
      insert: (row: unknown) => {
        insert(row);
        return { select: () => ({ single: async () => ({ data: row, error: null }) }) };
      },
    }),
  },
}));

import { addMealPlanEntry } from './api';

describe('addMealPlanEntry', () => {
  beforeEach(() => insert.mockClear());
  it('kapar och filtrerar missing innan det sparas', async () => {
    await addMealPlanEntry('h', {
      day: '2026-03-09', meal: 'dinner', title: ' Pasta ',
      missing: ['  ', 'Mjölk ', 'x'.repeat(300), ...Array.from({ length: 40 }, (_, i) => `v${i}`)],
    });
    const row = insert.mock.calls[0][0] as { title: string; missing: string[] };
    expect(row.title).toBe('Pasta');
    expect(row.missing).toHaveLength(30);
    expect(row.missing[0]).toBe('Mjölk');
    expect(row.missing.every((n) => n.length >= 1 && n.length <= 200)).toBe(true);
  });
});
