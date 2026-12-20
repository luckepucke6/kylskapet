import { act } from 'react';

// Sätter ett datum i datumfältet "Bäst före" så att Reacts onChange körs.
export function setExpiry(container: ParentNode, value: string) {
  const input = container.querySelector<HTMLInputElement>('input[type="date"][aria-label="Bäst före"]');
  if (!input) throw new Error('Datumfältet saknas');
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!;
  act(() => {
    setter.call(input, value);
    input.dispatchEvent(new Event('input', { bubbles: true }));
    input.dispatchEvent(new Event('change', { bubbles: true }));
  });
}

// Trycker på knappen med exakt denna text.
export function clickButton(container: ParentNode, label: string) {
  const btn = [...container.querySelectorAll('button')].find((b) => b.textContent?.trim() === label);
  if (!btn) throw new Error(`Knappen "${label}" saknas`);
  act(() => btn.click());
}
