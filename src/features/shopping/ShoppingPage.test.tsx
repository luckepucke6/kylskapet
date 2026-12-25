// @vitest-environment jsdom
import { act, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, expect, it, vi } from 'vitest';
import { addItem } from '../inventory/api';
import { fetchProduct } from '../products/api';
import { ShoppingPage } from './ShoppingPage';

const state = vi.hoisted(() => ({
  memoryReady: false, stockReady: false, lowStockReady: false, shoppingError: null as string | null,
}));
const lowStockNames = ['Te', 'Smör', 'Salt', 'Ris', 'Ost', 'Mjölk', 'Kaffe'];
const addShoppingItem = vi.fn();
vi.mock('../auth/useHousehold', () => ({ useHousehold: () => ({ householdId: 'hh' }) }));
vi.mock('../settings/hooks', () => ({
  useSettings: () => ({ settings: { allergies: [], diets: [], dislikes: [] }, ready: true }),
}));
vi.mock('../inventory/components/InventoryFrame', () => ({
  InventoryFrame: ({ children }: { children: ReactNode }) => children,
  ErrorMessage: ({ children }: { children: ReactNode }) => <p role="alert">{children}</p>,
}));
vi.mock('./hooks', () => ({
  useShoppingItems: () => ({
    items: [{ id: '1', name: 'Mjöl', done: false }],
    error: state.shoppingError,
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
  state.shoppingError = null;
  addShoppingItem.mockReset();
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

// Ritar sidan och ger hjälpare för att skriva i fältet och skicka formuläret
async function renderAddForm() {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  const container = document.createElement('div');
  const root = createRoot(container);
  const client = new QueryClient();
  await act(async () => root.render(
    <QueryClientProvider client={client}><ShoppingPage /></QueryClientProvider>,
  ));
  const input = () => container.querySelector<HTMLInputElement>('[aria-label="Lägg till vara på inköpslistan"]')!;
  const type = (value: string) => act(async () => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input(), value);
    input().dispatchEvent(new Event('input', { bubbles: true }));
  });
  const send = () => input().form!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
  const submit = () => act(async () => { send(); });
  const alerts = () => [...container.querySelectorAll('[role="alert"]')].map((node) => node.textContent);
  const unmount = () => {
    act(() => root.unmount());
    client.clear();
  };
  return { input, type, send, submit, alerts, unmount };
}

it('skickar bara ett anrop vid två snabba submit', async () => {
  let finish!: () => void;
  addShoppingItem.mockReturnValue(new Promise<void>((resolve) => { finish = resolve; }));
  const page = await renderAddForm();
  await page.type('Ägg');
  await act(async () => { page.send(); page.send(); });
  expect(addShoppingItem).toHaveBeenCalledExactlyOnceWith('Ägg');
  await act(async () => finish());
  expect(page.input().value).toBe('');
  page.unmount();
});

it('stoppar en dubblett och behåller texten', async () => {
  const page = await renderAddForm();
  await page.type(' MJOL ');
  await page.submit();
  expect(addShoppingItem).not.toHaveBeenCalled();
  expect(page.alerts()).toEqual(['MJOL finns redan på listan.']);
  expect(page.input().value).toBe(' MJOL ');
  page.unmount();
});

it('stoppar namn över 100 tecken men släpper igenom exakt 100', async () => {
  const page = await renderAddForm();
  await page.type('a'.repeat(101));
  await page.submit();
  expect(addShoppingItem).not.toHaveBeenCalled();
  expect(page.alerts()).toEqual(['Namnet är för långt. Högst 100 tecken.']);
  await page.type('a'.repeat(100));
  await page.submit();
  expect(addShoppingItem).toHaveBeenCalledExactlyOnceWith('a'.repeat(100));
  page.unmount();
});

it('visar samma fel bara en gång när även hooken rapporterar det', async () => {
  const message = 'Kunde inte lägga till varan.';
  addShoppingItem.mockImplementation(async () => {
    state.shoppingError = message;
    throw new Error(message);
  });
  const page = await renderAddForm();
  await page.type('Ägg');
  await page.submit();
  expect(page.alerts()).toEqual([message]);
  page.unmount();
});
