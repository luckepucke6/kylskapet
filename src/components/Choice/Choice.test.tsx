// @vitest-environment jsdom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Stepper } from './Choice';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

describe('Stepper', () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => {
      root.unmount();
    });
    container.remove();
  });

  it('omits spinbutton/aria-value* attributes and points aria-describedby to arrow hint', () => {
    act(() => {
      root.render(<Stepper value={5} min={0} max={10} onChange={vi.fn()} label="Antal" />);
    });

    const input = container.querySelector<HTMLInputElement>('input[data-stepper-input="true"]');
    expect(input).not.toBeNull();
    expect(input!.getAttribute('role')).toBeNull();
    expect(input!.hasAttribute('aria-valuenow')).toBe(false);
    expect(input!.hasAttribute('aria-valuemin')).toBe(false);
    expect(input!.hasAttribute('aria-valuemax')).toBe(false);

    const describedBy = input!.getAttribute('aria-describedby');
    expect(describedBy).toBeTruthy();
    const descriptionEl = document.getElementById(describedBy!);
    expect(descriptionEl?.textContent).toBe('← → ändrar värdet');
  });

  it('updates value via onChange when pressing ArrowRight and ArrowLeft', () => {
    const onChange = vi.fn();

    act(() => {
      root.render(<Stepper value={5} min={0} max={10} onChange={onChange} label="Antal" />);
    });

    const input = container.querySelector<HTMLInputElement>('input[data-stepper-input="true"]')!;

    act(() => {
      input.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true, cancelable: true }));
    });
    expect(onChange).toHaveBeenCalledWith(6);

    act(() => {
      input.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true, cancelable: true }));
    });
    expect(onChange).toHaveBeenCalledWith(4);
  });
});
