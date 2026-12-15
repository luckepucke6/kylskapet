// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useItems } from '../hooks';
import type { Item, Place } from '../types';
import { InventoryPage } from './InventoryPage';
import { PlacePage } from './PlacePage';

const places: Place[] = [
  { id: 'kyl', household_id: 'hh-1', name: 'Kyl', kind: 'fridge', sort_order: 0 },
  { id: 'skafferi', household_id: 'hh-1', name: 'Skafferi', kind: 'pantry', sort_order: 1 },
  { id: 'frys', household_id: 'hh-1', name: 'Frys', kind: 'freezer', sort_order: 2 },
];

function makeItem(id: string, name: string, placeId: string): Item {
  return {
    id,
    name,
    household_id: 'hh-1',
    place_id: placeId,
    category: placeId === 'kyl' ? 'dairy' : 'dry',
    qty_type: 'level',
    level: 4,
    count: null,
    amount: null,
    unit: null,
    expires_on: null,
    barcode: null,
    image_url: null,
    nutrition: null,
    created_at: '2026-01-01',
    updated_at: '2026-01-01',
  };
}

const items = [
  makeItem('mjölk', 'Mjölk', 'kyl'),
  makeItem('färskost', 'Färskost', 'kyl'),
  makeItem('ostkex', 'Ostkex', 'skafferi'),
  makeItem('knäckebröd', 'Knäckebröd', 'skafferi'),
];
const removeLevelItem = vi.fn(async () => true);
const askRestock = vi.fn(async () => undefined);
let inventory = items;
const changeLevel = vi.fn(async () => null);

vi.mock('../../auth/useHousehold', () => ({
  useHousehold: () => ({ householdId: 'hh-1', loading: false, error: null }),
}));

vi.mock('../hooks', () => ({
  // Returnera båda platsernas varor även för en platsrutt så att sidans avgränsning testas.
  useItems: vi.fn(() => ({ items: inventory, loading: false, error: null, changeLevel, removeLevelItem })),
  usePlaces: () => ({ places, loading: false, error: null }),
}));

vi.mock('../../shopping/RestockPrompt', () => ({
  useRestockPrompt: () => ({ askRestock, dialog: null }),
}));

vi.mock('../../shopping/hooks', () => ({
  useShoppingItems: () => ({ items: [], loading: false, addShoppingItem: vi.fn() }),
}));

