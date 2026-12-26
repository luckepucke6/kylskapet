// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { Logo } from './Logo';

it('har h1, datum, dolda bilder och en hjälpknapp', () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  const onHelp = vi.fn();
  const container = document.createElement('div');
  const root = createRoot(container);
  act(() => root.render(<Logo dateLabel="Lördag 26 december" onHelp={onHelp} />));

  expect(container.querySelector('h1')?.textContent).toBe('iSkafferi');
  expect(container.textContent).toContain('Lördag 26 december');
  const images = [...container.querySelectorAll('svg')];
  expect(images).toHaveLength(3);
  expect(images.every((svg) => svg.getAttribute('aria-hidden') === 'true')).toBe(true);

  act(() => container.querySelector<HTMLButtonElement>('button[aria-label="Hjälp"]')!.click());
  expect(onHelp).toHaveBeenCalledOnce();

  act(() => root.unmount());
  vi.unstubAllGlobals();
});
