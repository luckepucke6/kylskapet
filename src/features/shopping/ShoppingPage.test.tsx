// @vitest-environment jsdom
import { act, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, expect, it, vi } from 'vitest';
import { addItem } from '../inventory/api';
import { ShoppingPage } from './ShoppingPage';

const state = vi.hoisted(() => ({ memoryReady: false, stockReady: false }));
vi.mock('../auth/useHousehold', () => ({ useHousehold: () => ({ householdId: 'hh' }) }));
vi.mock('../settings/hooks', () => ({
  useSettings: () => ({ settings: { allergies: [], diets: [], dislikes: [] }, ready: true }),
}));
vi.mock('../inventory/components/InventoryFrame', () => ({
  InventoryFrame: ({ children }: { children: ReactNode }) => children,
}));
vi.mock('./hooks', () => ({
  useShoppingItems: () => ({ items: [{ id: '1', name: 'Mjöl', done: false }], toggleDone: vi.fn(), removeItem: vi.fn() }),
}));
vi.mock('../inventory/api', () => ({ addItem: vi.fn(), updateItem: vi.fn() }));
vi.mock('../inventory/hooks', () => ({
  useItemMemory: () => ({
    memory: state.memoryReady ? [{ name_norm: 'mjöl', qty_type: 'level', place_id: 'p' }] : [],
  }),
  usePlaces: () => ({ places: [{ id: 'p', name: 'Skafferi' }] }),
  useStaples: () => ({ staples: [] }),
  useItems: () => ({
    refresh: vi.fn(),
    items: state.stockReady ? [{ id: 'i', name: 'Mjöl', qty_type: 'weight', amount: 300, unit: 'g', place_id: 'p', category: 'dry' }] : [],
  }),
}));

afterEach(() => {
  localStorage.removeItem('sk-putaway-mode');
  vi.unstubAllGlobals();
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
