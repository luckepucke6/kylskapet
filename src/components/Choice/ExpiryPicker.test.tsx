// @vitest-environment jsdom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ExpiryPicker } from './ExpiryPicker';
import { setExpiry } from '../../test/dateInput';

describe('ExpiryPicker', () => {
  let container: HTMLDivElement;
  let root: Root;
  const onChange = vi.fn();

  beforeEach(() => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    vi.clearAllMocks();
    // Fast dag så att "idag" är stabil
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 11, 20, 12));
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

  const render = (value: string, allowNone?: boolean) => act(() => root.render(
    <ExpiryPicker value={value} onChange={onChange} {...(allowNone === undefined ? {} : { allowNone })} />,
  ));
  const input = () => container.querySelector<HTMLInputElement>('input[type="date"][aria-label="Bäst före"]')!;
  const clear = () => [...container.querySelectorAll('button')].find((b) => b.textContent?.trim() === 'Rensa');

  it('visar dagens datum i fältet när inget är valt, utan snabbval', () => {
    render('');
    expect(input().value).toBe('2026-12-20');
    expect(container.textContent).not.toContain('1 vecka');
    expect(container.textContent).not.toContain('3 dagar');
    expect(container.querySelector('select')).toBeNull();
    expect(clear()).toBeUndefined();
  });

  it('anropar onChange med idag när fältet får fokus utan värde', () => {
    render('');
    act(() => { input().dispatchEvent(new FocusEvent('focusin', { bubbles: true })); });
    expect(onChange).toHaveBeenCalledExactlyOnceWith('2026-12-20');
  });

  it('anropar inte onChange med idag vid fokus när ett värde finns', () => {
    render('2026-12-25');
    act(() => { input().dispatchEvent(new FocusEvent('focusin', { bubbles: true })); });
    expect(onChange).not.toHaveBeenCalled();
  });

  it('anropar onChange med valt datum', () => {
    render('');
    setExpiry(container, '2026-12-31');
    expect(onChange).toHaveBeenCalledExactlyOnceWith('2026-12-31');
  });

  it('visar valt värde och Rensa, som tömmer värdet', () => {
    render('2026-12-25');
    expect(input().value).toBe('2026-12-25');
    act(() => clear()!.click());
    expect(onChange).toHaveBeenCalledExactlyOnceWith('');
  });

  it('döljer Rensa när allowNone är false', () => {
    render('2026-12-25', false);
    expect(clear()).toBeUndefined();
  });
});
