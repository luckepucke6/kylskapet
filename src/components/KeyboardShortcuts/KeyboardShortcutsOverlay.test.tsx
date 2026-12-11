// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { dispatchShortcut } from './KeyboardShortcutsOverlay';

describe('dispatchShortcut', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('dispatches the shortcut key in the application event', () => {
    const listener = vi.fn();
    window.addEventListener('iskafferi:dispatch-shortcut', listener);

    dispatchShortcut('3');

    expect(listener).toHaveBeenCalledOnce();
    expect((listener.mock.calls[0][0] as CustomEvent).detail).toBe('3');
    window.removeEventListener('iskafferi:dispatch-shortcut', listener);
  });
});
