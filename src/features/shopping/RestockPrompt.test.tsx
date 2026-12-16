// @vitest-environment jsdom
import { act, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../lib/supabase', () => ({ supabase: {} }));
// Förenklat ark som exponerar locked och onClose.
vi.mock('../../components/Motion/BottomSheet', () => ({
  BottomSheet: ({ label, onClose, locked, children }: {
    label: string;
    onClose: () => void;
    locked?: boolean;
    children: ReactNode;
  }) => (
    <section role="dialog" aria-label={label} data-locked={String(Boolean(locked))}>
      <button type="button" data-testid="close" onClick={onClose} />
      {children}
    </section>
  ),
}));

import { RestockPrompt } from './RestockPrompt';

let root: Root | null = null;
let host: HTMLDivElement | null = null;

function render(busy: boolean, onAnswer: (yes: boolean) => void) {
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
  act(() => {
    root!.render(
      <QueryClientProvider client={new QueryClient()}>
        <RestockPrompt name="Mjölk" busy={busy} onAnswer={onAnswer} />
      </QueryClientProvider>,
    );
  });
}

afterEach(() => {
  act(() => root?.unmount());
  host?.remove();
});

describe('RestockPrompt', () => {
  it('visar texter och svarar Ja/Nej', () => {
    const onAnswer = vi.fn();
    render(false, onAnswer);
    expect(host!.textContent).toContain('Mjölk är slut');
    expect(host!.textContent).toContain('Vill du lägga Mjölk på inköpslistan?');
    const buttons = Array.from(host!.querySelectorAll('button')).filter((b) => b.textContent);
    act(() => buttons.find((b) => b.textContent === 'Ja')!.click());
    act(() => buttons.find((b) => b.textContent === 'Nej')!.click());
    expect(onAnswer).toHaveBeenNthCalledWith(1, true);
    expect(onAnswer).toHaveBeenNthCalledWith(2, false);
  });

  it('stängning av arket räknas som Nej', () => {
    const onAnswer = vi.fn();
    render(false, onAnswer);
    act(() => host!.querySelector<HTMLButtonElement>('[data-testid="close"]')!.click());
    expect(onAnswer).toHaveBeenCalledWith(false);
  });

  it('låser arket och knapparna medan busy', () => {
    render(true, vi.fn());
    expect(host!.querySelector('[role="dialog"]')!.getAttribute('data-locked')).toBe('true');
    expect(host!.textContent).toContain('Lägger till…');
    const buttons = Array.from(host!.querySelectorAll('button')).filter((b) => b.textContent);
    expect(buttons.every((b) => b.disabled)).toBe(true);
  });
});
