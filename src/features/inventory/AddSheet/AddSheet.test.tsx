// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, expect, it, vi } from 'vitest';
import { AddSheet } from '.';
import { setExpiry } from '../../../test/dateInput';

afterEach(() => vi.unstubAllGlobals());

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
