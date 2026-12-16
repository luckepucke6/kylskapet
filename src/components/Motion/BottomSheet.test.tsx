// @vitest-environment jsdom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { BottomSheet } from './BottomSheet';

let root: Root | null = null;
let host: HTMLDivElement | null = null;

function render(locked: boolean, onClose: () => void) {
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
  act(() => {
    root!.render(<BottomSheet label="Test" onClose={onClose} locked={locked}><button>Inne</button></BottomSheet>);
  });
}

afterEach(() => {
  act(() => root?.unmount());
  host?.remove();
  root = null;
  host = null;
});

describe('BottomSheet locked', () => {
  it('stänger inte på Escape eller scrim-klick när locked', async () => {
    vi.useFakeTimers();
    const onClose = vi.fn();
    render(true, onClose);
    act(() => {
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    });
    act(() => {
      host!.querySelector<HTMLButtonElement>('button[aria-label="Stäng"]')!.click();
    });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(2000);
    });
    vi.useRealTimers();
    expect(onClose).not.toHaveBeenCalled();
    expect(host!.querySelector('[role="dialog"]')).not.toBeNull();
  });
});
