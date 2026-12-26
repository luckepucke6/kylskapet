// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Item, Place } from '../types';
import { PlaceTabs } from './InventorySearch';

function makePlace(
  id: string,
  name: string,
  kind: Place['kind'] = 'fridge',
  sortOrder = 0,
): Place {
  return {
    id,
    household_id: 'hh-1',
    name,
    kind,
    sort_order: sortOrder,
  };
}

function makeItem(id: string, placeId: string, name = 'Vara'): Item {
  return {
    id,
    household_id: 'hh-1',
    place_id: placeId,
    name,
    category: 'dairy',
    qty_type: 'level',
    level: 4,
    count: null,
    amount: null,
    unit: null,
    expires_on: null,
    date_kind: null,
    barcode: null,
    image_url: null,
    nutrition: null,
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-01-01T00:00:00Z',
  };
}

describe('PlaceTabs', () => {
  let container: HTMLDivElement;
  let root: ReturnType<typeof createRoot>;

  beforeEach(() => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    container = document.createElement('div');
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => root.unmount());
    vi.unstubAllGlobals();
  });

  function renderTabs(props: {
    places: Place[];
    items: Item[];
    selectedId?: string;
    loading?: boolean;
  }) {
    act(() => {
      root.render(
        <MemoryRouter>
          <PlaceTabs {...props} />
        </MemoryRouter>,
      );
    });
  }

  function links() {
    return Array.from(container.querySelectorAll<HTMLAnchorElement>('a'));
  }

  it('renderar en länk per plats med rätt href och aria-label med antal varor', () => {
    const places = [
      makePlace('kyl-1', 'Kyl', 'fridge', 1),
      makePlace('frys-2', 'Frys', 'freezer', 2),
      makePlace('skafferi-3', 'Skafferi', 'pantry', 3),
    ];

    renderTabs({ places, items: [] });

    const rendered = links();
    expect(rendered).toHaveLength(3);
    expect(rendered.map((link) => link.getAttribute('href'))).toEqual([
      '/plats/kyl-1',
      '/plats/frys-2',
      '/plats/skafferi-3',
    ]);
    // Utan varor ska varje plats få pluralformen "0 varor" i aria-label.
    expect(rendered.map((link) => link.getAttribute('aria-label'))).toEqual([
      'Kyl, 0 varor',
      'Frys, 0 varor',
      'Skafferi, 0 varor',
    ]);
  });

  it('räknar antal varor per plats och visar 0 för platser utan varor', () => {
    const places = [
      makePlace('kyl', 'Kyl', 'fridge', 1),
      makePlace('frys', 'Frys', 'freezer', 2),
      makePlace('skafferi', 'Skafferi', 'pantry', 3),
    ];
    const items = [
      makeItem('i-1', 'kyl', 'Mjölk'),
      makeItem('i-2', 'kyl', 'Ost'),
      makeItem('i-3', 'frys', 'Ärtor'),
    ];

    renderTabs({ places, items });

    const rendered = links();
    expect(rendered.map((link) => link.querySelector('.sk-title-1')?.textContent)).toEqual([
      '2',
      '1',
      '0',
    ]);
  });

  it('sätter aria-label med singular för 1 vara och plural för 0 och flera varor', () => {
    const places = [
      makePlace('kyl', 'Kyl', 'fridge', 1),
      makePlace('frys', 'Frys', 'freezer', 2),
      makePlace('skafferi', 'Skafferi', 'pantry', 3),
    ];
    // 3 varor i Kyl (plural), 1 vara i Frys (singular) och 0 varor i Skafferi (plural).
    const items = [
      makeItem('i-1', 'kyl', 'Mjölk'),
      makeItem('i-2', 'kyl', 'Ost'),
      makeItem('i-3', 'kyl', 'Smör'),
      makeItem('i-4', 'frys', 'Ärtor'),
    ];

    renderTabs({ places, items });

    const rendered = links();
    expect(rendered.map((link) => link.getAttribute('aria-label'))).toEqual([
      'Kyl, 3 varor',
      'Frys, 1 vara',
      'Skafferi, 0 varor',
    ]);
  });

  it('sätter aria-current="page" endast på vald plats', () => {
    const places = [
      makePlace('kyl', 'Kyl', 'fridge', 1),
      makePlace('frys', 'Frys', 'freezer', 2),
      makePlace('skafferi', 'Skafferi', 'pantry', 3),
    ];

    renderTabs({ places, items: [], selectedId: 'frys' });

    const rendered = links();
    expect(rendered[0].hasAttribute('aria-current')).toBe(false);
    expect(rendered[1].getAttribute('aria-current')).toBe('page');
    expect(rendered[2].hasAttribute('aria-current')).toBe(false);
  });

  it('döljer antal och sätter bara platsnamn som aria-label när loading är true', () => {
    const places = [
      makePlace('kyl', 'Kyl', 'fridge', 1),
      makePlace('frys', 'Frys', 'freezer', 2),
    ];
    const items = [
      makeItem('i-1', 'kyl', 'Mjölk'),
      makeItem('i-2', 'kyl', 'Smör'),
    ];

    renderTabs({ places, items, loading: true });

    const rendered = links();
    expect(rendered).toHaveLength(2);
    for (const [index, link] of rendered.entries()) {
      expect(link.textContent).toContain(places[index].name);
      expect(link.textContent).not.toMatch(/\d/);
      expect(link.querySelector('.sk-title-1')).toBeNull();
      // Under laddning ska bara platsnamnet användas i aria-label, även när varor finns.
      expect(link.getAttribute('aria-label')).toBe(places[index].name);
    }
  });

  it('renderar inget när places är en tom lista', () => {
    renderTabs({ places: [], items: [makeItem('i-1', 'kyl', 'Mjölk')] });

    expect(container.innerHTML).toBe('');
    expect(container.firstChild).toBeNull();
  });
});
