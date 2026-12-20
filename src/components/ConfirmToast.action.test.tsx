// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { describe, expect, it, vi } from 'vitest';
import { ConfirmToast } from './ConfirmToast';

describe('ConfirmToast action', () => {
  it('visar actionknappen bredvid Ångra och anropar onRun', () => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    const container = document.createElement('div');
    document.body.append(container);
    const root = createRoot(container);
    const onRun = vi.fn();
    act(() => root.render(<ConfirmToast text="Borttagen" onUndo={() => undefined} action={{ label: 'Lägg på listan', onRun }} />));
    const labels = [...container.querySelectorAll('button')].map((b) => b.textContent);
    expect(labels).toEqual(['Lägg på listan', 'Ångra']);
    act(() => container.querySelector('button')!.click());
    expect(onRun).toHaveBeenCalledOnce();
    act(() => root.unmount());
    container.remove();
  });
});
