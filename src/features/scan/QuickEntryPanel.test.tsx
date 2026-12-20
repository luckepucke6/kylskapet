// @vitest-environment jsdom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Product } from '../products/types';
import { clickButton, setExpiry } from '../../test/dateInput';
import { QuickEntryPanel } from './QuickEntryPanel';
import type { BatchEntryDetails, BatchRow } from './batchQueue';
import type { Place } from '../inventory/types';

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
const places = [{ id: 'p1', name: 'Skafferi' }] as unknown as Place[];
const base: BatchEntryDetails = {
  placeId: 'p1', category: 'bread', qtyType: 'level', count: 1, level: 4, amount: null, unit: null, expiresOn: null,
};

describe('QuickEntryPanel', () => {
  let container: HTMLDivElement;
  let root: Root;
  const elementFromPoint = vi.fn<(x: number, y: number) => Element | null>();
  const onChange = vi.fn();
  const onComplete = vi.fn();
  const onLater = vi.fn();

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

  function render(opts: { details?: Partial<BatchEntryDetails>; waiting?: number; quantitySelected?: boolean } = {}) {
    act(() => root.render(
      <QuickEntryPanel
        row={row} product={product} details={{ ...base, ...opts.details }} places={places}
        waiting={opts.waiting ?? 0} disabled={false}
        quantitySelected={opts.quantitySelected ?? false} missingPlace={false} missingCategory={false}
        onChange={onChange} onComplete={onComplete} onLater={onLater}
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
    elementFromPoint.mockReturnValue(level('Under hälften'));

    act(() => level('Under hälften').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerId: 1 })));
    expect(onChange).not.toHaveBeenCalled();
    act(() => document.dispatchEvent(new PointerEvent('pointerup', { pointerId: 1 })));

    expect(onChange).toHaveBeenCalledExactlyOnceWith(
      row.id, expect.objectContaining({ qtyType: 'level', level: 2 }), true, false,
    );
  });

  it('förhandsvisar nivån under draget och sparar först när pekaren släpps', () => {
    render();
    elementFromPoint.mockImplementation((x) => x === 10 ? level('Mycket kvar') : level('Behöver påfyllas'));

    act(() => level('Mycket kvar').dispatchEvent(new PointerEvent('pointerdown', {
      bubbles: true, pointerId: 1, clientX: 10,
    })));
    expect(level('Mycket kvar').getAttribute('aria-checked')).toBe('true');
    act(() => document.dispatchEvent(new PointerEvent('pointermove', { pointerId: 1, clientX: 50 })));
    expect(level('Mycket kvar').getAttribute('aria-checked')).toBe('false');
    expect(level('Behöver påfyllas').getAttribute('aria-checked')).toBe('true');
    expect(onChange).not.toHaveBeenCalled();

    act(() => document.dispatchEvent(new PointerEvent('pointerup', { pointerId: 1, clientX: 50 })));
    expect(onChange).toHaveBeenCalledExactlyOnceWith(
      row.id, expect.objectContaining({ level: 1 }), true, false,
    );
  });

  it('sparar valt bäst före-datum och rensar det', () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 11, 12, 12));
    render();
    expect(button('Finns')).toBeUndefined();
    expect(button('Finns inte')).toBeUndefined();

    clickButton(container, 'Lägg till bäst före');
    setExpiry(container, '2026-12-19');
    expect(onChange).toHaveBeenLastCalledWith(
      row.id, expect.objectContaining({ expiresOn: '2026-12-19' }), false, false,
    );

    act(() => button('Rensa').click());
    expect(onChange).toHaveBeenLastCalledWith(row.id, expect.objectContaining({ expiresOn: null }), false, false);
  });

  it('Klar anropar onComplete med detaljerna när mängd är vald, Fyll i senare onLater', () => {
    render({ quantitySelected: true });
    act(() => button('Klar').click());
    expect(onComplete).toHaveBeenCalledExactlyOnceWith(row.id, expect.objectContaining({ expiresOn: null }));
    act(() => button('Fyll i senare').click());
    expect(onLater).toHaveBeenCalledExactlyOnceWith(row.id);
  });

  it('Klar är avstängd utan vald mängd', () => {
    render({ quantitySelected: false });
    expect(button('Klar').disabled).toBe(true);
    act(() => button('Klar').click());
    expect(onComplete).not.toHaveBeenCalled();
  });

  it('visar antalet väntande rader', () => {
    render({ waiting: 2 });
    expect(container.textContent).toContain('2 rader väntar');
  });

  it('visar pausad skanner när ett stegerfält får fokus och döljer den vid blur', () => {
    render({ details: { qtyType: 'count' }, quantitySelected: true });
    const input = container.querySelector<HTMLInputElement>('input[data-stepper-input="true"]')!;
    expect(input).not.toBeNull();
    act(() => input.focus());
    expect(container.textContent).toContain('Skanner pausad medan du skriver');
    act(() => input.blur());
    expect(container.textContent).not.toContain('Skanner pausad medan du skriver');
  });
});
