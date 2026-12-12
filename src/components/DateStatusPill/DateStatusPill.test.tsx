// @vitest-environment jsdom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { DateStatusPill, type DateStatusPillProps } from './DateStatusPill';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const now = new Date('2026-12-12T11:00:00Z');

describe('DateStatusPill med item', () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });
  afterEach(() => {
    act(() => root.unmount());
    container.remove();
  });
  const show = (props: DateStatusPillProps) => act(() => root.render(<DateStatusPill {...props} />));

  it('mjöl bäst före igår: neutral stil, ingen ikon', () => {
    show({ date: '2026-12-11', now, item: { name: 'Mjöl', category: 'dry', placeKind: 'pantry', dateKind: 'best_before' } });
    const pill = container.querySelector('.sk-pill')!;
    expect(pill.textContent).toContain('Bäst före igår');
    expect(pill.className).not.toMatch(/sk-pill--/);
    expect(pill.querySelector('svg')).toBeNull();
  });
  it('passerad sista förbrukningsdag: varningsstil med ikon', () => {
    show({ date: '2026-12-11', now, item: { name: 'Skinka', dateKind: 'use_by' } });
    expect(container.textContent).toContain('Sista förbrukningsdag passerad');
    expect(container.querySelector('.sk-pill--expired')).not.toBeNull();
    expect(container.querySelector('svg')).not.toBeNull();
  });
  it('inget datum: renderar inget', () => {
    show({ date: null, now, item: { name: 'Mjöl', dateKind: 'best_before' } });
    expect(container.firstChild).toBeNull();
  });
});
