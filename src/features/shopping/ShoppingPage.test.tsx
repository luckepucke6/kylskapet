// @vitest-environment jsdom
import { act, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, expect, it, vi } from 'vitest';
import { addItem } from '../inventory/api';
import { fetchProduct } from '../products/api';
import { ShoppingPage } from './ShoppingPage';

const state = vi.hoisted(() => ({ memoryReady: false, stockReady: false, lowStockReady: false }));
const lowStockNames = ['Te', 'Smör', 'Salt', 'Ris', 'Ost', 'Mjölk', 'Kaffe'];
const addShoppingItem = vi.fn();
vi.mock('../auth/useHousehold', () => ({ useHousehold: () => ({ householdId: 'hh' }) }));
vi.mock('../settings/hooks', () => ({
  useSettings: () => ({ settings: { allergies: [], diets: [], dislikes: [] }, ready: true }),
}));
vi.mock('../inventory/components/InventoryFrame', () => ({
  InventoryFrame: ({ children }: { children: ReactNode }) => children,
}));
vi.mock('./hooks', () => ({
  useShoppingItems: () => ({
    items: [{ id: '1', name: 'Mjöl', done: false }],
    addShoppingItem,
    toggleDone: vi.fn(),
    removeItem: vi.fn(),
  }),
}));
vi.mock('./useItemStaple', () => ({
  useItemStapleNames: () => ({ data: new Set(state.lowStockReady ? lowStockNames.map((name) => name.toLowerCase()) : []) }),
}));
vi.mock('../inventory/api', () => ({ addItem: vi.fn(), updateItem: vi.fn() }));
vi.mock('../products/api', () => ({
  fetchProduct: vi.fn(async (_householdId: string, barcode: string) => ({ barcode, packageWeightG: 500 })),
}));
vi.mock('../inventory/hooks', () => ({
  useItemMemory: () => ({
    memory: state.memoryReady ? [{ name_norm: 'mjöl', qty_type: 'level', place_id: 'p' }] : [],
  }),
  usePlaces: () => ({ places: [{ id: 'p', name: 'Skafferi' }] }),
  useStaples: () => ({ staples: [] }),
  useItems: () => ({
    refresh: vi.fn(),
    items: state.lowStockReady ? lowStockNames.map((name, index) => ({
      id: name,
      name,
      updated_at: `2026-12-0${index + 1}T12:00:00Z`,
      ...(name === 'Ost'
        ? { qty_type: 'weight', amount: 124, unit: 'g', barcode: '500' }
        : { qty_type: 'level', level: 1 }),
    })).reverse() : state.stockReady ? [
      { id: 'i', name: 'Mjöl', qty_type: 'weight', amount: 300, unit: 'g', place_id: 'p', category: 'dry' },
    ] : [],
  }),
}));

afterEach(() => {
  state.memoryReady = false;
  state.stockReady = false;
  state.lowStockReady = false;
  localStorage.removeItem('sk-putaway-mode');
  vi.unstubAllGlobals();
});

it('visar de fem äldsta förslagen först och fäller ut resten på begäran', async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  state.lowStockReady = true;
  const container = document.createElement('div');
  const root = createRoot(container);
  const client = new QueryClient();
  await act(async () => root.render(
    <QueryClientProvider client={client}><ShoppingPage /></QueryClientProvider>,
  ));
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
  const section = [...container.querySelectorAll('section')].find((element) => (
    element.querySelector('h2')?.textContent?.startsWith('Snart slut')
  ))!;
  const buttons = () => [...section.querySelectorAll('button')].map((button) => button.textContent);
  const click = (name: string) => act(async () => {
    [...section.querySelectorAll('button')].find((button) => button.textContent === name)!.click();
  });

  expect(buttons()).toEqual([...lowStockNames.slice(0, 5), 'Visa fler (2)']);
  expect(fetchProduct).toHaveBeenCalledWith('hh', '500', expect.any(AbortSignal));
  await click('Visa fler (2)');
  expect(buttons()).toEqual([...lowStockNames, 'Visa färre']);
  await click('Kaffe');
  expect(addShoppingItem).toHaveBeenCalledWith('Kaffe');
  await click('Visa färre');
  expect(buttons()).toEqual([...lowStockNames.slice(0, 5), 'Visa fler (2)']);
  act(() => root.unmount());
  client.clear();
});

it('behåller redigerat antal vid sent minnessvar men följer lagrets mängdtyp vid direktinläggning', async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  localStorage.setItem('sk-putaway-mode', 'now');
  const container = document.createElement('div');
  const root = createRoot(container);
  const client = new QueryClient();
  const render = () => act(async () => root.render(
    <QueryClientProvider client={client}><ShoppingPage /></QueryClientProvider>,
  ));
  const click = (label: string) => act(async () => container.querySelector<HTMLButtonElement>(`[aria-label="${label}"]`)!.click());
  const quantity = () => container.querySelector<HTMLInputElement>('[aria-labelledby="direct-putaway-title"] input')?.value;

  await render();
  await click('Bocka av Mjöl');
  await click('Öka');
  state.memoryReady = true;
  await render();
  expect(quantity()).toBe('2');
  state.stockReady = true;
  await render();
  expect(container.querySelector('[aria-label="Enhet för Mjöl"]')).not.toBeNull();
  expect(quantity()).toBe('500');
  const buttons = [...container.querySelectorAll('button')];
  await act(async () => buttons.find((button) => button.textContent === 'Lägg in')!.click());
  expect(addItem).toHaveBeenCalledWith(expect.objectContaining({ qty_type: 'weight', amount: 500, count: null }));
  act(() => root.unmount());
});
