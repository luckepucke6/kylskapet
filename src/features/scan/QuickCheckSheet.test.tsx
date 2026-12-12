// @vitest-environment jsdom
import { act, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { keys } from '../../lib/queryKeys';
import type { Item, Place } from '../inventory/types';
import type { Product } from '../products/types';
import { NUTRITION_UNCERTAIN_TEXT } from '../products/nutritionStatus';

const { addScannedItems, deleteItem, updateItem, lookupProduct, useItems, usePlaces } = vi.hoisted(() => ({
  addScannedItems: vi.fn(),
  deleteItem: vi.fn(),
  updateItem: vi.fn(),
  lookupProduct: vi.fn(),
  useItems: vi.fn(),
  usePlaces: vi.fn(),
}));

vi.mock('../../lib/supabase', () => ({ supabase: {} }));
// Behåll innehållet och stängningsknappen utan att vänta på arkets animation.
vi.mock('../../components/Motion/BottomSheet', () => ({
  BottomSheet: ({ label, onClose, children }: {
    label: string;
    onClose: () => void;
    children: (close: () => void) => ReactNode;
  }) => <section role="dialog" aria-label={label}>{children(onClose)}</section>,
}));
vi.mock('../auth/useHousehold', () => ({
  useHousehold: () => ({ householdId: 'hh-1', loading: false, error: null }),
}));
vi.mock('../inventory/api', () => ({ deleteItem, updateItem }));
vi.mock('../inventory/hooks', () => ({ useItems, usePlaces }));
vi.mock('../settings/hooks', () => ({
  useSettings: () => ({
    settings: { allergies: ['gluten'], diets: [], dislikes: [] },
    ready: true,
    error: null,
  }),
}));
vi.mock('../products/lookup', async (importOriginal) => ({
  ...await importOriginal<typeof import('../products/lookup')>(),
  lookupProduct,
}));
vi.mock('./api', () => ({ addScannedItems }));

import { QuickCheckSheet } from './QuickCheckSheet';

const barcode = '7312345678901';
const pantry: Place = { id: 'pantry-1', household_id: 'hh-1', name: 'Skafferi', kind: 'pantry', sort_order: 0 };
const product: Product = {
  householdId: 'hh-1',
  barcode,
  name: 'Knäckebröd',
  brand: 'Testbageriet',
  searchTerms: ['knäckebröd'],
  baseNutrition: { kcal: 350, protein: 10, carbs: 70, fat: 3, sugar: 2, salt: 1, fiber: 5 },
  nutriscore: 'b',
  nova: 2,
  packageWeightG: 500,
  defaultPlaceId: null,
  defaultLocation: 'pantry',
  category: 'bread',
  imageUrl: null,
  allergens: ['gluten'],
  traces: [],
  ingredientsText: 'Rågmjöl, salt',
  ingredientsKnown: true,
  source: 'off',
  nutritionStatus: 'ok',
};
const item: Item = {
  id: 'item-1',
  household_id: 'hh-1',
  place_id: pantry.id,
  name: product.name,
  category: 'bread',
  qty_type: 'count',
  level: null,
  count: 2,
  amount: null,
  unit: null,
  expires_on: null,
  barcode,
  image_url: null,
  nutrition: null,
  created_at: '2026-12-11T00:00:00Z',
  updated_at: '2026-12-11T00:00:00Z',
};

describe('QuickCheckSheet', () => {
  let container: HTMLDivElement;
  let root: Root;
  let queryClient: QueryClient;
  const onClose = vi.fn();

  beforeEach(() => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    vi.resetAllMocks();
    lookupProduct.mockResolvedValue({ status: 'hit', product, from: 'cache' });
    useItems.mockReturnValue({ items: [], loading: false, error: null });
    usePlaces.mockReturnValue({ places: [pantry], loading: false, error: null });
    queryClient = new QueryClient();
    container = document.createElement('div');
    document.body.append(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
    queryClient.clear();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  async function render() {
    await act(async () => root.render(
      <QueryClientProvider client={queryClient}>
        <QuickCheckSheet barcode={barcode} onClose={onClose} />
      </QueryClientProvider>,
    ));
  }

  function button(label: string) {
    return [...container.querySelectorAll('button')].find((candidate) => candidate.textContent?.trim() === label);
  }

  it('visar produkt, näringsvärden, omdöme och allergivarning vid träff', async () => {
    await render();

    expect(lookupProduct).toHaveBeenCalledExactlyOnceWith(barcode, {
      householdId: 'hh-1',
      signal: expect.any(AbortSignal),
    });
    expect(container.querySelector('[role="dialog"]')?.getAttribute('aria-label')).toBe('Snabbkoll');
    expect(container.querySelector('h3')?.textContent).toBe(product.name);
    expect(container.textContent).toContain(product.brand);
    expect(container.textContent).toContain(barcode);
    const nutrients = [...container.querySelectorAll('li')].map((row) => row.textContent);
    expect(nutrients).toEqual(expect.arrayContaining(['Energi350 kcal', 'Protein10 g', 'Kolhydrater70 g', 'Fett3 g']));
    expect(container.textContent).toContain('Bra val');
    expect(container.querySelector('[role="alert"]')?.textContent).toContain('gluten/vete');
    expect(button('+1 i skafferiet')?.disabled).toBe(false);
    expect(button('-1 / Ta bort')).toBeUndefined();
  });

  it('visar osäker näringsstatus i panelen', async () => {
    lookupProduct.mockResolvedValue({
      status: 'hit', product: { ...product, nutritionStatus: 'suspect' }, from: 'off',
    });
    await render();

    expect(container.textContent).toContain(NUTRITION_UNCERTAIN_TEXT);
    expect(container.textContent).not.toContain('Bra val');
  });

  it('visar den okända koden och låter användaren stänga arket', async () => {
    lookupProduct.mockResolvedValue({ status: 'unknown', barcode });
    useItems.mockReturnValue({ items: [item], loading: false, error: null });
    await render();

    expect(container.textContent).toContain('Okänd streckkod');
    expect(container.textContent).toContain(barcode);
    expect(container.textContent).toContain('Produkten kunde inte hittas.');
    expect([...container.querySelectorAll('button')].map((node) => node.textContent)).toEqual(['Rädda', 'Stäng']);
    act(() => button('Stäng')?.click());
    expect(onClose).toHaveBeenCalledOnce();
  });

  it('öppnar räddningsformuläret för en okänd kod när användaren klickar på Rädda', async () => {
    lookupProduct.mockResolvedValue({ status: 'unknown', barcode });
    await render();

    act(() => button('Rädda')?.click());

    expect([...container.querySelectorAll('h2')].map((node) => node.textContent)).toContain('Rädda okänd vara');
    expect(container.textContent).toContain(barcode);
    expect(button('Fota förpackningen')?.disabled).toBe(false);
    expect(button('Fyll i själv')?.disabled).toBe(false);
  });

  it('lägger till en vara i skafferiet och uppdaterar lagerfrågan', async () => {
    const invalidateQueries = vi.spyOn(queryClient, 'invalidateQueries');
    await render();
    await act(async () => button('+1 i skafferiet')?.click());

    expect(addScannedItems).toHaveBeenCalledExactlyOnceWith([{
      householdId: 'hh-1',
      barcode,
      placeId: pantry.id,
      name: product.name,
      category: product.category,
      imageUrl: null,
      scans: 1,
      qtyType: 'count',
      count: 1,
      level: 4,
      amount: null,
      unit: null,
      expiresOn: null,
    }], expect.any(String));
    expect(invalidateQueries).toHaveBeenCalledWith({ queryKey: keys.items('hh-1') });
    expect(container.querySelector('[role="status"]')?.textContent).toContain('lagts till i skafferiet');
  });

  it('inaktiverar plusknappen när skafferiplatsen saknas', async () => {
    usePlaces.mockReturnValue({ places: [], loading: false, error: null });
    await render();

    expect(button('+1 i skafferiet')?.disabled).toBe(true);
    act(() => button('+1 i skafferiet')?.click());
    expect(addScannedItems).not.toHaveBeenCalled();
  });

  it.each([
    { count: 2, message: 'Antalet har minskats med ett.' },
    { count: 1, message: 'Varan har tagits bort.' },
  ])('minskar saldot eller tar bort sista exemplaret när antalet är $count', async ({ count, message }) => {
    const invalidateQueries = vi.spyOn(queryClient, 'invalidateQueries');
    useItems.mockReturnValue({ items: [{ ...item, count }], loading: false, error: null });
    await render();
    await act(async () => button('-1 / Ta bort')?.click());

    if (count === 2) {
      expect(updateItem).toHaveBeenCalledExactlyOnceWith(item.id, { count: 1 });
      expect(deleteItem).not.toHaveBeenCalled();
    } else {
      expect(deleteItem).toHaveBeenCalledExactlyOnceWith(item.id);
      expect(updateItem).not.toHaveBeenCalled();
    }
    expect(invalidateQueries).toHaveBeenCalledWith({ queryKey: keys.items('hh-1') });
    expect(container.querySelector('[role="status"]')?.textContent).toBe(message);
  });
});
