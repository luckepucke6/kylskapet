// @vitest-environment jsdom
import { act, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ConfirmProvider } from '../../../lib/confirm';
import { setExpiry } from '../../../test/dateInput';
import type { Item, Place } from '../types';

const { updateItem, addItem, deleteItem, fetchItemMemory } = vi.hoisted(() => ({
  fetchItemMemory: vi.fn(),
  updateItem: vi.fn(),
  addItem: vi.fn(),
  deleteItem: vi.fn(),
}));

vi.mock('../../../lib/supabase', () => ({ supabase: {} }));
// Arket visas direkt utan animation
vi.mock('../../../components/Motion/BottomSheet', () => ({
  BottomSheet: ({ label, onClose, children }: {
    label: string;
    onClose: () => void;
    children: (close: () => void) => ReactNode;
  }) => <section role="dialog" aria-label={label}>{children(onClose)}</section>,
}));
vi.mock('../../auth/useHousehold', () => ({
  useHousehold: () => ({ householdId: 'hh-1', loading: false, error: null }),
}));
vi.mock('../../shopping/hooks', () => ({
  useShoppingItems: () => ({ items: [], loading: false, addShoppingItem: vi.fn() }),
}));
// Kortets egna frågor (minne) ska svara direkt så att uppdatering inte hänger
vi.mock('../api', () => ({ updateItem, addItem, deleteItem, fetchItemMemory }));

import { ItemList } from './ItemList';

const pantry: Place = { id: 'pantry-1', household_id: 'hh-1', name: 'Skafferi', kind: 'pantry', sort_order: 0 };
const fridge: Place = { id: 'fridge-1', household_id: 'hh-1', name: 'Kylen', kind: 'fridge', sort_order: 1 };
const item: Item = {
  id: 'item-1',
  household_id: 'hh-1',
  place_id: pantry.id,
  name: 'Pasta',
  category: 'dry',
  qty_type: 'count',
  level: null,
  count: 2,
  amount: null,
  unit: null,
  expires_on: null,
  barcode: null,
  image_url: null,
  nutrition: null,
  created_at: '2026-12-11T00:00:00Z',
  updated_at: '2026-12-11T00:00:00Z',
};

// Visar aktuell sökväg så att navigering kan kontrolleras
function Where() {
  return <span data-testid="path">{useLocation().pathname}</span>;
}

