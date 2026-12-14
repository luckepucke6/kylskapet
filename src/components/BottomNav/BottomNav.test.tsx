// @vitest-environment jsdom
import { act, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { BottomNav } from './BottomNav';

vi.mock('../../features/auth/useHousehold', () => ({
  useHousehold: () => ({ householdId: 'hh-1' }),
}));
const memoryStatus = { loading: false, error: null as string | null };
vi.mock('../../features/inventory/hooks', () => ({
  useItemMemory: (householdId: string) => ({
    ...memoryStatus,
    memory: householdId === 'hh-1'
      ? ['havremjölk', 'mjölk', 'röda äpplen'].map((name_norm) => ({ name_norm }))
      : [],
  }),
}));

// Testa plusarkets innehåll och navigation utan att vänta på animationen.
vi.mock('../Motion/BottomSheet', () => ({
  BottomSheet: ({ label, onClose, children }: {
    label: string;
    onClose: () => void;
    children: (close: () => void) => ReactNode;
  }) => <section role="dialog" aria-label={label}>{children(onClose)}</section>,
}));

function CurrentPath() {
  const { pathname, state } = useLocation();
  return <output data-name={state?.name} data-background={state?.backgroundLocation?.pathname}>{pathname}</output>;
}

describe('BottomNav och PlusSheet', () => {
  let container: HTMLDivElement;
  let root: Root;
  const onAdd = vi.fn();

  beforeEach(() => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    memoryStatus.loading = false;
    memoryStatus.error = null;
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

  function search(value: string) {
    const input = container.querySelector<HTMLInputElement>('input[type="search"]')!;
    act(() => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, value);
      input.dispatchEvent(new Event('input', { bubbles: true }));
    });
    return Array.from(container.querySelectorAll<HTMLButtonElement>('[aria-label="Tidigare varor"] button'));
  }

  it('visar laddning och fel utan att blockera manuell inmatning', () => {
    memoryStatus.loading = true;
    render('/');
    clickPlus();
    expect(container.querySelector('[role="status"]')?.textContent).toContain('Hämtar tidigare varor');
    memoryStatus.loading = false;
    memoryStatus.error = 'Nätfel';
    render('/');
    expect(container.querySelector('[role="status"]')).toBeNull();
    expect(container.querySelector('[role="alert"]')?.textContent).toContain('Kunde inte hämta');
    search('Banan');
    expect(container.querySelector<HTMLInputElement>('input[type="search"]')?.value).toBe('Banan');
  });

  it('söker i hushållets varuminne och öppnar ny vara med valt namn ovanpå samma sida', () => {
    render('/lager');
    clickPlus();
    expect(search('   ')).toHaveLength(0);
    expect(search('  RÖDA   ÄP').map(button => button.textContent)).toEqual(['röda äpplen']);
    const matches = search('MJÖLK');
    expect(matches.map(button => button.textContent)).toEqual(['mjölk', 'havremjölk']);
    act(() => matches[1].click());

    const route = container.querySelector('output')!;
    expect(route.textContent).toBe('/vara/ny');
    expect(route.dataset.name).toBe('havremjölk');
    expect(route.dataset.background).toBe('/lager');
    expect(container.querySelector('[role="dialog"]')).toBeNull();
  });

  it.each(['knapp', 'Enter'])('förifyller fritext utan träff via %s', (method) => {
    render('/');
    clickPlus();
    expect(search('  Päron  ')).toHaveLength(0);
    if (method === 'Enter') {
      act(() => {
        container.querySelector('input')!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
      });
    } else {
      act(() => container.querySelector<HTMLButtonElement>('[role="dialog"] button')!.click());
    }
    expect(container.querySelector('output')?.textContent).toBe('/vara/ny');
    expect(container.querySelector('output')?.dataset.name).toBe('Päron');
    expect(container.querySelector('[role="dialog"]')).toBeNull();
  });

  it('öppnar ett tomt formulär med knappen vid tom sökning', () => {
    render('/');
    clickPlus();
    expect(search('   ')).toHaveLength(0);
    act(() => container.querySelector<HTMLButtonElement>('[role="dialog"] button')!.click());
    expect(container.querySelector('output')?.textContent).toBe('/vara/ny');
    expect(container.querySelector('output')?.dataset.name).toBeUndefined();
  });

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
