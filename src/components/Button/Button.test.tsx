// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { Button } from './Button';

// Varianten danger ska ge klassen sk-btn--danger
it('renderar variant danger med rätt klass', () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  const container = document.createElement('div');
  const root = createRoot(container);
  try {
    act(() => root.render(<Button variant="danger">Radera</Button>));
    const btn = container.querySelector('button')!;
    expect(btn.className).toContain('sk-btn--danger');
    expect(btn.className).toContain('sk-btn ');
  } finally {
    act(() => root.unmount());
  }
});
