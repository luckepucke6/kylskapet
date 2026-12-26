// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { ShoppingListRow } from './ShoppingListRow';

describe('ShoppingListRow', () => {
  it('visar "Hemma: …" för en obockad vara', () => {
    expect(renderToStaticMarkup(<ShoppingListRow namn="Mjölk" />)).toContain('Hemma: inte hemma');
    const html = renderToStaticMarkup(<ShoppingListRow namn="Mjölk" hemmaText="2 st" />);
    expect(html).toContain('Hemma: 2 st');
    expect(html).toContain('aria-label="Bocka av Mjölk"');
    expect(html).toContain('aria-pressed="false"');
  });

  it('visar avbockad vara och går att ångra', () => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    const onToggle = vi.fn();
    const container = document.createElement('div');
    const root = createRoot(container);
    act(() => root.render(<ShoppingListRow namn="Mjölk" kategori="Mejeri" checked onToggle={onToggle} />));

    expect(container.querySelector('.sk-shopping-row')?.classList.contains('is-done')).toBe(true);
    expect(container.querySelector('.sk-small')?.textContent).toBe('Avbockad');
    const button = container.querySelector<HTMLButtonElement>('button[aria-label="Ångra avbockning av Mjölk"]')!;
    expect(button.getAttribute('aria-pressed')).toBe('true');
    act(() => button.click());
    expect(onToggle).toHaveBeenCalledOnce();

    act(() => root.unmount());
    vi.unstubAllGlobals();
  });
});
