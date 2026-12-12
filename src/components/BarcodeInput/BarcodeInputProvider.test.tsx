// @vitest-environment jsdom
import { act, useEffect } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  BarcodeInputProvider,
  useBarcodeReceiver,
  type BarcodeReceiver,
} from './BarcodeInputProvider';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

function RegisteredReceiver({ receiver }: { receiver: BarcodeReceiver }) {
  const { register } = useBarcodeReceiver();
  useEffect(() => register(receiver), [receiver, register]);
  return null;
}

describe('BarcodeInputProvider', () => {
  let container: HTMLDivElement;
  let root: Root;
  let button: HTMLButtonElement;

  beforeEach(() => {
    vi.useFakeTimers();
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
    button = document.createElement('button');
    document.body.appendChild(button);
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
    button.remove();
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  function scan(barcode = '12345678') {
    act(() => {
      for (const digit of barcode) {
        button.dispatchEvent(new KeyboardEvent('keydown', { key: digit, bubbles: true, cancelable: true }));
      }
      button.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }));
    });
  }

  it('sends a scan to the topmost registered receiver', () => {
    const first = vi.fn();
    const second = vi.fn();

    // The later sibling registers last and therefore owns the top of the receiver stack.
    act(() => {
      root.render(
        <BarcodeInputProvider>
          <RegisteredReceiver receiver={first} />
          <RegisteredReceiver receiver={second} />
        </BarcodeInputProvider>,
      );
    });
    scan();

    expect(first).not.toHaveBeenCalled();
    expect(second).toHaveBeenCalledExactlyOnceWith('12345678');
  });

  it('removes a receiver from the stack when it unregisters', () => {
    const first = vi.fn();
    const second = vi.fn();

    act(() => {
      root.render(
        <BarcodeInputProvider>
          <RegisteredReceiver receiver={first} />
          <RegisteredReceiver receiver={second} />
        </BarcodeInputProvider>,
      );
    });
    act(() => {
      root.render(
        <BarcodeInputProvider>
          <RegisteredReceiver receiver={first} />
        </BarcodeInputProvider>,
      );
    });
    scan();

    expect(first).toHaveBeenCalledExactlyOnceWith('12345678');
    expect(second).not.toHaveBeenCalled();
  });

  it('calls the fallback when the receiver stack is empty', () => {
    const fallback = vi.fn();

    act(() => {
      root.render(<BarcodeInputProvider onFallbackScan={fallback}>Innehåll</BarcodeInputProvider>);
    });
    scan();

    expect(fallback).toHaveBeenCalledExactlyOnceWith('12345678');
  });
});
