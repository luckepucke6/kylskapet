// @vitest-environment jsdom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PlaceCard } from './PlaceCard';

describe('PlaceCard', () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
    vi.unstubAllGlobals();
  });

  it('visar båda datummarkeringarna med varsitt antal', () => {
    act(() => {
      root.render(<PlaceCard plats="Kyl" antalVaror={5} antalSnart={2} antalPasserat={3} />);
    });

    const labels = [...container.querySelectorAll('button .sk-pill')].map((pill) => pill.textContent?.trim());
    expect(labels).toEqual(expect.arrayContaining([
      expect.stringMatching(/^3\s+datum passerat$/i),
      expect.stringMatching(/^2\s+går ut snart$/i),
    ]));
  });

  it('visar passerat datum även när inga varor går ut snart', () => {
    act(() => {
      root.render(<PlaceCard plats="Kyl" antalVaror={1} antalPasserat={1} />);
    });

    const text = container.querySelector('button')?.textContent;
    expect(text).toMatch(/1\s+datum passerat/i);
    expect(text).not.toMatch(/går ut snart/i);
  });

  it.each([undefined, 0, -1])('döljer Datum passerat när antalet är %s', (antalPasserat) => {
    act(() => {
      root.render(<PlaceCard plats="Kyl" antalVaror={2} antalSnart={2} antalPasserat={antalPasserat} />);
    });

    const text = container.querySelector('button')?.textContent;
    expect(text).not.toMatch(/datum passerat/i);
    expect(text).toMatch(/2\s+går ut snart/i);
  });
});
