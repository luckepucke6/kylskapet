// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { dispatchShortcut, KeyboardShortcutsController } from './KeyboardShortcutsOverlay';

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

vi.mock('../../features/auth/AuthProvider', () => ({
  useAuth: () => ({ session: {} }),
}));

function CurrentRoute() {
  const { pathname, state } = useLocation();
  return <output data-background={state?.backgroundLocation?.pathname}>{pathname}</output>;
}

it('öppnar Ny vara som ark över aktuell sida med kortkommandot N', () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  const container = document.createElement('div');
  const root = createRoot(container);
  try {
    act(() => root.render(
      <MemoryRouter initialEntries={['/skanna']}>
        <KeyboardShortcutsController />
        <CurrentRoute />
      </MemoryRouter>,
    ));
    act(() => dispatchShortcut('n'));
    const route = container.querySelector('output');
    expect(route?.textContent).toBe('/vara/ny');
    expect(route?.dataset.background).toBe('/skanna');
  } finally {
    act(() => root.unmount());
    vi.unstubAllGlobals();
  }
});