describe('lagersökning på sidorna', () => {
  let container: HTMLDivElement;
  let root: ReturnType<typeof createRoot>;

  beforeEach(() => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    vi.clearAllMocks();
    inventory = items;
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
    vi.unstubAllGlobals();
  });

  function render(path: string) {
    act(() => root.render(
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/lager" element={<InventoryPage />} />
          <Route path="/plats/:id" element={<PlacePage />} />
        </Routes>
      </MemoryRouter>,
    ));
  }

  function searchInput(label: string) {
    const input = container.querySelector<HTMLInputElement>(`input[aria-label="${label}"]`);
    expect(input).not.toBeNull();
    return input!;
  }

  function search(input: HTMLInputElement, query: string) {
    // Använd DOM-sättaren så att React upptäcker ändringen vid input-händelsen.
    const setValue = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!;
    act(() => {
      setValue.call(input, query);
      input.dispatchEvent(new Event('input', { bubbles: true }));
    });
  }

  function clearSearch() {
    const button = container.querySelector<HTMLButtonElement>('button[aria-label="Rensa sökning"]');
    expect(button).not.toBeNull();
    act(() => button!.click());
  }

  function visiblePlaces() {
    return [...container.querySelectorAll('h2')].map((heading) => heading.textContent);
  }

  function visibleItems(scope: ParentNode = container) {
    return [...scope.querySelectorAll('article button[aria-label^="Redigera "]')]
      .map((button) => button.getAttribute('aria-label')?.slice('Redigera '.length));
  }

  it('filtrerar varor före gruppering och återställer även tomma platser vid rensning', () => {
    render('/lager');
    const input = searchInput('Sök i lagret');
    expect(input.value).toBe('');
    expect(visiblePlaces()).toEqual(['Kyl', 'Skafferi', 'Frys']);

    search(input, 'ost');
    expect(container.querySelector('[role="status"]')?.textContent).toBe('2 träffar');
    expect(visiblePlaces()).toEqual(['Kyl', 'Skafferi']);
    const placeSections = [...container.querySelectorAll('section')].filter((section) => section.querySelector('h2'));
    expect(placeSections.map(visibleItems)).toEqual([['Färskost'], ['Ostkex']]);

    search(input, '  färsk  ost  ');
    expect(visiblePlaces()).toEqual(['Kyl']);
    expect(visibleItems()).toEqual(['Färskost']);

    clearSearch();
    expect(input.value).toBe('');
    expect(container.querySelector('[role="status"]')).toBeNull();
    expect(visiblePlaces()).toEqual(['Kyl', 'Skafferi', 'Frys']);
    expect(visibleItems()).toEqual(['Mjölk', 'Färskost', 'Ostkex', 'Knäckebröd']);
    expect(container.textContent).toContain('Inga varor på den här platsen ännu.');
  });

  it('behåller hela lagret för en blank fråga och visar ett meddelande vid noll träffar', () => {
    render('/lager');
    const input = searchInput('Sök i lagret');

    search(input, '   ');
    expect(visiblePlaces()).toEqual(['Kyl', 'Skafferi', 'Frys']);
    expect(visibleItems()).toEqual(['Mjölk', 'Färskost', 'Ostkex', 'Knäckebröd']);
    expect(container.querySelector('[role="status"]')).toBeNull();

    search(input, '  päron  ');
    expect(visiblePlaces()).toEqual([]);
    expect(visibleItems()).toEqual([]);
    expect(container.querySelector('[role="status"]')?.textContent).toBe('0 träffar');
    expect(container.textContent).toContain('Inga varor matchar "päron".');
  });

  it('söker och återställer bara varorna på den öppna platsen', () => {
    render('/plats/kyl');
    const input = searchInput('Sök i Kyl');
    expect(useItems).toHaveBeenCalledWith('hh-1');
    expect(visibleItems()).toEqual(['Mjölk', 'Färskost']);

    search(input, 'ost');
    expect(visibleItems()).toEqual(['Färskost']);
    expect(container.querySelector('[role="status"]')?.textContent).toBe('1 träff');

    search(input, 'knäcke');
    expect(visibleItems()).toEqual([]);
    expect(container.querySelector('[role="status"]')?.textContent).toBe('0 träffar');
    expect(container.textContent).toContain('Inga varor matchar "knäcke".');

    clearSearch();
    expect(input.value).toBe('');
    expect(visibleItems()).toEqual(['Mjölk', 'Färskost']);
    expect(container.textContent).not.toContain('Inga varor matchar');
  });

  it('visar äldre nivå 3 som Mycket kvar och inga nivåknappar för styckvaror', () => {
    inventory = [
      { ...items[0], level: 3 },
      { ...items[1], qty_type: 'count', count: 2, level: null },
    ];
    render('/lager');
    const [milk, cheese] = container.querySelectorAll('article');
    expect(milk.querySelectorAll('[aria-pressed]')).toHaveLength(3);
    expect(milk.querySelector('[aria-pressed="true"]')?.getAttribute('aria-label')).toBe('Sätt nivå Mycket kvar');
    expect(cheese.querySelector('[aria-label="Ändra nivå"]')).toBeNull();
    expect(cheese.textContent).not.toContain('Slut');
  });

  it.each([true, false])('tar bort varan och frågar bara för sista exemplaret (fler kvar: %s)', async (duplicate) => {
    vi.stubGlobal('confirm', vi.fn(() => true));
    inventory = duplicate ? [items[0], makeItem('extra', 'Mjölk', 'skafferi')] : [items[0]];
    render('/plats/kyl');
    const button = [...container.querySelectorAll('button')].find((candidate) => candidate.textContent === 'Slut');
    await act(async () => button!.click());
    expect(removeLevelItem).toHaveBeenCalledExactlyOnceWith(items[0]);
    expect(changeLevel).not.toHaveBeenCalled();
    if (duplicate) expect(askRestock).not.toHaveBeenCalled();
    else expect(askRestock).toHaveBeenCalledExactlyOnceWith(inventory, [{ ...items[0], level: 0 }]);
  });

  it.each([
    ['/lager', 'Sök i lagret'],
    ['/plats/kyl', 'Sök i Kyl'],
  ])('ändrar nivån på rätt varu-id efter filtrering på %s', async (path, label) => {
    render(path);
    search(searchInput(label), 'färsk');
    expect(visibleItems()).toEqual(['Färskost']);

    const button = container.querySelector<HTMLButtonElement>('button[aria-label="Sätt nivå Under hälften"]');
    expect(button).not.toBeNull();
    await act(async () => button!.click());

    expect(changeLevel).toHaveBeenCalledExactlyOnceWith('färskost', 2);
  });
});