describe('Snabbval på varukort', () => {
  let container: HTMLDivElement;
  let root: Root;
  let queryClient: QueryClient;

  beforeEach(() => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    vi.resetAllMocks();
    updateItem.mockResolvedValue(item);
    addItem.mockResolvedValue(item);
    deleteItem.mockResolvedValue(undefined);
    fetchItemMemory.mockResolvedValue([]);
    queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    container = document.createElement('div');
    document.body.append(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
    queryClient.clear();
    vi.unstubAllGlobals();
  });

  async function render(current: Item = item) {
    await act(async () => root.render(
      <QueryClientProvider client={queryClient}>
        <ConfirmProvider>
          <MemoryRouter initialEntries={['/lager']}>
            <Where />
            <Routes>
              <Route path="*" element={<ItemList items={[current]} places={[pantry, fridge]} />} />
            </Routes>
          </MemoryRouter>
        </ConfirmProvider>
      </QueryClientProvider>,
    ));
  }

  const path = () => container.querySelector('[data-testid="path"]')?.textContent;
  const gear = () => container.querySelector<HTMLButtonElement>('button[aria-label="Snabbval för Pasta"]');
  const sheet = () => container.querySelector('[role="dialog"][aria-label="Snabbval för Pasta"]');
  const byText = (label: string) =>
    [...container.querySelectorAll('button')].find((b) => b.textContent?.trim() === label);
  const status = () => [...container.querySelectorAll('[role="status"]')].map((n) => n.textContent);

  // Låt asynkrona anrop (spara, uppdatera listor) bli klara
  const flush = () => act(async () => { await new Promise((r) => setTimeout(r, 0)); });

  async function openSheet() {
    await render();
    await act(async () => gear()!.click());
  }

  it('visar kugghjul som öppnar arket utan att kortets klick navigerar', async () => {
    await render();
    expect(gear()).not.toBeNull();
    expect(sheet()).toBeNull();
    await act(async () => gear()!.click());
    expect(sheet()).not.toBeNull();
    expect(path()).toBe('/lager');
  });

  it('flyttar till annan plats, stänger arket, visar kvitto och navigerar inte', async () => {
    await openSheet();
    await act(async () => byText('Kylen')!.click());
    await flush();
    expect(updateItem).toHaveBeenCalledExactlyOnceWith(item.id, { place_id: fridge.id });
    expect(sheet()).toBeNull();
    expect(status()).toContain('Flyttade Pasta till Kylen');
    expect(path()).toBe('/lager');
  });

  it('gör inget när nuvarande plats trycks', async () => {
    await openSheet();
    await act(async () => byText('Skafferi')!.click());
    expect(updateItem).not.toHaveBeenCalled();
    expect(sheet()).not.toBeNull();
  });

  it('Ångra flyttar tillbaka', async () => {
    await openSheet();
    await act(async () => byText('Kylen')!.click());
    await flush();
    updateItem.mockClear();
    await act(async () => byText('Ångra')!.click());
    await flush();
    expect(updateItem).toHaveBeenCalledExactlyOnceWith(item.id, { place_id: pantry.id });
  });

  it('sparar bäst före med date_kind best_before och rensar till null', async () => {
    await openSheet();
    setExpiry(container, '2026-12-30');
    await act(async () => {});
    expect(updateItem).toHaveBeenCalledWith(item.id, { expires_on: '2026-12-30', date_kind: 'best_before' });
    await act(async () => byText('Rensa')!.click());
    expect(updateItem).toHaveBeenLastCalledWith(item.id, { expires_on: null });
  });

  it('antalsstegaren går inte under 0', async () => {
    await render({ ...item, count: 1 });
    await act(async () => gear()!.click());
    const dialog = sheet()!;
    const minus = dialog.querySelector<HTMLButtonElement>('[aria-label="Minska"]')!;
    await act(async () => minus.click());
    expect(updateItem).toHaveBeenLastCalledWith(item.id, { count: 0 });
    expect(dialog.querySelector<HTMLButtonElement>('[aria-label="Minska"]')!.disabled).toBe(true);
    updateItem.mockClear();
    await act(async () => dialog.querySelector<HTMLButtonElement>('[aria-label="Minska"]')!.click());
    expect(updateItem).not.toHaveBeenCalled();
  });

  it('Ta bort + Ångra återskapar varan via addItem', async () => {
    await openSheet();
    await act(async () => byText('Ta bort')!.click());
    await flush();
    expect(deleteItem).toHaveBeenCalledExactlyOnceWith(item.id);
    expect(status()).toContain('Pasta borttagen');
    await act(async () => byText('Ångra')!.click());
    await flush();
    const { id, created_at, updated_at, ...input } = item;
    expect(addItem).toHaveBeenCalledExactlyOnceWith(input);
  });

  it('Redigera allt navigerar till /vara/{id}', async () => {
    await openSheet();
    await act(async () => byText('Redigera allt')!.click());
    expect(path()).toBe(`/vara/${item.id}`);
  });

  it('weight-vara saknar mängdkontroll i arket', async () => {
    await render({ ...item, qty_type: 'weight', count: null, amount: 500, unit: 'g' });
    await act(async () => gear()!.click());
    const dialog = sheet()!;
    expect(dialog.querySelector('[aria-label="Antal"]')).toBeNull();
    expect(dialog.querySelector('[aria-label="Minska"]')).toBeNull();
    expect(dialog.querySelector('[aria-label="Öka"]')).toBeNull();
  });
});
