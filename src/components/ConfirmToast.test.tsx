// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { ConfirmToast } from './ConfirmToast';

it('visar text i en artig statusyta och använder en dold linjeikon', () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  const container = document.createElement('div');
  const root = createRoot(container);
  try {
    act(() => root.render(<ConfirmToast text="Ägg tillagd" />));

    const status = container.querySelector('[role="status"]');
    expect(status?.getAttribute('aria-live')).toBe('polite');
    expect(status?.textContent).toBe('Ägg tillagd');
    expect(container.querySelector('[aria-hidden="true"] svg')?.getAttribute('stroke')).toBe('currentColor');
    expect(container.querySelector('button')).toBeNull();
  } finally {
    act(() => root.unmount());
    vi.unstubAllGlobals();
  }
});
