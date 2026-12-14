// @vitest-environment jsdom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const { rows, fromMock, listeners } = vi.hoisted(() => ({
  rows: { current: {} as Record<string, string[] | Error> },
  fromMock: vi.fn(),
  listeners: new Map<string, () => void>(),
}));

vi.mock('../../lib/supabase', () => {
  fromMock.mockImplementation(() => {
    let household = '';
    let from = 0;
    let to = Number.MAX_SAFE_INTEGER;
    const chain: Record<string, unknown> = {};
    for (const name of ['select', 'not', 'neq', 'order']) chain[name] = () => chain;
    chain.eq = (_column: string, value: string) => { household = value; return chain; };
    // Dubbeln respekterar range precis som databasen.
    chain.range = (start: number, end: number) => { from = start; to = end; return chain; };
    chain.abortSignal = async () => {
      const result = rows.current[household];
      if (result instanceof Error) return { data: null, error: { message: result.message } };
      return { data: (result ?? []).slice(from, to + 1).map((brand) => ({ brand })), error: null };
    };
    return chain;
  });
  return { supabase: { from: fromMock } };
});
vi.mock('./api', () => ({
  subscribeToBrandChanges: (householdId: string, listener: () => void) => {
    listeners.set(householdId, listener);
    return () => listeners.delete(householdId);
  },
}));

import { useBrandSuggestions } from './useBrandSuggestions';

let latest: string[] = [];
function Probe({ householdId, input }: { householdId: string; input: string }) {
  latest = useBrandSuggestions(householdId, input);
  return null;
}

describe('useBrandSuggestions', () => {
  let container: HTMLDivElement;
  let root: Root;
  let client: QueryClient;

  function render(householdId: string, input: string) {
    act(() => root.render(
      <QueryClientProvider client={client}><Probe householdId={householdId} input={input} /></QueryClientProvider>,
    ));
  }
  const flush = async () => {
    // Flera varv så att långsamma CI-körningar hinner lösa frågan.
    for (let i = 0; i < 5; i++) await act(async () => { await new Promise((resolve) => setTimeout(resolve, 10)); });
  };

  beforeEach(() => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    fromMock.mockClear();
    listeners.clear();
    rows.current = { 'hh-1': ['Arla', 'Santa Maria'], 'hh-2': ['Axfood'] };
    latest = [];
    client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    container = document.createElement('div');
    document.body.append(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
    vi.unstubAllGlobals();
  });

  it('hämtar inte märken under två tecken', async () => {
    render('hh-1', 'a');
    await flush();
    expect(fromMock).not.toHaveBeenCalled();
    expect(latest).toEqual([]);
  });

  it('cachar per hushåll och hämtar bara en gång för flera inmatningar', async () => {
    render('hh-1', 'arl');
    await flush();
    expect(latest).toEqual(['Arla']);
    render('hh-1', 'sa');
    await flush();
    expect(latest).toEqual(['Santa Maria']);
    expect(fromMock).toHaveBeenCalledTimes(1);
  });

  it('visar inte gamla hushållets förslag efter byte av hushåll', async () => {
    render('hh-1', 'arl');
    await flush();
    expect(latest).toEqual(['Arla']);
    render('hh-2', 'arl');
    expect(latest).toEqual([]);
    await flush();
    expect(latest).toEqual([]);
    render('hh-2', 'ax');
    await flush();
    expect(latest).toEqual(['Axfood']);
  });

  it('ger tom lista vid nätfel', async () => {
    rows.current = { 'hh-1': new Error('Nätet föll') };
    render('hh-1', 'arl');
    await flush();
    expect(latest).toEqual([]);
  });

  it('invalideras och hämtar om efter sparande', async () => {
    render('hh-1', 'arl');
    await flush();
    expect(latest).toEqual(['Arla']);
    rows.current['hh-1'] = ['Arla', 'Arlas Nya'];
    await act(async () => listeners.get('hh-1')?.());
    await flush();
    expect(latest).toEqual(['Arla', 'Arlas Nya']);
  });

  it('hittar ett unikt märke efter rad 1000 genom att hämta flera sidor', async () => {
    rows.current = { 'hh-1': [...Array.from({ length: 1000 }, (_, i) => `Fyllnad ${i}`), 'Zebramärket'] };
    render('hh-1', 'zebra');
    // Tre sidor hämtas i följd.
    for (let i = 0; i < 5; i += 1) await flush();
    expect(latest).toEqual(['Zebramärket']);
    expect(fromMock.mock.calls.length).toBeGreaterThan(1);
  });
});
