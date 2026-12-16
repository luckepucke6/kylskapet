// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import { expect, it, vi } from 'vitest';
import { keys } from '../../lib/queryKeys';
import { fetchPlaces } from './api';
import { PrintPage } from './PrintPage';
import type { Item, Place } from './types';

const householdId = 'hh-1';

vi.mock('../auth/useHousehold', () => ({
  useHousehold: () => ({ householdId, loading: false, error: null }),
}));

vi.mock('./api', () => ({ fetchPlaces: vi.fn() }));

const spice: Place = { id: 'spice-1', household_id: householdId, name: 'Kryddor', kind: 'spice', sort_order: 1 };
const emptySpice: Place = { ...spice, id: 'spice-2', name: 'Tom kryddplats', sort_order: 2 };
const pepper: Item = {
  id: 'item-1', household_id: householdId, place_id: spice.id, name: 'Svartpeppar', category: 'spice',
  qty_type: 'count', count: 1, level: null, amount: null, unit: null, expires_on: null,
  barcode: null, image_url: null, nutrition: null,
  created_at: '2026-12-12T00:00:00Z', updated_at: '2026-12-12T00:00:00Z',
};

it('exporterar kryddvaror och tomma kryddplatser även med en filtrerad lista i cachen', async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
  vi.mocked(fetchPlaces).mockResolvedValue([spice, emptySpice]);
  const createObjectURL = vi.fn<(blob: Blob) => string>(() => 'blob:lager');
  vi.stubGlobal('URL', Object.assign(class extends URL {}, { createObjectURL, revokeObjectURL: vi.fn() }));
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
  const queryClient = new QueryClient({ defaultOptions: { queries: { staleTime: Infinity } } });
  // Platslistan kan ha hämtats innan kryddvaran lades till.
  queryClient.setQueryData(keys.places(householdId), []);
  queryClient.setQueryData(keys.items(householdId), [pepper]);
  queryClient.setQueryData(keys.staples(householdId), []);
  const container = document.createElement('div');
  document.body.appendChild(container);
  const root = createRoot(container);

  try {
    await act(async () => root.render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter><PrintPage /></MemoryRouter>
      </QueryClientProvider>,
    ));
    await act(async () => vi.advanceTimersByTimeAsync(1));

    expect(fetchPlaces).toHaveBeenCalledExactlyOnceWith(householdId, { hideEmptySpice: false });
    const preview = container.querySelector('.inventory-print-preview')?.textContent;
    expect(preview).toContain('Svartpeppar');
    expect(preview).not.toContain('Tom kryddplats');

    const download = [...container.querySelectorAll('button')].find((button) => button.textContent === 'Ladda ner');
    expect(download?.disabled).toBe(false);
    act(() => download!.click());
    const blob = createObjectURL.mock.calls[0][0];
    const exported = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(reader.error);
      reader.readAsText(blob);
    });
    expect(exported).toContain('Kryddor\n- Svartpeppar: 1 st');
    expect(exported).toContain('Tom kryddplats');
    expect(container.querySelector('.inventory-print-content')?.textContent).toBe(exported);
  } finally {
    act(() => root.unmount());
    queryClient.clear();
    container.remove();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    vi.useRealTimers();
  }
});
