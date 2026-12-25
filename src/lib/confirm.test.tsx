// @vitest-environment jsdom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ConfirmProvider, useConfirm, useConfirmOutlet } from './confirm';

describe('useConfirm', () => {
  let container: HTMLDivElement;
  let root: Root;
  let confirm: ReturnType<typeof useConfirm>;
  const status = () => container.querySelector('[role="status"]');
  const undoButton = () => container.querySelector('button');

  function Consumer({ withOutlet }: { withOutlet?: boolean }) {
    confirm = useConfirm();
    const outlet = useConfirmOutlet();
    return withOutlet ? <div role="dialog" ref={outlet} /> : null;
  }

  beforeEach(() => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    vi.useFakeTimers();
    container = document.createElement('div');
    document.body.append(container);
    root = createRoot(container);
    act(() => root.render(<ConfirmProvider><Consumer /></ConfirmProvider>));
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('visar kvittensen med Ångra och tar bort den efter 8 sekunder', () => {
    act(() => confirm({ text: 'Mjölk borttagen', undo: vi.fn() }));

    expect(status()?.textContent).toBe('Mjölk borttagen');
    expect(undoButton()?.textContent).toBe('Ångra');
    act(() => vi.advanceTimersByTime(7999));
    expect(status()?.textContent).toBe('Mjölk borttagen');
    act(() => vi.advanceTimersByTime(1));
    expect(status()?.textContent).toBe('');
    expect(undoButton()).toBeNull();
  });

  it('tar bort en kvittens utan knappar efter 2,5 sekunder', () => {
    act(() => confirm({ text: 'Ägg tillagd' }));

    expect(undoButton()).toBeNull();
    act(() => vi.advanceTimersByTime(2499));
    expect(status()?.textContent).toBe('Ägg tillagd');
    act(() => vi.advanceTimersByTime(1));
    expect(status()?.textContent).toBe('');
  });

  it('ersätter den gamla kvittensen och startar om tiden', () => {
    act(() => confirm({ text: 'Mjölk borttagen', undo: vi.fn() }));
    act(() => vi.advanceTimersByTime(2000));
    act(() => confirm({ text: 'Ägg tillagd' }));
    act(() => vi.advanceTimersByTime(500));

    expect(status()?.textContent).toBe('Ägg tillagd');
    expect(undoButton()).toBeNull();
    act(() => vi.advanceTimersByTime(2000));
    expect(status()?.textContent).toBe('');
  });

  it('anropar Ångra en gång även vid dubbelklick', async () => {
    const undo = vi.fn(async () => undefined);
    act(() => confirm({ text: 'Mjölk borttagen', undo }));
    const button = undoButton()!;
    await act(async () => {
      button.click();
      button.click();
    });

    expect(undo).toHaveBeenCalledOnce();
    expect(status()?.textContent).toBe('');
  });

  it('visar ett felmeddelande om Ångra misslyckas', async () => {
    const undo = vi.fn().mockRejectedValue(new Error('Nätverksfel'));
    act(() => confirm({ text: 'Mjölk borttagen', undo }));
    await act(async () => undoButton()!.click());

    expect(status()?.textContent).toBe('Det gick inte att ångra.');
    expect(undoButton()).toBeNull();
  });

  it('behåller en ny kvittens om ett tidigare Ångra misslyckas', async () => {
    let reject!: (error: Error) => void;
    const undo = () => new Promise<void>((_, fail) => { reject = fail; });
    act(() => confirm({ text: 'Mjölk borttagen', undo }));
    act(() => undoButton()!.click());
    act(() => confirm({ text: 'Ägg tillagd' }));
    await act(async () => reject(new Error('Nätverksfel')));

    expect(status()?.textContent).toBe('Ägg tillagd');
  });

  it('placerar Ångra i det öppna arket och behåller kvittensen när arket stängs', () => {
    act(() => root.render(<ConfirmProvider><Consumer withOutlet /></ConfirmProvider>));
    act(() => confirm({ text: 'Mjölk borttagen', undo: vi.fn() }));
    expect(container.querySelector('[role="dialog"] button')).toBe(undoButton());

    act(() => root.render(<ConfirmProvider><Consumer /></ConfirmProvider>));
    expect(undoButton()?.textContent).toBe('Ångra');
  });
});
