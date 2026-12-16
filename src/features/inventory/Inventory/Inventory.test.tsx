// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { StrictMode, act } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { keys } from '../../../lib/queryKeys';
import { track } from '../../../lib/track';
import { addShoppingItem } from '../../shopping/api';
import { deleteItem, updateItem } from '../api';
import type { Item, Place } from '../types';
import { Inventory } from '.';

const householdId = 'hushåll';
const places: Place[] = [
  { id: 'kyl', name: 'Kyl', kind: 'fridge', household_id: householdId, sort_order: 0 },
  { id: 'skafferi', name: 'Skafferi', kind: 'pantry', household_id: householdId, sort_order: 1 },
  { id: 'frys', name: 'Frys', kind: 'freezer', household_id: householdId, sort_order: 2 },
];

function makeItem(id: string, name: string, overrides: Partial<Item> = {}): Item {
  return {
    id, name, household_id: householdId, place_id: 'kyl', category: 'dairy',
    qty_type: 'level', level: 4, count: null, amount: null, unit: null,
    expires_on: null, barcode: null, image_url: null, nutrition: null,
    created_at: '2026-12-01', updated_at: '2026-12-01',
    ...overrides,
  };
}

const cheese = makeItem('ost', 'Ost');
let storedItems: Item[];

vi.mock('../../auth/useHousehold', () => ({
  useHousehold: () => ({ householdId, loading: false, error: null }),
}));

vi.mock('../api', () => ({
  getPlaces: async () => places,
  fetchItems: async () => storedItems,
  fetchStaples: async () => [],
  updateItem: vi.fn(async (id, patch) => {
    storedItems = storedItems.map((item) => item.id === id ? { ...item, ...patch } : item);
    return storedItems.find((item) => item.id === id);
  }),
  deleteItem: vi.fn(async (id) => {
    storedItems = storedItems.filter((item) => item.id !== id);
  }),
}));

vi.mock('../../shopping/api', () => ({
  fetchShoppingItems: async () => [],
  addShoppingItem: vi.fn(async () => undefined),
}));

vi.mock('../../../lib/track', () => ({ track: vi.fn() }));

