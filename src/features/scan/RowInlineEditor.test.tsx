// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { BatchEntryDetails } from './batchQueue';
import { clickButton, setExpiry } from '../../test/dateInput';
import { RowInlineEditor } from './RowInlineEditor';

const details: BatchEntryDetails = {
  placeId: null, category: 'other', qtyType: 'count', count: 3,
  level: 4, amount: null, unit: null, expiresOn: null,
};

describe('RowInlineEditor', () => {
  const onChange = vi.fn();
  const onMore = vi.fn();
  let container: HTMLDivElement;
  let root: ReturnType<typeof createRoot>;

  beforeEach(() => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    vi.clearAllMocks();
    container = document.createElement('div');
    document.body.append(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  function render(value = details, disabled = false, moreUnavailable?: boolean) {
    act(() => root.render(
      <RowInlineEditor
        details={value}
        disabled={disabled}
        {...(moreUnavailable === undefined ? {} : { moreUnavailable })}
        onChange={onChange}
        onMore={onMore}
      />,
    ));
  }

  function button(selector: string) {
    const control = container.querySelector<HTMLButtonElement>(selector);
    expect(control).not.toBeNull();
    return control!;
  }

  function buttonWithText(label: string) {
    const control = [...container.querySelectorAll('button')].find((candidate) => candidate.textContent?.trim() === label);
    expect(control).toBeDefined();
    return control!;
  }

  it.each([['Mycket kvar', 4], ['Under hälften', 2]])('väljer nivån %s och sätter antal till ett', (label, level) => {
    render({ ...details, qtyType: 'level' });

    act(() => button(`[role="radio"][aria-label="${label}"]`).click());

    expect(onChange).toHaveBeenCalledExactlyOnceWith({ ...details, qtyType: 'level', level, count: 1 });
  });

  it('byter från nivå till antal när Antal väljs', () => {
    const half: BatchEntryDetails = { ...details, qtyType: 'level', level: 2, count: 1 };
    render(half);

    act(() => buttonWithText('Antal').click());

    expect(onChange).toHaveBeenCalledExactlyOnceWith({ ...half, qtyType: 'count' });
  });

  it('visar Antal bara i antalsläge och kan öka antalet', () => {
    render();
    expect(container.querySelector('[data-quick-level]')).toBeNull();
    act(() => button('[role="group"][aria-label="Antal"] button[aria-label="Öka"]').click());
    expect(onChange).toHaveBeenCalledExactlyOnceWith({ ...details, count: 4 });

    render({ ...details, qtyType: 'level', count: 1 });
    expect(container.querySelector('[role="group"][aria-label="Antal"]')).toBeNull();

    render({ ...details, qtyType: 'weight', count: 1 });
    expect(container.querySelector('[role="group"][aria-label="Antal"]')).toBeNull();
  });

  it('visar Mängd i viktläge och ökar mängden med gram som standardenhet', () => {
    const weight: BatchEntryDetails = { ...details, qtyType: 'weight', count: 1, amount: 250 };
    render(weight);

    expect(container.querySelector('[role="group"][aria-label="Mängd"] small')?.textContent).toBe('g');
    act(() => button('[role="group"][aria-label="Mängd"] button[aria-label="Öka"]').click());

    expect(onChange).toHaveBeenCalledExactlyOnceWith({ ...weight, amount: 300, unit: 'g' });
  });

  it('sparar ett bäst före-val som ISO-datum och rensar det med Inget datum', () => {
    // Använd lokal tid så att datumvalet är stabilt i olika tidszoner.
    vi.setSystemTime(new Date(2026, 11, 12, 12));
    render();

    clickButton(container, 'Lägg till bäst före');
    setExpiry(container, '2026-12-15');

    const dated: BatchEntryDetails = { ...details, expiresOn: '2026-12-15', dateKind: 'best_before' };
    expect(onChange).toHaveBeenCalledExactlyOnceWith(dated);

    render(dated);
    act(() => buttonWithText('Rensa').click());

    expect(onChange.mock.calls).toEqual([[dated], [{ ...details, dateKind: null }]]);
  });

  it('anropar onMore när Fler val klickas', () => {
    render();
    act(() => buttonWithText('Fler val').click());

    expect(onMore).toHaveBeenCalledTimes(1);
  });

  it('inaktiverar Fler val medan uppslaget pågår', () => {
    render(details, false, true);
    const moreButton = buttonWithText('Fler val när uppslaget är klart');

    expect(moreButton.disabled).toBe(true);
    act(() => moreButton.click());
    expect(onMore).not.toHaveBeenCalled();
  });

  it('blockerar klick på nivå, antal och bäst före när editorn är inaktiverad', () => {
    render(details, true);

    act(() => {
      buttonWithText('Nivå').click();
      button('[role="group"][aria-label="Antal"] button[aria-label="Öka"]').click();
      buttonWithText('Lägg till bäst före').click();
    });

    expect(onChange).not.toHaveBeenCalled();
  });
});
