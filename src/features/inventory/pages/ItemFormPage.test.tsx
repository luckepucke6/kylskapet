// @vitest-environment jsdom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Item, Place } from '../types';

const { updateItem, addItem, saveProduct, rememberPlacement, lookupProduct, household, rpc } = vi.hoisted(() => ({
  lookupProduct: vi.fn(),
  household: { id: 'hh-1' },
  updateItem: vi.fn(),
  addItem: vi.fn(),
  saveProduct: vi.fn(),
  rememberPlacement: vi.fn(),
  rpc: vi.fn(),
}));

const place: Place = { id: 'pantry-1', household_id: 'hh-1', name: 'Skafferi', kind: 'pantry', sort_order: 0 };
const barcode = '7312345678901';
const item: Item = {
  id: 'item-1', household_id: 'hh-1', place_id: place.id, name: 'Knäckebröd', category: 'bread',
  qty_type: 'level', level: 4, count: null, amount: null, unit: null, expires_on: null,
  barcode, image_url: null, nutrition: null, created_at: '2026-12-01', updated_at: '2026-12-01',
};
let items: Item[] = [item];

vi.mock('../../../lib/supabase', () => ({ supabase: { rpc } }));
vi.mock('../../auth/useHousehold', () => ({
  useHousehold: () => ({ householdId: household.id, loading: false, error: null }),
}));
vi.mock('../hooks', () => ({
  usePlaces: () => ({ places: [place], loading: false, error: null }),
  useItems: () => ({ items, loading: false, error: null }),
}));
vi.mock('../../settings/hooks', () => ({
  useSettings: () => ({ settings: { allergies: [], diets: [], dislikes: [] }, ready: true, error: null }),
}));
vi.mock('../../shopping/RestockPrompt', () => ({
  useRestockPrompt: () => ({ askRestock: vi.fn(async () => undefined), dialog: null }),
}));
vi.mock('../api', () => ({ addItem, updateItem, deleteItem: vi.fn() }));
vi.mock('../../products/api', () => ({ saveProduct, rememberPlacement }));
vi.mock('../../products/lookup', () => ({ lookupProduct, productToScanned: vi.fn() }));
vi.mock('../../../components/BarcodeScanner/BarcodeScanner', () => ({ BarcodeScanner: () => null }));

import { ItemFormPage } from './ItemFormPage';

