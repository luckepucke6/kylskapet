// @vitest-environment jsdom
import { act, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { BottomNav } from './BottomNav';

// Testa plusarkets innehåll och navigation utan att vänta på animationen.
vi.mock('../Motion/BottomSheet', () => ({
  BottomSheet: ({ label, onClose, children }: {
    label: string;
    onClose: () => void;
    children: (close: () => void) => ReactNode;
  }) => <section role="dialog" aria-label={label}>{children(onClose)}</section>,
}));

function CurrentPath() {
  const { pathname } = useLocation();
  return <output>{pathname}</output>;
}

describe('BottomNav och PlusSheet', () => {
  let container: HTMLDivElement;
  let root: Root;
  const onAdd = vi.fn();

  beforeEach(() => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    onAdd.mockClear();
    container = document.createElement('div');
    document.body.append(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
    vi.unstubAllGlobals();
  });

  function render(path: string) {
    act(() => root.render(
      <MemoryRouter initialEntries={[path]}>
        <BottomNav active="home" onAdd={onAdd} />
        <CurrentPath />
      </MemoryRouter>,
    ));
  }

  function clickPlus() {
    act(() => container.querySelector<HTMLButtonElement>('button[aria-label="Lägg till vara"]')?.click());
  }

  it('öppnar arket med två val och navigerar till skanning när Skanna flera väljs', () => {
    render('/');
    expect(container.querySelector('[role="dialog"]')).toBeNull();

    clickPlus();
    const sheet = container.querySelector('[role="dialog"]');
    expect(sheet?.getAttribute('aria-label')).toBe('Lägg till');
    const choices = Array.from(sheet?.querySelectorAll('button') ?? []);
    expect(choices.map((choice) => choice.textContent)).toEqual([
      expect.stringContaining('Lägg till utan streckkod'),
      expect.stringContaining('Skanna flera'),
    ]);

    act(() => choices.find((choice) => choice.textContent?.includes('Skanna flera'))?.click());
    expect(container.querySelector('output')?.textContent).toBe('/skanna');
    expect(container.querySelector('[role="dialog"]')).toBeNull();
  });

  it('anropar onAdd direkt på /vara/ny utan att öppna arket', () => {
    render('/vara/ny');
    clickPlus();

    expect(onAdd).toHaveBeenCalledOnce();
    expect(container.querySelector('[role="dialog"]')).toBeNull();
  });
});
