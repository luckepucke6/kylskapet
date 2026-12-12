// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { InventorySearch } from './InventorySearch';

describe('InventorySearch', () => {
  let container: HTMLDivElement;
  let root: ReturnType<typeof createRoot>;
  const onChange = vi.fn();

  beforeEach(() => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    onChange.mockClear();
    container = document.createElement('div');
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => root.unmount());
    vi.unstubAllGlobals();
  });

  function render(value: string, resultCount: number) {
    act(() => root.render(
      <InventorySearch
        label="Sök i lagret"
        value={value}
        onChange={onChange}
        resultCount={resultCount}
        totalCount={3}
      />,
    ));
  }

  function clearButton() {
    return container.querySelector<HTMLButtonElement>('button[aria-label="Rensa sökning"]');
  }

  it('visar ett namngivet sökfält men ingen rensningsknapp eller träffstatus när värdet är tomt', () => {
    render('', 3);

    const input = container.querySelector<HTMLInputElement>('input[aria-label="Sök i lagret"]');
    expect(input?.value).toBe('');
    expect(clearButton()).toBeNull();
    expect(container.querySelector('[role="status"]')).toBeNull();
  });

  it.each([
    [1, '1 träff'],
    [2, '2 träffar'],
    [0, '0 träffar'],
  ])('visar %i träffar med rätt böjning i träffstatusen', (count, label) => {
    render('ost', count);

    expect(container.querySelector('[role="status"]')?.textContent).toBe(label);
  });

  it('visar rensningsknappen för blanksteg men räknar dem inte som en sökning', () => {
    render('  ', 3);

    expect(clearButton()).not.toBeNull();
    expect(container.querySelector('[role="status"]')).toBeNull();
  });

  it('skickar ett tomt värde när användaren rensar sökningen', () => {
    render('ost', 1);

    const button = clearButton();
    expect(button).not.toBeNull();
    act(() => button!.click());

    expect(onChange).toHaveBeenCalledExactlyOnceWith('');
  });
});
