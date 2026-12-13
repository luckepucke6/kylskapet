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

  // Skriver text i fältet som en användare och returnerar senaste värdet från onChange.
  function typeText(onChange: ReturnType<typeof vi.fn>, text: string, decimal?: boolean) {
    act(() => {
      root.render(<Stepper value={0} min={0} onChange={onChange} label="Mängd" decimal={decimal} />);
    });
    const input = container.querySelector<HTMLInputElement>('input[data-stepper-input="true"]')!;
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!;
    act(() => {
      setter.call(input, text);
      input.dispatchEvent(new Event('input', { bubbles: true }));
    });
    return input;
  }

  it('decimal: "1,5" och "1.5" ger 1.5', () => {
    for (const text of ['1,5', '1.5']) {
      const onChange = vi.fn();
      const input = typeText(onChange, text, true);
      expect(onChange).toHaveBeenLastCalledWith(1.5);
      expect(input.getAttribute('inputmode')).toBe('decimal');
    }
  });

  it('utan decimal-prop godtas bara siffror', () => {
    const onChange = vi.fn();
    const input = typeText(onChange, '1,5');
    // Kommatecknet filtreras bort och blir 15.
    expect(onChange).toHaveBeenLastCalledWith(15);
    expect(input.getAttribute('inputmode')).toBe('numeric');
  });

  it('decimalsteg avrundas så 0.1 + 0.2 ger 0.3', () => {
    const onChange = vi.fn();
    act(() => {
      root.render(<Stepper value={0.1 + 0.2 - 0.1} min={0} onChange={onChange} step={0.1} decimal label="Mängd" />);
    });
    // Värdet 0.2 (+ flyttalsfel) ökas med 0.1.
    act(() => { container.querySelector<HTMLButtonElement>('button[aria-label="Öka"]')!.click(); });
    expect(onChange).toHaveBeenLastCalledWith(0.3);
  });
});
