// @vitest-environment jsdom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Item } from '../inventory/types';
import { ScanMergeNotice } from './ScanMergeNotice';

const barcode = '7312345678901';
const item: Item = {
  id: 'item-1', household_id: 'hh-1', place_id: 'pantry-1', name: 'Gammalt namn', category: 'bread',
  qty_type: 'count', level: null, count: 2, amount: null, unit: null, expires_on: null,
  barcode, image_url: null, nutrition: null, created_at: '2026-12-01', updated_at: '2026-12-01',
};
const scan = {
  householdId: 'hh-1', barcode, placeId: 'pantry-1', qtyType: 'count', expiresOn: null, name: 'Nytt namn',
} as const;

describe('ScanMergeNotice', () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    container = document.createElement('div');
    root = createRoot(container);
  });

  afterEach(() => act(() => root.unmount()));

  function render(items: Item[], input: Parameters<typeof ScanMergeNotice>[0]['scan'] = scan) {
    act(() => root.render(<MemoryRouter><ScanMergeNotice items={items} scan={input} /></MemoryRouter>));
  }

  it('visar länk till lagerposten när namnen skiljer sig', () => {
    render([item]);

    expect(container.textContent).toContain('Lagerposten behåller namnet Gammalt namn');
    expect(container.querySelector('a')?.getAttribute('href')).toBe('/vara/item-1');
  });

  it('visar inget när namnen är lika, mängdtypen inte är antal eller ingen post matchar', () => {
    render([item], { ...scan, name: 'Gammalt namn' });
    expect(container.textContent).toBe('');

    render([item], { ...scan, qtyType: 'level' });
    expect(container.textContent).toBe('');

    render([{ ...item, place_id: 'fridge-1' }]);
    expect(container.textContent).toBe('');
  });
});

describe('ScanMergeNotice: datummärkning', () => {
  let container: HTMLDivElement;
  let root: Root;
  beforeEach(() => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    container = document.createElement('div');
    root = createRoot(container);
  });
  afterEach(() => act(() => root.unmount()));

  it('slår bara ihop med samma märkning', () => {
    const stored: Item = { ...item, expires_on: '2026-12-20', date_kind: 'use_by' };
    const show = (dateKind: 'use_by' | 'best_before' | null) => {
      act(() => root.render(<MemoryRouter><ScanMergeNotice items={[stored]} scan={{ ...scan, expiresOn: '2026-12-20', dateKind }} /></MemoryRouter>));
      return container.querySelector('a') !== null;
    };
    expect(show('use_by')).toBe(true);
    expect(show('best_before')).toBe(false);
    expect(show(null)).toBe(false);
  });
});
