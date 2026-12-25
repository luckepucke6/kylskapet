// @vitest-environment jsdom
import { act, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { keys } from '../../lib/queryKeys';
import type { Item, Place } from '../inventory/types';
import type { Product } from '../products/types';
import { BarcodeInputProvider } from '../../components/BarcodeInput/BarcodeInputProvider';
import { ConfirmProvider } from '../../lib/confirm';
import { setExpiry } from '../../test/dateInput';

const { fetchProduct, addScannedItems, deleteItem, updateItem, addItem, fetchStaples, fetchShoppingItems, addShoppingItem, lookupProduct, useItems, usePlaces } = vi.hoisted(() => ({
  addItem: vi.fn(),
  fetchStaples: vi.fn(),
  fetchShoppingItems: vi.fn(),
  addShoppingItem: vi.fn(),
  fetchProduct: vi.fn(),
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
vi.mock('../inventory/api', () => ({
  deleteItem,
  updateItem,
  addItem,
  fetchStaples,
  normalizeItemName: (name: string) => name.trim().replace(/\s+/g, ' ').normalize('NFC').toLowerCase(),
}));
vi.mock('../inventory/hooks', () => ({ useItems, usePlaces, useItemMemory: () => ({ memory: [], loading: false, error: null }) }));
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
vi.mock('../shopping/api', () => ({ fetchShoppingItems, addShoppingItem }));
vi.mock('../products/api', () => ({ fetchProduct, saveProduct: vi.fn(), rememberPlacement: vi.fn() }));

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

// Dagens datum i lokal tid, samma som förvalet i kortet
function todayIso() {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

describe('QuickCheckSheet', () => {
  let container: HTMLDivElement;
  let root: Root;
  let queryClient: QueryClient;
  const onClose = vi.fn();

  beforeEach(() => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    vi.resetAllMocks();
    lookupProduct.mockResolvedValue({ status: 'hit', product, from: 'cache' });
    fetchStaples.mockResolvedValue([]);
    fetchShoppingItems.mockResolvedValue([]);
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
        <ConfirmProvider>
          <QuickCheckSheet barcode={barcode} onClose={onClose} />
        </ConfirmProvider>
      </QueryClientProvider>,
    ));
  }

  async function renderWithScanner() {
    await act(async () => root.render(
      <QueryClientProvider client={queryClient}>
        <ConfirmProvider>
          <BarcodeInputProvider>
            <QuickCheckSheet barcode={barcode} onClose={onClose} />
          </BarcodeInputProvider>
        </ConfirmProvider>
      </QueryClientProvider>,
    ));
  }

  async function scanKeys(code: string) {
    for (const key of code) {
      await act(async () => { window.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true })); });
    }
    await act(async () => { window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true })); });
  }

  it('dubbelskanning av samma kod efter en sekund tar bort varan, men inte direkt', async () => {
    const now = vi.spyOn(performance, 'now');
    let t = 10_000;
    now.mockImplementation(() => t);
    useItems.mockReturnValue({ items: [{ ...item, count: 1 }], loading: false, error: null });
    await renderWithScanner();
    t += 200;
    await scanKeys(barcode);
    expect(deleteItem).not.toHaveBeenCalled();
    t += 2000;
    await scanKeys(barcode);
    expect(deleteItem).toHaveBeenCalledExactlyOnceWith(item.id);
    now.mockRestore();
  });

  // Hjälp: kör en serie skanningar med given tid (ms) före varje skanning.
  async function scanSeries(gaps: number[], setT: (add: number) => void) {
    for (const gap of gaps) {
      setT(gap);
      await scanKeys(barcode);
    }
  }

  it('kontinuerlig läsning tätare än 700 ms tar inte bort varan', async () => {
    const now = vi.spyOn(performance, 'now');
    let t = 10_000;
    now.mockImplementation(() => t);
    useItems.mockReturnValue({ items: [{ ...item, count: 1 }], loading: false, error: null });
    await renderWithScanner();
    await scanSeries([600, 600, 600, 600], (add) => { t += add; });
    expect(deleteItem).not.toHaveBeenCalled();
    now.mockRestore();
  });

  it('dubbelskanning med paus tar bort varan', async () => {
    const now = vi.spyOn(performance, 'now');
    let t = 10_000;
    now.mockImplementation(() => t);
    useItems.mockReturnValue({ items: [{ ...item, count: 1 }], loading: false, error: null });
    await renderWithScanner();
    await scanSeries([1500, 1500], (add) => { t += add; });
    expect(deleteItem).toHaveBeenCalledExactlyOnceWith(item.id);
    now.mockRestore();
  });

  it('tar inte bort under laddning av varor', async () => {
    const now = vi.spyOn(performance, 'now');
    let t = 10_000;
    now.mockImplementation(() => t);
    useItems.mockReturnValue({ items: [{ ...item, count: 1 }], loading: true, error: null });
    await renderWithScanner();
    await scanSeries([1500, 1500], (add) => { t += add; });
    expect(deleteItem).not.toHaveBeenCalled();
    now.mockRestore();
  });

  it('tar inte bort när uppslaget är okänt (rescue)', async () => {
    const now = vi.spyOn(performance, 'now');
    let t = 10_000;
    now.mockImplementation(() => t);
    lookupProduct.mockResolvedValue({ status: 'unknown', barcode });
    useItems.mockReturnValue({ items: [{ ...item, count: 1 }], loading: false, error: null });
    await renderWithScanner();
    await scanSeries([1500, 1500], (add) => { t += add; });
    expect(deleteItem).not.toHaveBeenCalled();
    now.mockRestore();
  });

  // Alla statusrader (datumtexten i väljaren är också en status)
  function statusTexts() {
    return [...container.querySelectorAll('[role="status"]')].map((node) => node.textContent);
  }

  function button(label: string) {
    return [...container.querySelectorAll('button')].find((candidate) => candidate.textContent?.trim() === label);
  }

  it('visar ett enkelt kort utan näringspanel, preferenser, mängd eller kategori', async () => {
    await render();

    expect(lookupProduct).toHaveBeenCalledExactlyOnceWith(barcode, {
      householdId: 'hh-1',
      signal: expect.any(AbortSignal),
    });
    expect(container.querySelector('[role="dialog"]')?.getAttribute('aria-label')).toBe('Snabbkoll');
    expect(container.querySelector('h3')?.textContent).toBe(product.name);
    expect(container.textContent).toContain(product.brand);
    expect(container.textContent).toContain(barcode);
    // Ingen näringspanel, omdöme eller allergivarning
    expect(container.querySelectorAll('li')).toHaveLength(0);
    expect(container.textContent).not.toContain('Energi');
    expect(container.textContent).not.toContain('Bra val');
    expect(container.querySelector('[role="alert"]')).toBeNull();
    // Ingen mängd eller kategori
    expect(container.querySelector('[aria-label="Öka"]')).toBeNull();
    expect(button('Vikt')).toBeUndefined();
    // Plats-chips, datumfält (visar idag men sparar inget datum utan val) och Lägg in
    expect(button('Skafferi')).toBeDefined();
    expect(container.querySelector<HTMLInputElement>('input[type="date"][aria-label="Bäst före"]')?.value).toBe(todayIso());
    expect(button('Lägg in')?.disabled).toBe(false);
    expect(button('Ta bort')).toBeUndefined();
  });

  it('visar den okända koden och låter användaren stänga arket', async () => {
    lookupProduct.mockResolvedValue({ status: 'unknown', barcode });
    useItems.mockReturnValue({ items: [item], loading: false, error: null });
    await render();

    expect(container.textContent).toContain('Okänd streckkod');
    expect(container.textContent).toContain(barcode);
    expect(container.textContent).toContain('Produkten kunde inte hittas.');
    expect([...container.querySelectorAll('button')].map((node) => node.textContent)).toEqual(['Försök igen', 'Fyll i själv', 'Stäng']);
    act(() => button('Stäng')?.click());
    expect(onClose).toHaveBeenCalledOnce();
  });

  it('öppnar räddningsformuläret för en okänd kod när användaren klickar på Fyll i själv', async () => {
    lookupProduct.mockResolvedValue({ status: 'unknown', barcode });
    await render();

    act(() => button('Fyll i själv')?.click());

    // Manuella vägen går direkt till formuläret, utan fotosteget.
    expect([...container.querySelectorAll('h2')].map((node) => node.textContent)).toContain('Kontrollera produktuppgifterna');
    expect(container.textContent).toContain(barcode);
    expect(button('Fota förpackningen')).toBeUndefined();
  });

  describe('Fyll i själv efter uppslagsfel', () => {
    beforeEach(() => {
      lookupProduct.mockResolvedValue({ status: 'error', message: 'Nätet föll' });
    });

    it('visar den befintliga produkten och öppnar inte formuläret när registret har en rad', async () => {
      fetchProduct.mockResolvedValue(product);
      await render();

      await act(async () => button('Fyll i själv')?.click());

      expect(fetchProduct).toHaveBeenCalledWith('hh-1', barcode, expect.any(AbortSignal));
      expect(container.textContent).toContain('Knäckebröd');
      expect(container.textContent).not.toContain('Kontrollera produktuppgifterna');
    });

    it('öppnar formuläret när registret bekräftat att raden saknas', async () => {
      fetchProduct.mockResolvedValue(null);
      await render();

      await act(async () => button('Fyll i själv')?.click());

      expect([...container.querySelectorAll('h2')].map((node) => node.textContent)).toContain('Kontrollera produktuppgifterna');
    });

    it('öppnar inte formuläret när registret inte kan läsas', async () => {
      fetchProduct.mockRejectedValue(new Error('Nätet föll'));
      await render();

      await act(async () => button('Fyll i själv')?.click());

      expect(container.textContent).not.toContain('Kontrollera produktuppgifterna');
      expect(container.textContent).toContain('Hushållets produkter kunde inte hämtas.');
    });
  });

  it('skickar vald plats och valt datum', async () => {
    const fridge: Place = { ...pantry, id: 'fridge-1', name: 'Kylen', kind: 'fridge' };
    usePlaces.mockReturnValue({ places: [pantry, fridge], loading: false, error: null });
    await render();
    await act(async () => button('Kylen')!.click());
    setExpiry(container, '2026-12-23');
    await act(async () => button('Lägg in')!.click());
    expect(addScannedItems.mock.calls[0][0][0]).toMatchObject({
      placeId: fridge.id, count: 1, qtyType: 'count', expiresOn: '2026-12-23', dateKind: 'best_before',
    });
  });

  it('återanvänder id efter nätfel och redigering men byter efter lyckad registrering', async () => {
    addScannedItems.mockRejectedValueOnce(new Error('Nätfel'));
    await render();
    await act(async () => button('Lägg in')!.click());
    setExpiry(container, '2026-12-30');
    await act(async () => button('Lägg in')!.click());
    const [first, retry] = addScannedItems.mock.calls;
    expect(retry[0][0].expiresOn).toBe('2026-12-30');
    expect(retry[1]).toBe(first[1]);
    await act(async () => button('Lägg in')!.click());
    expect(addScannedItems.mock.calls[2][1]).not.toBe(first[1]);
  });

  it('lägger till en vara i skafferiet med utan datum som standard och uppdaterar lagerfrågan', async () => {
    const invalidateQueries = vi.spyOn(queryClient, 'invalidateQueries');
    await render();
    await act(async () => button('Lägg in')?.click());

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
    expect(statusTexts()).toContainEqual(expect.stringContaining('lagts till i skafferiet'));
  });

  it('skickar inte category other när produkten saknar kategori (namnregel används)', async () => {
    lookupProduct.mockResolvedValue({
      status: 'hit', from: 'cache', product: { ...product, name: 'Pasta', category: undefined },
    });
    await render();
    await act(async () => button('Lägg in')?.click());

    expect(addScannedItems.mock.calls[0][0][0].category).toBe('dry');
  });

  it('inaktiverar plusknappen när skafferiplatsen saknas', async () => {
    usePlaces.mockReturnValue({ places: [], loading: false, error: null });
    await render();

    expect(button('Lägg in')?.disabled).toBe(true);
    act(() => button('Lägg in')?.click());
    expect(addScannedItems).not.toHaveBeenCalled();
  });

  it.each([[4, 2], [3, 2], [2, 1], [1, 0]])('sänker nivå %i ett synligt steg', async (level, next) => {
    useItems.mockReturnValue({ items: [{ ...item, qty_type: 'level', count: null, level }], loading: false, error: null });
    await render();
    await act(async () => button('Ta bort')!.click());
    if (next) expect(updateItem).toHaveBeenCalledExactlyOnceWith(item.id, { level: next });
    else {
      expect(deleteItem).toHaveBeenCalledExactlyOnceWith(item.id);
      expect(updateItem).not.toHaveBeenCalled();
    }
  });

  it.each([
    { count: 2, message: 'Antalet har minskats med ett.' },
    { count: 1, message: 'Varan har tagits bort.' },
  ])('minskar saldot eller tar bort sista exemplaret när antalet är $count', async ({ count, message }) => {
    const invalidateQueries = vi.spyOn(queryClient, 'invalidateQueries');
    useItems.mockReturnValue({ items: [{ ...item, count }], loading: false, error: null });
    await render();
    // Ett exemplar: Ta bort agerar direkt på det
    await act(async () => button('Ta bort')?.click());

    if (count === 2) {
      expect(updateItem).toHaveBeenCalledExactlyOnceWith(item.id, { count: 1 });
      expect(deleteItem).not.toHaveBeenCalled();
    } else {
      expect(deleteItem).toHaveBeenCalledExactlyOnceWith(item.id);
      expect(updateItem).not.toHaveBeenCalled();
    }
    expect(invalidateQueries).toHaveBeenCalledWith({ queryKey: keys.items('hh-1') });
    expect(statusTexts()).toContain(message);
  });

  describe('lagerrader och borttagning', () => {
    const fridge: Place = { ...pantry, id: 'fridge-1', name: 'Kylen', kind: 'fridge' };
    const older: Item = { ...item, id: 'item-a', count: 1, place_id: fridge.id, expires_on: '2026-12-24' };
    const newer: Item = { ...item, id: 'item-b', count: 1, place_id: pantry.id, expires_on: '2027-01-10' };

    beforeEach(() => {
      usePlaces.mockReturnValue({ places: [pantry, fridge], loading: false, error: null });
    });

    it.each([
      ['best_before', 'bäst före'],
      ['use_by', 'sista förbrukningsdag'],
    ] as const)('visar lagerrader med antal, plats och datumtypen %s', async (dateKind, label) => {
      useItems.mockReturnValue({ items: [{ ...older, date_kind: dateKind }], loading: false, error: null });
      await render();
      const row = [...container.querySelectorAll('button')].find((b) => b.textContent?.startsWith('1 i Kylen'));
      expect(row?.textContent).toContain(label);
    });

    it('tar bort exakt det exemplar vars rad trycks', async () => {
      useItems.mockReturnValue({ items: [older, newer], loading: false, error: null });
      await render();
      const row = [...container.querySelectorAll('button')].find((b) => b.textContent?.startsWith('1 i Skafferi'))!;
      await act(async () => row.click());
      expect(deleteItem).toHaveBeenCalledExactlyOnceWith(newer.id);
    });

    it('ber om val av rad när flera exemplar finns och Ta bort trycks', async () => {
      useItems.mockReturnValue({ items: [older, newer], loading: false, error: null });
      await render();
      expect(container.textContent).not.toContain('Välj vilken som ska tas bort');
      await act(async () => button('Ta bort')!.click());
      expect(container.textContent).toContain('Välj vilken som ska tas bort');
      expect(deleteItem).not.toHaveBeenCalled();
      expect(updateItem).not.toHaveBeenCalled();
    });

    it('dubbelskanning tar inte bort när flera exemplar finns', async () => {
      const now = vi.spyOn(performance, 'now');
      let t = 10_000;
      now.mockImplementation(() => t);
      useItems.mockReturnValue({ items: [older, newer], loading: false, error: null });
      await renderWithScanner();
      await scanSeries([1500, 1500], (add) => { t += add; });
      expect(deleteItem).not.toHaveBeenCalled();
      expect(updateItem).not.toHaveBeenCalled();
      now.mockRestore();
    });

    it('visar Lägg på listan efter sista borttagningen och lägger varan på inköpslistan', async () => {
      useItems.mockReturnValue({ items: [{ ...item, count: 1 }], loading: false, error: null });
      await render();
      expect(button('Lägg på listan')).toBeUndefined();
      await act(async () => button('Ta bort')!.click());
      expect(deleteItem).toHaveBeenCalledExactlyOnceWith(item.id);
      expect(button('Lägg på listan')).toBeDefined();
      await act(async () => button('Lägg på listan')!.click());
      expect(addShoppingItem).toHaveBeenCalledWith('hh-1', product.name, { itemId: item.id });
      expect(button('Lägg på listan')).toBeUndefined();
    });
  });

  describe('skanning medan arket är öppet', () => {
    const otherBarcode = '7310000000007';
    const onScanOther = vi.fn();

    async function renderSwitchable() {
      await act(async () => root.render(
        <QueryClientProvider client={queryClient}>
          <ConfirmProvider>
            <BarcodeInputProvider>
              <QuickCheckSheet barcode={barcode} onClose={onClose} onScanOther={onScanOther} />
            </BarcodeInputProvider>
          </ConfirmProvider>
        </QueryClientProvider>,
      ));
    }

    it('anropar onScanOther med den nya koden', async () => {
      await renderSwitchable();
      await scanKeys(otherBarcode);
      expect(onScanOther).toHaveBeenCalledExactlyOnceWith(otherBarcode);
    });

    it('byter inte vara under en pågående åtgärd utan visar besked', async () => {
      addScannedItems.mockReturnValue(new Promise(() => {}));
      await renderSwitchable();
      await act(async () => button('Lägg in')!.click());
      await scanKeys(otherBarcode);
      expect(onScanOther).not.toHaveBeenCalled();
      expect(statusTexts()).toContain('Vänta tills varan är sparad och skanna igen.');
    });

    it('byter inte vara när formuläret är öppet utan visar besked', async () => {
      lookupProduct.mockResolvedValue({ status: 'unknown', barcode });
      await renderSwitchable();
      await act(async () => button('Fyll i själv')!.click());
      await scanKeys(otherBarcode);
      expect(onScanOther).not.toHaveBeenCalled();
      expect(statusTexts()).toContain('Spara eller avbryt formuläret innan du skannar nästa vara.');
    });

    it('tar fortfarande bort en vid dubbelskanning av samma kod', async () => {
      let t = 10_000;
      vi.spyOn(performance, 'now').mockImplementation(() => t);
      useItems.mockReturnValue({ items: [{ ...item, count: 2 }], loading: false, error: null });
      await renderSwitchable();
      t += 2000;
      await scanKeys(barcode);
      expect(updateItem).toHaveBeenCalledExactlyOnceWith(item.id, { count: 1 });
      expect(onScanOther).not.toHaveBeenCalled();
    });
  });

  it('föreslår Skafferi för en torrvara även när Skafferi inte är första platsen', async () => {
    const fridge: Place = { ...pantry, id: 'fridge-1', name: 'Kylen', kind: 'fridge', sort_order: 0 };
    usePlaces.mockReturnValue({ places: [fridge, { ...pantry, sort_order: 1 }], loading: false, error: null });
    lookupProduct.mockResolvedValue({
      status: 'hit', from: 'cache',
      product: { ...product, name: 'Pasta', category: undefined, defaultLocation: 'custom' },
    });
    await render();
    await act(async () => button('Lägg in')!.click());
    expect(addScannedItems.mock.calls[0][0][0].placeId).toBe(pantry.id);
  });
});
