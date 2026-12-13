// @vitest-environment jsdom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ItemTimeFields } from './ItemTimeFields';
import type { ItemTimes, PlaceKind } from '../types';

describe('ItemTimeFields', () => {
  let container: HTMLDivElement;
  let root: Root;
  const onChange = vi.fn();

  beforeEach(() => {
    (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-12-13T12:00:00Z'));
    onChange.mockClear();
    container = document.createElement('div');
    document.body.append(container);
    root = createRoot(container);
  });
  afterEach(() => {
    act(() => root.unmount());
    container.remove();
    vi.useRealTimers();
  });

  const render = (times: ItemTimes, placeKind: PlaceKind | undefined = 'fridge', returning = false, itemName?: string) =>
    act(() => root.render(<ItemTimeFields times={times} placeKind={placeKind} itemName={itemName} returningToFridge={returning} onChange={onChange} />));
  const buttons = () => Array.from(container.querySelectorAll('button'));

  it('Kyltid okänd när chilled_at saknas', () => {
    render({ cooked_at: '2026-12-12T10:00:00Z' });
    expect(container.textContent).toContain('Kyltid okänd');
    expect(container.textContent).not.toContain('Ange att kyltiden är okänd');
  });

  it('visar ålder i kylen', () => {
    render({ chilled_at: '2026-12-12T18:00:00Z' });
    expect(container.textContent).toContain('I kylen sedan igår · 18 timmar');
  });

  it('flytt ur kylen: ingen kylperiod visas men tillagningstid kvar', () => {
    render({ cooked_at: '2026-12-12T10:00:00Z', chilled_at: null }, 'freezer');
    expect(container.textContent).toContain('Tillagad igår');
    expect(container.textContent).not.toContain('I kylen sedan');
    expect(container.textContent).not.toContain('Kyltid okänd');
  });

  it('återflytt till kylen frågar efter ny start', () => {
    render({ chilled_at: null }, 'fridge', true);
    expect(container.textContent).toContain('Ange starten för den senaste perioden i kylen.');
    render({ chilled_at: null }, 'fridge', false);
    expect(container.textContent).not.toContain('Ange starten för den senaste perioden');
  });

  it('påminnelse och passerad påminnelse visas', () => {
    render({ reminder_on: '2026-12-14' });
    expect(container.textContent).toContain('Påminnelse i morgon');
    render({ reminder_on: '2026-12-10' });
    expect(container.textContent).toContain('Påminnelsen har passerat');
    expect(buttons().some((b) => b.textContent === 'Ta bort påminnelse')).toBe(true);
  });

  it('påminnelse och tillagningstid är oberoende av varandra', () => {
    render({ reminder_on: '2026-12-14' });
    expect(container.textContent).toContain('Tillagningstid okänd');
    render({ cooked_at: '2026-12-12T10:00:00Z' });
    expect(container.textContent).toContain('Ingen påminnelse');
  });

  it('Påminn mig i morgon sätter bara reminder_on', () => {
    render({});
    act(() => buttons().find((b) => b.textContent === 'Påminn mig i morgon')?.click());
    expect(onChange).toHaveBeenCalledWith({ reminder_on: '2026-12-14' });
  });

  it('Ange att kyltiden är okänd sätter bara chilled_at null', () => {
    render({ chilled_at: '2026-12-12T18:00:00Z' });
    act(() => buttons().find((b) => b.textContent === 'Ange att kyltiden är okänd')?.click());
    expect(onChange).toHaveBeenCalledWith({ chilled_at: null });
  });

  it('kylråd med källa visas bara i kyl och för mattyp med råd', () => {
    const t = { chilled_at: '2026-12-12T18:00:00Z' };
    render(t, 'fridge', false, 'kokt pasta');
    expect(container.querySelector('a[href*="livsmedelsverket"]')).not.toBeNull();
    render(t, 'freezer', false, 'kokt pasta');
    expect(container.querySelector('a[href*="livsmedelsverket"]')).toBeNull();
    render(t, 'fridge', false, 'kokt ris');
    expect(container.querySelector('a[href*="livsmedelsverket"]')).toBeNull();
    expect(container.textContent).toMatch(/Välj själv/);
  });
});
