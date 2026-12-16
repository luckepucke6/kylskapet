// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { App } from '../../../App';
import { GUIDE_SEEN_KEY } from '../../../components/Guide/guideSeen';
import { keys } from '../../../lib/queryKeys';

const householdId = 'hh-1';

vi.mock('../../auth/AuthProvider', () => ({
  AuthProvider: ({ children }: { children: ReactNode }) => children,
  useAuth: () => ({ session: { user: { id: 'user-1' } }, loading: false, signOut: vi.fn() }),
}));

vi.mock('../../auth/useHousehold', () => ({
  useHousehold: () => ({ householdId, loading: false, error: null }),
}));

vi.mock('../../../lib/supabase', () => ({ supabase: {}, isSupabaseConfigured: true }));
vi.mock('../../../lib/track', () => ({ track: vi.fn() }));

it('öppnar Inventory via Inventera-länken på Hem', async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  window.history.replaceState(null, '', '/');
  window.localStorage.setItem(GUIDE_SEEN_KEY, 'true');
  const queryClient = new QueryClient({ defaultOptions: { queries: { staleTime: Infinity } } });
  queryClient.setQueryData(keys.places(householdId), []);
  queryClient.setQueryData(keys.items(householdId), []);
  const container = document.createElement('div');
  document.body.appendChild(container);
  const root = createRoot(container);

  try {
    act(() => root.render(<QueryClientProvider client={queryClient}><App /></QueryClientProvider>));
    const link = container.querySelector<HTMLAnchorElement>('#home-places + a');
    expect(link?.textContent).toBe('Inventera');
    expect(link?.getAttribute('href')).toBe('/inventera');

    await act(async () => link!.click());

    expect(window.location.pathname).toBe('/inventera');
    expect(container.querySelector('#inventory-places')?.textContent).toBe('Välj plats');
  } finally {
    act(() => root.unmount());
    queryClient.clear();
    container.remove();
    window.history.replaceState(null, '', '/');
    window.localStorage.removeItem(GUIDE_SEEN_KEY);
    vi.unstubAllGlobals();
  }
});
