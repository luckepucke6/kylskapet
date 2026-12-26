// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, expect, it, vi } from 'vitest';
import { AddFields, AddSheet, type AddOptions } from '.';
import type { Place } from '../types';
import { setExpiry } from '../../../test/dateInput';

afterEach(() => vi.unstubAllGlobals());

// Kontrollerar DOM-ordningen mellan två separata fältblock.
function follows(first: Element | null, second: Element | null): boolean {
  expect(first).not.toBeNull();
  expect(second).not.toBeNull();
  return Boolean(first!.compareDocumentPosition(second!) & Node.DOCUMENT_POSITION_FOLLOWING);
}

it('visar mängd och plats före datum och aktiverar märkning först när datum finns', () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  const container = document.createElement('div');
  const root = createRoot(container);
  const onExpiry = vi.fn();
  const render = (expiresOn: string) => act(() => root.render(
    <AddSheet quantity="Mängd" placement="Plats" expiresOn={expiresOn} onExpiry={onExpiry} onDateKind={vi.fn()} />,
  ));
  const click = (label: string) => act(() => [...container.querySelectorAll('button')].find((b) => b.textContent === label)!.click());
  render('');
  expect(container.textContent).toMatch(/^MängdPlatsLägg till bäst före/);
  click('Lägg till bäst före');
  expect(container.querySelector('[aria-label="Förpackningens datummärkning"]')).toBeNull();
  setExpiry(container, '2026-12-23');
  expect(onExpiry).toHaveBeenCalledWith('2026-12-23');
  render('2026-12-23');
  expect(container.querySelector('[aria-label="Förpackningens datummärkning"]')).not.toBeNull();
  act(() => root.unmount());
});

it('behåller ordningen mängd, plats, kategori och datum i skannerns vyer utan placeTabs', () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  const container = document.createElement('div');
  const root = createRoot(container);
  const places: Place[] = [{ id: 'p-1', household_id: 'hh-1', name: 'Kyl', kind: 'fridge', sort_order: 0 }];
  const options: AddOptions = { placeId: 'p-1', category: 'dairy', qtyType: 'count', count: 1, expiresOn: '' };

  act(() => root.render(
    <AddFields name="Mjölk" options={options} places={places} disabled={false} existing={false} onChange={vi.fn()} />,
  ));

  const qty = container.querySelector('[role="radiogroup"][aria-label="Mängdtyp för Mjölk"]');
  const place = container.querySelector('[role="radiogroup"][aria-label="Plats för Mjölk"]');
  const category = container.querySelector('[role="radiogroup"][aria-label="Kategori för Mjölk"]');
  const expandDate = [...container.querySelectorAll('button')]
    .find((button) => button.textContent?.includes('Lägg till bäst före')) ?? null;

  expect(follows(qty, place)).toBe(true);
  expect(follows(place, category)).toBe(true);
  expect(follows(category, expandDate)).toBe(true);

  act(() => expandDate!.click());
  const dateInput = container.querySelector('input[aria-label="Bäst före"]');
  expect(follows(category, dateInput)).toBe(true);
  act(() => root.unmount());
});
