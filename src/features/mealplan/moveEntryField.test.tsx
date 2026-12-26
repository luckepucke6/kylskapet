// @vitest-environment jsdom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MoveEntry } from './MoveEntry';

const message = 'Välj ett datum inom ett år från idag.';

describe('MoveEntry', () => {
  let container: HTMLDivElement;
  let root: Root;
  const onMove = vi.fn(async (_day: string) => true);

  const input = () => container.querySelector<HTMLInputElement>('input[type="date"]')!;
  const button = () => container.querySelector<HTMLButtonElement>('button')!;
  const alert = () => container.querySelector('[role="alert"]');

  // Skriv värdet via den inbyggda settern så att React märker ändringen
  function type(value: string) {
    act(() => {
      const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!;
      setter.call(input(), value);
      input().dispatchEvent(new Event('input', { bubbles: true }));
    });
  }

  // React lyssnar på focusout för onBlur
  async function blur() {
    await act(async () => {
      input().dispatchEvent(new FocusEvent('focusout', { bubbles: true }));
    });
  }

  beforeEach(() => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    // Frys dagens datum
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 11, 26, 12));
    onMove.mockClear();
    container = document.createElement('div');
    document.body.append(container);
    root = createRoot(container);
    act(() => root.render(<MoveEntry title="Soppa" day="2026-12-28" onMove={onMove} />));
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('visar fel och flyttar inte när årtalet är halvskrivet', async () => {
    type('0002-12-23');
    await blur();

    expect(onMove).not.toHaveBeenCalled();
    expect(alert()?.textContent).toBe(message);
    expect(input().getAttribute('aria-invalid')).toBe('true');
  });

  it('tar bort felmeddelandet när värdet ändras', async () => {
    type('0002-12-23');
    await blur();
    type('2026-12-30');

    expect(alert()).toBeNull();
    expect(input().getAttribute('aria-invalid')).toBe('false');
  });

  it('flyttar exakt en gång när Flytta klickas direkt efter att fältet lämnats', async () => {
    // Flytten hålls öppen så att klicket kommer medan den pågår
    let finish: (moved: boolean) => void = () => {};
    onMove.mockImplementationOnce(() => new Promise<boolean>((resolve) => { finish = resolve; }));
    type('2026-12-30');

    // Samma act: knappen har inte hunnit inaktiveras mellan blur och klick
    await act(async () => {
      input().dispatchEvent(new FocusEvent('focusout', { bubbles: true }));
      button().click();
    });
    await act(async () => finish(true));

    expect(onMove).toHaveBeenCalledTimes(1);
    expect(onMove).toHaveBeenCalledWith('2026-12-30');
  });

  it('gör inget och visar inget fel när värdet är oförändrat', async () => {
    await blur();

    expect(onMove).not.toHaveBeenCalled();
    expect(alert()).toBeNull();
  });

  it('gör inget och visar inget fel när fältet är tomt', async () => {
    type('');
    await blur();

    expect(onMove).not.toHaveBeenCalled();
    expect(alert()).toBeNull();
  });

  it('har Flytta inaktiv vid ett halvskrivet årtal', () => {
    type('0002-12-23');
    expect(button().disabled).toBe(true);
  });
});
