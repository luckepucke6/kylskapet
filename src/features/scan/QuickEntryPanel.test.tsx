// @vitest-environment jsdom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Product } from '../products/types';
import { QuickEntryPanel } from './QuickEntryPanel';
import type { BatchRow } from './batchQueue';

const product: Product = {
  householdId: 'hh-1',
  barcode: '01234567',
  name: 'Knäckebröd',
  brand: null,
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
const row: BatchRow = { id: 'row-1', barcode: product.barcode, count: 1, quick: 'level' };

describe('QuickEntryPanel', () => {
  let container: HTMLDivElement;
  let root: Root;
  const elementFromPoint = vi.fn<(x: number, y: number) => Element | null>();
  const onLevel = vi.fn();
  const onExpiry = vi.fn();
  const onSkipExpiry = vi.fn();

  beforeEach(() => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    vi.clearAllMocks();
    // jsdom beräknar ingen layout, så vi styr vilket element som ligger under pekaren.
    Object.defineProperty(document, 'elementFromPoint', { configurable: true, value: elementFromPoint });
    container = document.createElement('div');
    document.body.append(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
    Reflect.deleteProperty(document, 'elementFromPoint');
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  function render(quick: BatchRow['quick'] = 'level', waiting = 0) {
    act(() => root.render(
      <QuickEntryPanel
        row={{ ...row, quick }} product={product} waiting={waiting} disabled={false}
        onLevel={onLevel} onExpiry={onExpiry} onSkipExpiry={onSkipExpiry}
      />,
    ));
  }

  function level(label: string) {
    return container.querySelector<HTMLButtonElement>(`[role="radio"][aria-label="${label}"]`)!;
  }

  function button(label: string) {
    return [...container.querySelectorAll('button')].find((element) => element.textContent?.trim() === label)!;
  }

  it('sparar nivån under pekaren vid ett tryck utan rörelse', () => {
    render();
    elementFromPoint.mockReturnValue(level('½'));

    act(() => level('½').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerId: 1 })));
    expect(onLevel).not.toHaveBeenCalled();
    act(() => document.dispatchEvent(new PointerEvent('pointerup', { pointerId: 1 })));

    expect(onLevel).toHaveBeenCalledExactlyOnceWith(row.id, 2);
  });

  it('förhandsvisar nivån under draget och sparar först när pekaren släpps', () => {
    render();
    elementFromPoint.mockImplementation((x) => x === 10 ? level('Full') : level('¼'));

    act(() => level('Full').dispatchEvent(new PointerEvent('pointerdown', {
      bubbles: true, pointerId: 1, clientX: 10,
    })));
    expect(level('Full').getAttribute('aria-checked')).toBe('true');
    act(() => document.dispatchEvent(new PointerEvent('pointermove', { pointerId: 1, clientX: 50 })));
    expect(level('Full').getAttribute('aria-checked')).toBe('false');
    expect(level('¼').getAttribute('aria-checked')).toBe('true');
    expect(onLevel).not.toHaveBeenCalled();

    act(() => document.dispatchEvent(new PointerEvent('pointerup', { pointerId: 1, clientX: 50 })));
    expect(onLevel).toHaveBeenCalledExactlyOnceWith(row.id, 1);
  });

  it('visar snabbval vid Finns och sparar valt bäst före-datum', () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 11, 12, 12));
    render('expiry');

    act(() => button('Finns').click());
    expect(button('Finns')).toBeUndefined();
    expect(button('Finns inte')).toBeUndefined();
    for (const label of ['3 dagar', '1 vecka', '2 veckor', '1 månad', 'Välj datum']) {
      expect(button(label)).toBeDefined();
    }
    expect(onExpiry).not.toHaveBeenCalled();

    act(() => button('1 vecka').click());
    expect(onExpiry).toHaveBeenCalledExactlyOnceWith(row.id, '2026-12-19');
  });

  it('hoppar över datumet vid Finns inte', () => {
    render('expiry');
    act(() => button('Finns inte').click());

    expect(onSkipExpiry).toHaveBeenCalledExactlyOnceWith(row.id);
    expect(onExpiry).not.toHaveBeenCalled();
  });

  it('visar antalet väntande exemplar och har inga textfält i snabbflödet', () => {
    render('level', 2);
    expect(container.textContent).toContain('2 till väntar');
    expect(container.querySelector('input, textarea')).toBeNull();

    render('expiry', 2);
    expect(container.querySelector('input, textarea')).toBeNull();
    act(() => button('Finns').click());
    expect(container.querySelector('input, textarea')).toBeNull();
    act(() => button('Välj datum').click());
    expect(container.querySelector('input, textarea')).toBeNull();
  });
});
