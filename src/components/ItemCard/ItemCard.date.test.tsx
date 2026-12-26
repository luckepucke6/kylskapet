// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ItemCard, type ItemCardProps } from './ItemCard';

describe('ItemCard', () => {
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

  function renderCard(props: Partial<ItemCardProps> = {}) {
    act(() => {
      root.render(
        <ItemCard
          namn="Mjölk"
          kategori="Mejeri"
          plats="Kyl"
          nivå={4}
          {...props}
        />,
      );
    });
  }

  it('visar kort svenskt datum i datumkolumnen när utgångsdatum är satt', () => {
    renderCard({ utgångsdatum: '2026-12-27', now: new Date('2026-12-01T12:00:00Z') });

    const dateColumn = container.querySelector('.sk-item__date');
    expect(dateColumn?.textContent).toContain('27 dec');
  });

  it.each<Partial<ItemCardProps>>([
    { utgångsdatum: null },
    {},
  ])('visar "–" i datumkolumnen när utgångsdatum saknas (%#)', (extraProps) => {
    renderCard(extraProps);

    const dateColumn = container.querySelector('.sk-item__date');
    expect(dateColumn?.textContent).toBe('–');
  });

  it('anropar onQuickActions men inte onClick vid klick på snabbvalsknappen', () => {
    const onQuickActions = vi.fn();
    const onClick = vi.fn();

    renderCard({ namn: 'Mjölk', onQuickActions, onClick });

    const quickButton = container.querySelector<HTMLButtonElement>(
      'button[aria-label="Snabbval för Mjölk"]',
    );
    expect(quickButton).not.toBeNull();

    act(() => quickButton!.click());

    expect(onQuickActions).toHaveBeenCalledTimes(1);
    expect(onClick).not.toHaveBeenCalled();
  });
});
