// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useBarcodeInput, type UseBarcodeInputOptions } from './useBarcodeInput';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

function renderHook(options: UseBarcodeInputOptions) {
  const container = document.createElement('div');
  document.body.appendChild(container);
  const root = createRoot(container);

  // Keep the hook test independent of a testing-library package the project does not use.
  function HookHost({ current }: { current: UseBarcodeInputOptions }) {
    useBarcodeInput(current);
    return null;
  }

  act(() => {
    root.render(<HookHost current={options} />);
  });

  return {
    rerender(nextOptions: UseBarcodeInputOptions) {
      act(() => {
        root.render(<HookHost current={nextOptions} />);
      });
    },
    unmount() {
      act(() => root.unmount());
      container.remove();
    },
  };
}

function dispatchKey(target: EventTarget, key: string): KeyboardEvent {
  const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true });
  act(() => {
    target.dispatchEvent(event);
  });
  return event;
}

describe('useBarcodeInput', () => {
  let hook: ReturnType<typeof renderHook> | undefined;
  let button: HTMLButtonElement;

  beforeEach(() => {
    vi.useFakeTimers();
    button = document.createElement('button');
    document.body.appendChild(button);
  });

  afterEach(() => {
    hook?.unmount();
    hook = undefined;
    button.remove();
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('scans on Enter and stops the digit events before other listeners', () => {
    const onScan = vi.fn();
    hook = renderHook({ enabled: true, onScan });
    // Later capture listeners and target listeners must not see consumed barcode keys.
    const laterWindowListener = vi.fn();
    const buttonListener = vi.fn();
    window.addEventListener('keydown', laterWindowListener, true);
    button.addEventListener('keydown', buttonListener);

    const events = [...'12345678'].map((digit) => dispatchKey(button, digit));
    const enter = dispatchKey(button, 'Enter');

    expect(onScan).toHaveBeenCalledExactlyOnceWith('12345678');
    expect(events.every((event) => event.defaultPrevented)).toBe(true);
    expect(enter.defaultPrevented).toBe(true);
    expect(laterWindowListener).not.toHaveBeenCalled();
    expect(buttonListener).not.toHaveBeenCalled();

    window.removeEventListener('keydown', laterWindowListener, true);
    button.removeEventListener('keydown', buttonListener);
  });

  it('dispatches a lone digit as a shortcut after about 150 ms', () => {
    hook = renderHook({ enabled: true, onScan: vi.fn() });
    const shortcutListener = vi.fn();
    window.addEventListener('iskafferi:dispatch-shortcut', shortcutListener);

    dispatchKey(button, '1');
    act(() => vi.advanceTimersByTime(149));
    expect(shortcutListener).not.toHaveBeenCalled();

    act(() => vi.advanceTimersByTime(1));
    expect(shortcutListener).toHaveBeenCalledOnce();
    expect((shortcutListener.mock.calls[0][0] as CustomEvent).detail).toBe('1');

    window.removeEventListener('iskafferi:dispatch-shortcut', shortcutListener);
  });

  it('on touch devices accepts slow Bluetooth scans and never dispatches digit shortcuts', () => {
    Object.defineProperty(navigator, 'maxTouchPoints', { value: 5, configurable: true });
    try {
      const onScan = vi.fn();
      hook = renderHook({ enabled: true, onScan });
      const shortcutListener = vi.fn();
      window.addEventListener('iskafferi:dispatch-shortcut', shortcutListener);

      // Gaps measured from a real scanner on an iPhone, up to ~400 ms.
      const gaps = [0, 46, 85, 134, 50, 118, 30, 86, 165, 138, 94, 282, 150];
      [...'7393274877427'].forEach((digit, index) => {
        act(() => vi.advanceTimersByTime(gaps[index]));
        dispatchKey(button, digit);
      });
      act(() => vi.advanceTimersByTime(401));
      dispatchKey(button, 'Enter');

      // A lone digit followed by Enter must not become a shortcut either.
      act(() => vi.advanceTimersByTime(3000));
      dispatchKey(button, '1');
      dispatchKey(button, 'Enter');
      act(() => vi.advanceTimersByTime(3000));

      expect(onScan).toHaveBeenCalledExactlyOnceWith('7393274877427');
      expect(shortcutListener).not.toHaveBeenCalled();
      window.removeEventListener('iskafferi:dispatch-shortcut', shortcutListener);
    } finally {
      Object.defineProperty(navigator, 'maxTouchPoints', { value: 0, configurable: true });
    }
  });

  it.each(['input', 'textarea', 'select'])('ignores keys targeted at %s elements', (tagName) => {
    const onScan = vi.fn();
    hook = renderHook({ enabled: true, onScan });
    const editable = document.createElement(tagName);

    const digit = dispatchKey(editable, '1');
    const enter = dispatchKey(editable, 'Enter');

    expect(digit.defaultPrevented).toBe(false);
    expect(enter.defaultPrevented).toBe(false);
    expect(onScan).not.toHaveBeenCalled();
  });

  it('does not capture keys when disabled', () => {
    const onScan = vi.fn();
    hook = renderHook({ enabled: false, onScan });
    const listener = vi.fn();
    button.addEventListener('keydown', listener);

    const digit = dispatchKey(button, '1');
    const enter = dispatchKey(button, 'Enter');

    expect(digit.defaultPrevented).toBe(false);
    expect(enter.defaultPrevented).toBe(false);
    expect(listener).toHaveBeenCalledTimes(2);
    expect(onScan).not.toHaveBeenCalled();
  });

  it('lets Enter through when it is not ending a scan', () => {
    hook = renderHook({ enabled: true, onScan: vi.fn() });

    expect(dispatchKey(button, 'Enter').defaultPrevented).toBe(false);
  });
});
