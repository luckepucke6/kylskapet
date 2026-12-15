// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { expect, it, vi } from 'vitest';
import { ItemCard } from '../../components/ItemCard';
import { keys } from '../../lib/queryKeys';
import { useItemStapleNames } from './useItemStaple';

const db = vi.hoisted(() => ({ isStaple: false, from: vi.fn(), update: vi.fn(), eq: vi.fn() }));
vi.mock('../../lib/supabase', () => ({ supabase: { from: db.from } }));
vi.mock('../auth/useHousehold', () => ({ useHousehold: () => ({ householdId: 'hh' }) }));

it('markerar och avmarkerar basvaran från kortet och uppdaterar delad cache', async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  const read = {
    eq: vi.fn().mockReturnThis(),
    order: vi.fn().mockReturnThis(),
    range: vi.fn(async () => ({ data: db.isStaple ? [{ name_norm: 'havre mjölk' }] : [], error: null })),
  };
  db.eq.mockReturnThis();
  db.update.mockImplementation(({ is_staple }: { is_staple: boolean }) => ({
    eq: db.eq,
    select: () => ({
      single: async () => {
        db.isStaple = is_staple;
        return { data: { name_norm: 'havre mjölk' }, error: null };
      },
    }),
  }));
  db.from.mockReturnValue({ select: () => read, update: db.update });
  const client = new QueryClient();
  const invalidate = vi.spyOn(client, 'invalidateQueries');
  const container = document.createElement('div');
  const root = createRoot(container);
  const openCard = vi.fn();
  function ShoppingStapleState() {
    const { data } = useItemStapleNames('hh');
    return <output>{String(data?.has('havre mjölk'))}</output>;
  }
  const button = () => container.querySelector<HTMLButtonElement>('[aria-pressed]')!;
  // React Query levererar cacheändringar asynkront till båda läsarna.
  const expectFlag = (value: boolean) => act(async () => {
    await vi.waitFor(() => expect(client.getQueryData(
      [...keys.itemMemory('hh'), 'stapleNames'],
    )).toEqual(new Set(value ? ['havre mjölk'] : [])));
    await new Promise((resolve) => setTimeout(resolve, 0));
  });

  try {
    await act(async () => root.render(
      <QueryClientProvider client={client}>
        <ItemCard namn={'Havre  MJO\u0308LK'} kategori="dry" plats="Skafferi" onAddToList={vi.fn()} onClick={openCard} />
        <ShoppingStapleState />
      </QueryClientProvider>,
    ));
    await expectFlag(false);
    for (const value of [true, false]) {
      await act(async () => button().click());
      await expectFlag(value);
      expect(button().getAttribute('aria-pressed')).toBe(String(value));
      expect(container.querySelector('output')?.textContent).toBe(String(value));
    }
    expect(db.from).toHaveBeenCalledWith('item_memory');
    expect(db.update.mock.calls).toEqual([[{ is_staple: true }], [{ is_staple: false }]]);
    expect(db.eq.mock.calls).toEqual([
      ['household_id', 'hh'], ['name_norm', 'havre mjölk'],
      ['household_id', 'hh'], ['name_norm', 'havre mjölk'],
    ]);
    expect(invalidate).toHaveBeenCalledTimes(2);
    expect(invalidate).toHaveBeenCalledWith({ queryKey: keys.itemMemory('hh') });
    expect(openCard).not.toHaveBeenCalled();
  } finally {
    act(() => root.unmount());
    client.clear();
    vi.unstubAllGlobals();
  }
});
