// @vitest-environment jsdom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { useIsPresent } from 'motion/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { InventoryFrame } from './InventoryFrame';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

vi.mock('motion/react', () => ({
  useIsPresent: vi.fn(() => true),
}));

describe('InventoryFrame', () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => {
      root.unmount();
    });
    container.remove();
    vi.clearAllMocks();
  });

  it('renders skip-link, id="main-content", tabIndex=-1 and non-inert main when useIsPresent is true', () => {
    vi.mocked(useIsPresent).mockReturnValue(true);

    act(() => {
      root.render(
        <MemoryRouter>
          <InventoryFrame title="Lager" active="pantry">
            <p>Innehåll</p>
          </InventoryFrame>
        </MemoryRouter>,
      );
    });

    const skipLink = container.querySelector<HTMLAnchorElement>('a.sk-skip-link');
    const main = container.querySelector<HTMLElement>('main');

    expect(skipLink).not.toBeNull();
    expect(skipLink!.getAttribute('href')).toBe('#main-content');
    expect(main).not.toBeNull();
    expect(main!.getAttribute('id')).toBe('main-content');
    expect(main!.getAttribute('tabindex')).toBe('-1');
    expect(main!.hasAttribute('inert')).toBe(false);
  });

  it('omits skip-link, id and tabIndex, and sets inert on main when useIsPresent is false', () => {
    vi.mocked(useIsPresent).mockReturnValue(false);

    act(() => {
      root.render(
        <MemoryRouter>
          <InventoryFrame title="Lager" active="pantry">
            <p>Innehåll</p>
          </InventoryFrame>
        </MemoryRouter>,
      );
    });

    const skipLink = container.querySelector<HTMLAnchorElement>('a.sk-skip-link');
    const main = container.querySelector<HTMLElement>('main');

    expect(skipLink).toBeNull();
    expect(main).not.toBeNull();
    expect(main!.getAttribute('id')).toBeNull();
    expect(main!.getAttribute('tabindex')).toBeNull();
    expect(main!.hasAttribute('inert')).toBe(true);
  });
});
