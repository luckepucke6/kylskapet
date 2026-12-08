// @vitest-environment jsdom
import { act, useRef } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useFocusTrap } from './useFocusTrap';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

function mockNonEmptyClientRects() {
  const rect = {
    x: 0,
    y: 0,
    top: 0,
    left: 0,
    right: 100,
    bottom: 24,
    width: 100,
    height: 24,
    toJSON: () => ({}),
  } as DOMRect;
  return vi
    .spyOn(HTMLElement.prototype, 'getClientRects')
    .mockReturnValue([rect] as unknown as DOMRectList);
}

function TrapWithSkippedButton({ onEscape }: { onEscape?: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  useFocusTrap(ref, { active: true, onEscape });

  return (
    <div ref={ref} role="dialog" aria-modal="true" tabIndex={-1}>
      <button type="button" data-testid="first">
        Första
      </button>
      <button type="button" data-testid="last-tabbable">
        Sista
      </button>
      <button type="button" tabIndex={-1} data-testid="skipped">
        Ej tabbbar
      </button>
    </div>
  );
}

function NestedModals({
  onOuterEscape,
  onInnerEscape,
}: {
  onOuterEscape: () => void;
  onInnerEscape: () => void;
}) {
  const outerRef = useRef<HTMLDivElement>(null);
  const innerRef = useRef<HTMLDivElement>(null);
  useFocusTrap(outerRef, { active: true, onEscape: onOuterEscape });
  useFocusTrap(innerRef, { active: true, onEscape: onInnerEscape });

  return (
    <>
      <div ref={outerRef} role="dialog" aria-modal="true" tabIndex={-1} data-testid="outer">
        <button type="button">Yttre</button>
        <div ref={innerRef} role="dialog" aria-modal="true" tabIndex={-1} data-testid="inner">
          <button type="button">Inre</button>
        </div>
      </div>
    </>
  );
}

describe('useFocusTrap', () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    mockNonEmptyClientRects();
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => {
      root.unmount();
    });
    container.remove();
    vi.restoreAllMocks();
  });

  it('wraps Tab from last tabbable element to first and skips button with tabIndex=-1', () => {
    act(() => {
      root.render(<TrapWithSkippedButton />);
    });

    const first = container.querySelector<HTMLButtonElement>('[data-testid="first"]')!;
    const lastTabbable = container.querySelector<HTMLButtonElement>('[data-testid="last-tabbable"]')!;
    const skipped = container.querySelector<HTMLButtonElement>('[data-testid="skipped"]')!;

    act(() => {
      lastTabbable.focus();
    });
    expect(document.activeElement).toBe(lastTabbable);

    const tabEvent = new KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true });
    act(() => {
      document.dispatchEvent(tabEvent);
    });

    expect(tabEvent.defaultPrevented).toBe(true);
    expect(document.activeElement).toBe(first);
    expect(document.activeElement).not.toBe(skipped);
  });

  it('wraps Shift+Tab from first tabbable element to last and skips button with tabIndex=-1', () => {
    act(() => {
      root.render(<TrapWithSkippedButton />);
    });

    const first = container.querySelector<HTMLButtonElement>('[data-testid="first"]')!;
    const lastTabbable = container.querySelector<HTMLButtonElement>('[data-testid="last-tabbable"]')!;
    const skipped = container.querySelector<HTMLButtonElement>('[data-testid="skipped"]')!;

    act(() => {
      first.focus();
    });
    expect(document.activeElement).toBe(first);

    // Shift+Tab på första fokusbara elementet ska wrappa runt till sista tabbbara.
    const shiftTabEvent = new KeyboardEvent('keydown', {
      key: 'Tab',
      shiftKey: true,
      bubbles: true,
      cancelable: true,
    });
    act(() => {
      document.dispatchEvent(shiftTabEvent);
    });

    expect(shiftTabEvent.defaultPrevented).toBe(true);
    expect(document.activeElement).toBe(lastTabbable);
    expect(document.activeElement).not.toBe(skipped);
  });

  it('calls onEscape only for the topmost modal when nested modals are open', () => {
    const onOuterEscape = vi.fn();
    const onInnerEscape = vi.fn();

    act(() => {
      root.render(<NestedModals onOuterEscape={onOuterEscape} onInnerEscape={onInnerEscape} />);
    });

    const escEvent = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true });
    act(() => {
      document.dispatchEvent(escEvent);
    });

    expect(escEvent.defaultPrevented).toBe(true);
    expect(onInnerEscape).toHaveBeenCalledTimes(1);
    expect(onOuterEscape).not.toHaveBeenCalled();
  });
});
