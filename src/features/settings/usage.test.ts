import { describe, expect, it, vi } from 'vitest';

const { range } = vi.hoisted(() => ({ range: vi.fn() }));
vi.mock('../../lib/supabase', () => {
  const chain: Record<string, unknown> = {};
  for (const m of ['select', 'eq', 'gte', 'order']) chain[m] = () => chain;
  chain.range = range;
  return { supabase: { from: () => chain } };
});

import { fetchUsageEvents, summarizeUsage, type UsageEvent } from './usage';

const now = Date.parse('2026-12-14T12:00:00Z');
const ago = (days: number) => new Date(now - days * 86_400_000).toISOString();
const ev = (event: string, days: number, source: string | null = null, meta: Record<string, unknown> | null = null): UsageEvent =>
  ({ event, source, created_at: ago(days), meta });

describe('summarizeUsage', () => {
  it('räknar 30 och 90 dagar, olistade sidor och borttagna varor', () => {
    const s = summarizeUsage([
      ev('page_view', 1, '/lager'), ev('page_view', 40, '/lager'), ev('page_view', 70, '/recept'),
      ev('item_removed', 2, 'scan', { name: 'Mjölk' }), ev('item_removed', 3, 'scan', { name: 'Mjölk' }),
      ev('item_removed', 4, 'scan', { name: 'Ägg' }), ev('item_removed', 120, 'scan', { name: 'Gammal' }),
    ], now);
    expect(s.pages.find((r) => r.key === '/lager')).toEqual({ key: '/lager', d30: 1, d90: 2 });
    expect(s.actions[0]).toEqual({ key: 'item_removed', d30: 3, d90: 3 });
    expect(s.unusedPages).toContain('/recept');
    expect(s.unusedPages).not.toContain('/lager');
    expect(s.topRemoved[0]).toEqual({ name: 'Mjölk', count: 2 });
  });
});

describe('topRemoved och paginering', () => {
  it('räknar inte borttagningar äldre än 90 dagar', () => {
    const s = summarizeUsage([
      ev('item_removed', 100, 'scan', { name: 'Gammal' }), ev('item_removed', 100, 'scan', { name: 'Gammal' }),
      ev('item_removed', 5, 'scan', { name: 'Ny' }),
    ], now);
    expect(s.topRemoved).toEqual([{ name: 'Ny', count: 1 }]);
  });

  it('hämtar sidor om 1000 tills en sida är kortare', async () => {
    const full = Array.from({ length: 1000 }, () => ev('x', 1));
    range.mockResolvedValueOnce({ data: full, error: null })
      .mockResolvedValueOnce({ data: full.slice(0, 5), error: null });
    const rows = await fetchUsageEvents('hh');
    expect(rows).toHaveLength(1005);
    expect(range).toHaveBeenNthCalledWith(1, 0, 999);
    expect(range).toHaveBeenNthCalledWith(2, 1000, 1999);
  });
});