describe('ItemFormPage: använd även nästa gång', () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    vi.clearAllMocks();
    items = [item];
    household.id = 'hh-1';
    updateItem.mockImplementation(async (_id: string, input: Partial<Item>) => ({ ...item, ...input }));
    rpc.mockImplementation((_name: string, { item_input }: { item_input: Partial<Item> }) => ({
      single: async () => ({ data: { ...items[0], ...item_input }, error: null }),
    }));
    saveProduct.mockResolvedValue({});
    container = document.createElement('div');
    document.body.append(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
    vi.unstubAllGlobals();
  });

  async function render() {
    await act(async () => root.render(
      <QueryClientProvider client={new QueryClient()}>
        <MemoryRouter initialEntries={['/vara/item-1']}>
          <Routes>
            <Route path="/vara/:id" element={<ItemFormPage />} />
            <Route path="/plats/:placeId" element={<p>Platssida</p>} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>,
    ));
  }

  const checkbox = () => container.querySelector<HTMLInputElement>('input[type="checkbox"]');
  const barcodeInput = () => container.querySelector<HTMLInputElement>('input[aria-label="Streckkod"]')!;

  function setValue(input: HTMLInputElement, value: string) {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, value);
    input.dispatchEvent(new Event('input', { bubbles: true }));
  }

  async function submit() {
    await act(async () => {
      container.querySelector('form')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    });
  }

  it('syns bara med giltig streckkod', async () => {
    await render();
    expect(checkbox()).not.toBeNull();

    await act(async () => setValue(barcodeInput(), '12ab'));
    expect(checkbox()).toBeNull();

    await act(async () => setValue(barcodeInput(), barcode));
    expect(checkbox()).not.toBeNull();
  });

  it('är avstängd som standard och ändrar då bara den valda posten', async () => {
    await render();
    expect(checkbox()?.checked).toBe(false);

    await submit();

    expect(updateItem).toHaveBeenCalledOnce();
    expect(saveProduct).not.toHaveBeenCalled();
    expect(container.textContent).toContain('Platssida');
  });

  it('sparar produktnamnet när rutan är ikryssad', async () => {
    await render();
    await act(async () => checkbox()!.click());

    await submit();

    expect(updateItem).toHaveBeenCalledOnce();
    expect(saveProduct).toHaveBeenCalledWith(expect.objectContaining({ barcode, householdId: 'hh-1', name: 'Knäckebröd' }));
  });

  it('ger omförsök för enbart produkten när den delvis misslyckade sparningen inte sparat produkten', async () => {
    saveProduct.mockRejectedValueOnce(new Error('Nätfel'));
    await render();
    await act(async () => checkbox()!.click());
    await submit();

    expect(container.textContent).toContain('Lagerposten är sparad.');
    expect(updateItem).toHaveBeenCalledOnce();

    const retry = [...container.querySelectorAll('button')].find((node) => node.textContent?.includes('Försök spara produktnamnet igen'))!;
    await act(async () => retry.click());

    // Lagerposten sparas inte en gång till.
    expect(updateItem).toHaveBeenCalledOnce();
    expect(saveProduct).toHaveBeenCalledTimes(2);
    expect(container.textContent).toContain('Platssida');
  });

  it('för över kategori, bild och näring till en ny produktrad', async () => {
    const nutrition = {
      nutriscore: 'b' as const, nova: 2 as const,
      per100: { energyKcal: 350, fat: 3, saturatedFat: 1, carbs: 70, sugars: 2, fiber: 5, protein: 10, salt: 1 },
    };
    items = [{ ...item, category: 'dairy', image_url: 'https://example.com/a.jpg', nutrition }];
    await render();
    await act(async () => checkbox()!.click());

    await submit();

    expect(saveProduct).toHaveBeenCalledWith(expect.objectContaining({
      category: 'dairy',
      imageUrl: 'https://example.com/a.jpg',
      nutriscore: 'b',
      nova: 2,
      baseNutrition: { kcal: 350, protein: 10, carbs: 70, fat: 3, sugar: 2, salt: 1, fiber: 5 },
      source: 'manual',
    }));
  });

  it('ogiltigförklarar ett pågående uppslag när hushållet byts', async () => {
    let resolveLookup: (value: unknown) => void = () => undefined;
    lookupProduct.mockReturnValue(new Promise((resolve) => { resolveLookup = resolve; }));
    await render();
    const lookupButton = [...container.querySelectorAll('button')].find((node) => node.textContent?.includes('Slå upp'))!;
    await act(async () => lookupButton.click());
    expect(lookupProduct).toHaveBeenCalledOnce();

    // Hushållet byts medan uppslaget pågår.
    household.id = 'hh-2';
    await render();
    expect(lookupProduct.mock.calls[0][1].signal.aborted).toBe(true);

    await act(async () => resolveLookup({ status: 'unknown', barcode }));
    // Det gamla svaret får inte skriva ett meddelande i formuläret.
    expect(container.textContent).not.toContain('Produkten hittades inte');
  });

  describe('datummärkning', () => {
    const datedItem: Item = { ...item, expires_on: '2026-12-20', date_kind: 'use_by' };
    const radio = (group: string, label: string) =>
      [...container.querySelectorAll<HTMLButtonElement>(`[role="radiogroup"][aria-label="${group}"] [role="radio"]`)]
        .find((b) => b.textContent?.trim() === label)!;

    it('ändrar varken datum eller märkning när bara namnet ändras', async () => {
      items = [datedItem];
      await render();
      await act(async () => setValue(container.querySelector<HTMLInputElement>('input[aria-label="Namn"]')!, 'Nytt namn'));
      await submit();

      const sent = updateItem.mock.calls[0][1];
      expect(sent.name).toBe('Nytt namn');
      expect(sent).not.toHaveProperty('expires_on');
      expect(sent).not.toHaveProperty('date_kind');
    });

    it('visar den sparade märkningen och sparar ett nytt val', async () => {
      items = [datedItem];
      await render();
      expect(radio('Förpackningens datummärkning', 'Sista förbrukningsdag').getAttribute('aria-checked')).toBe('true');

      await act(async () => radio('Förpackningens datummärkning', 'Bäst före').click());
      await submit();

      expect(rpc).toHaveBeenCalledWith('update_item_with_date_kind', {
        item_id: item.id,
        item_input: expect.objectContaining({ expires_on: '2026-12-20', date_kind: 'best_before' }),
      });
    });

    it('rensar märkningen när datumet rensas', async () => {
      items = [datedItem];
      await render();
      await act(async () => radio('Datum', 'Inget datum').click());
      await submit();

      expect(rpc).toHaveBeenCalledWith('update_item_with_date_kind', {
        item_id: item.id,
        item_input: expect.objectContaining({ expires_on: null, date_kind: null }),
      });
      expect(container.querySelector('[aria-label="Förpackningens datummärkning"]')).toBeNull();
    });

    it('visar Datum för ett gammalt omärkt datum', async () => {
      items = [{ ...item, expires_on: '2026-12-20' }];
      await render();
      expect(radio('Förpackningens datummärkning', 'Datum').getAttribute('aria-checked')).toBe('true');
    });
  });
});