describe('inventering plats för plats', () => {
  let container: HTMLDivElement;
  let root: ReturnType<typeof createRoot>;
  let queryClient: QueryClient;

  beforeEach(() => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    vi.clearAllMocks();
    queryClient = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: Infinity } } });
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => root.unmount());
    queryClient.clear();
    container.remove();
    vi.unstubAllGlobals();
  });

  function render(items: Item[]) {
    storedItems = items;
    queryClient.setQueryData(keys.places(householdId), places);
    queryClient.setQueryData(keys.items(householdId), items);
    act(() => root.render(
      <StrictMode>
        <QueryClientProvider client={queryClient}>
          <MemoryRouter initialEntries={['/inventera']}>
            <Routes>
              <Route path="/inventera" element={<Inventory />} />
              <Route path="/" element={<h1>Startsida</h1>} />
            </Routes>
          </MemoryRouter>
        </QueryClientProvider>
      </StrictMode>,
    ));
  }

  async function click(label: string) {
    const control = [...container.querySelectorAll<HTMLElement>('button, a')]
      .find((element) => (element.getAttribute('aria-label') ?? element.textContent) === label);
    expect(control, label).toBeDefined();
    await act(async () => control!.click());
  }

  function expectReview(name: string, remaining: string, reviewed: number) {
    expect(container.querySelector('article h3')?.textContent).toBe(name);
    expect(container.querySelector('[role="status"]')?.textContent).toBe(remaining);
    expect(container.querySelector('[role="progressbar"]')?.getAttribute('aria-valuenow')).toBe(String(reviewed));
  }

  it('sorterar efter datum, sparar svaren och loggar en gång per färdig plats', async () => {
    render([
      cheese,
      makeItem('ägg', 'Ägg', { qty_type: 'count', count: 2, level: null, expires_on: '2026-12-22' }),
      makeItem('fil', 'Fil', { expires_on: '2026-12-20' }),
      makeItem('mjölk', 'Mjölk', { expires_on: '2026-12-16' }),
      makeItem('ris', 'Ris', { place_id: 'skafferi' }),
    ]);

    expect(container.textContent).toContain('Välj plats');
    expect(container.textContent).toContain('Skafferi1 vara');
    expect(container.textContent).not.toContain('Frys');
    await click('Kyl4 varor');
    expectReview('Mjölk', '4 kvar av 4', 0);

    await click('Stämmer');
    expectReview('Fil', '3 kvar av 4', 1);
    await click('Under hälften');
    expect(updateItem).toHaveBeenCalledExactlyOnceWith('fil', { level: 2 });
    expectReview('Ägg', '2 kvar av 4', 2);

    await click('Öka');
    await click('Spara antal');
    expect(updateItem).toHaveBeenLastCalledWith('ägg', { count: 3 });
    expectReview('Ost', '1 kvar av 4', 3);

    await click('Finns inte');
    expect(deleteItem).toHaveBeenCalledExactlyOnceWith(cheese.id);
    expect(container.querySelector('[role="dialog"]')?.textContent).toContain('Vill du lägga Ost på inköpslistan?');
    expect(track).not.toHaveBeenCalled();

    await click('Ja');
    expect(addShoppingItem).toHaveBeenCalledExactlyOnceWith(householdId, 'Ost', { itemId: cheese.id });
    expect(container.textContent).toContain('Klart för Kyl');
    expect(container.querySelector('[role="status"]')?.textContent).toBe('0 kvar av 4');
    expect([...container.querySelectorAll('li')].map((element) => element.textContent)).toEqual([
      '1 stämde', '2 ändrades', '1 saknades',
    ]);
    expect(track).toHaveBeenCalledExactlyOnceWith('inventory_count', 'inventory', {
      plats: 'Kyl', stämde: 1, ändrades: 2, saknades: 1,
    });

    await click('Nästa plats');
    expect(container.textContent).not.toContain('Kyl');
    expect(track).toHaveBeenCalledTimes(1);
    await click('Skafferi1 vara');
    await click('Stämmer');
    expect(track).toHaveBeenCalledTimes(2);
    expect(track).toHaveBeenLastCalledWith('inventory_count', 'inventory', {
      plats: 'Skafferi', stämde: 1, ändrades: 0, saknades: 0,
    });
  });

  it('hoppar över inköpsfrågan när ett exemplar finns på en annan plats', async () => {
    render([cheese, makeItem('extra', 'Ost', { place_id: 'skafferi' })]);
    await click('Kyl1 vara');
    await click('Finns inte');

    expect(deleteItem).toHaveBeenCalledExactlyOnceWith(cheese.id);
    expect(container.querySelector('[role="dialog"]')).toBeNull();
    expect(container.textContent).toContain('Klart för Kyl');
  });

  it('räknar och granskar bara tillgängliga varor', async () => {
    const depleted = [
      makeItem('ägg', 'Ägg', { qty_type: 'count', count: 0, level: null }),
      makeItem('mjöl', 'Mjöl', { qty_type: 'weight', amount: 0, unit: 'g', level: null }),
      makeItem('fil', 'Fil', { level: 0 }),
    ];
    render([
      ...depleted,
      ...depleted.map((item) => ({ ...item, id: `frys-${item.id}`, place_id: 'frys' })),
      cheese,
      makeItem('ris', 'Ris', { place_id: 'skafferi' }),
    ]);

    expect(container.textContent).not.toContain('Frys');
    await click('Kyl1 vara');
    expectReview('Ost', '1 kvar av 1', 0);
    await click('Stämmer');
    expect(container.querySelector('article')).toBeNull();
    expect(container.textContent).toContain('Klart för Kyl');
  });

  it('hoppar över en köad vara som tar slut under granskningen', async () => {
    const milk = makeItem('mjölk', 'Mjölk', { level: 1 });
    render([cheese, milk]);
    await click('Kyl2 varor');
    expectReview('Ost', '2 kvar av 2', 0);

    await act(async () => {
      queryClient.setQueryData(keys.items(householdId), [cheese, { ...milk, level: 0 }]);
    });

    await click('Stämmer');
    expect(container.querySelector('article')).toBeNull();
    expect(container.textContent).toContain('Klart för Kyl');
  });

  it.each(['nivå', 'antal', 'borttagning'])('visar fel vid %s och låter användaren gå till nästa plats', async (action) => {
    const item = action === 'antal' ? makeItem('ägg', 'Ägg', { qty_type: 'count', count: 2, level: null }) : cheese;
    render([item, makeItem('ris', 'Ris', { place_id: 'skafferi' })]);
    const message = 'Tillfälligt sparfel.';
    await click('Kyl1 vara');

    if (action === 'borttagning') {
      vi.mocked(deleteItem).mockRejectedValueOnce(new Error(message));
      await click('Finns inte');
    } else {
      vi.mocked(updateItem).mockRejectedValueOnce(new Error(message));
      if (action === 'antal') {
        await click('Öka');
        await click('Spara antal');
      } else {
        await click('Behöver påfyllas');
      }
    }

    expect(container.querySelector('[role="alert"]')?.textContent).toBe(message);
    expectReview(item.name, '1 kvar av 1', 0);
    if (action === 'antal') await click('Minska');
    await click('Stämmer');
    await click('Nästa plats');

    expect(container.querySelector('[role="alert"]')).toBeNull();
    await click('Skafferi1 vara');
    expectReview('Ris', '1 kvar av 1', 0);
  });

  it('stannar kvar vid sparfel och behåller den sparade ändringen efter avbrott', async () => {
    render([makeItem('fil', 'Fil', { expires_on: '2026-12-20' }), cheese]);
    vi.mocked(updateItem).mockRejectedValueOnce(new Error('Tillfälligt sparfel.'));
    await click('Kyl2 varor');
    await click('Behöver påfyllas');
    expect(container.querySelector('[role="alert"]')?.textContent).toBe('Tillfälligt sparfel.');
    expectReview('Fil', '2 kvar av 2', 0);

    await click('Behöver påfyllas');
    expectReview('Ost', '1 kvar av 2', 1);
    await click('Avbryt');
    expect(container.textContent).toBe('Startsida');
    expect(storedItems.find(({ id }) => id === 'fil')?.level).toBe(1);
    expect(track).not.toHaveBeenCalled();
  });
});
