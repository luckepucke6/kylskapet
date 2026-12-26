// @vitest-environment jsdom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { HouseholdPage } from './HouseholdPage';

const { rpc, resetHouseholdCache, assign } = vi.hoisted(() => ({
  rpc: vi.fn(),
  resetHouseholdCache: vi.fn(),
  assign: vi.fn(),
}));

vi.mock('../../../lib/supabase', () => ({ supabase: { rpc } }));
vi.mock('../../auth/AuthProvider', () => ({
  useAuth: () => ({ session: { user: { id: 'user-1' } } }),
}));
vi.mock('../../auth/useHousehold', () => ({
  resetHouseholdCache,
  useHousehold: () => ({ householdId: 'hh-1', loading: false, error: null }),
}));

describe('HouseholdPage: gå med i ett hushåll', () => {
  let container: HTMLDivElement;
  let root: Root;

  // Fyll i koden och skicka formuläret
  async function join(code: string) {
    const input = container.querySelector<HTMLInputElement>('input[aria-label="Kod"]')!;
    act(() => {
      const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!;
      setter.call(input, code);
      input.dispatchEvent(new Event('input', { bubbles: true }));
    });
    await act(async () => container.querySelector<HTMLButtonElement>('button[type="submit"]')!.click());
  }

  beforeEach(() => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    // jsdom kan inte navigera: byt ut location så att assign kan följas
    vi.stubGlobal('location', { href: window.location.href, assign });
    vi.clearAllMocks();
    container = document.createElement('div');
    document.body.append(container);
    root = createRoot(container);
    act(() => root.render(
      <QueryClientProvider client={new QueryClient()}>
        <MemoryRouter><HouseholdPage /></MemoryRouter>
      </QueryClientProvider>,
    ));
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
    vi.unstubAllGlobals();
  });

  it.each([
    [
      'P0003',
      'own household not empty',
      'Ditt eget hushåll har varor, inköp, grundvaror, recept, kommande måltider eller fler medlemmar. Töm det först, annars skulle det raderas.',
    ],
    ['P0002', 'invalid or expired invite', 'Koden är fel, utgången eller redan använd.'],
  ])('visar rätt fel vid %s och navigerar inte', async (code, errorMessage, text) => {
    rpc.mockResolvedValue({ data: null, error: { code, message: errorMessage } });

    await join('ABCD1234');

    expect(rpc).toHaveBeenCalledWith('accept_invite', { invite_code: 'ABCD1234' });
    expect(container.querySelector('[role="alert"]')?.textContent).toBe(text);
    expect(resetHouseholdCache).not.toHaveBeenCalled();
    expect(assign).not.toHaveBeenCalled();
  });

  // Kontrollerar att assign-spionen verkligen fångar navigeringen
  it('navigerar till startsidan när koden godtas', async () => {
    rpc.mockResolvedValue({ data: 'hh-2', error: null });

    await join('ABCD1234');

    expect(resetHouseholdCache).toHaveBeenCalledTimes(1);
    expect(assign).toHaveBeenCalledWith(import.meta.env.BASE_URL);
  });
});
