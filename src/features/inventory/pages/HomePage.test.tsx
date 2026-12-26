// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import { expect, it, vi } from 'vitest';
import { GUIDE_SEEN_KEY } from '../../../components/Guide/guideSeen';
import { keys } from '../../../lib/queryKeys';
import { HomePage } from './HomePage';

vi.mock('../../auth/AuthProvider', () => ({ useAuth: () => ({ signOut: vi.fn() }) }));
vi.mock('../../auth/useHousehold', () => ({
  useHousehold: () => ({ householdId: 'hh-1', loading: false, error: null }),
}));
vi.mock('../../../lib/supabase', () => ({ supabase: {}, isSupabaseConfigured: true }));
vi.mock('../../../components/Motion/useCountUp', () => ({ useCountUp: (value: number) => value }));

it('visar logga, platsrader med symbol och länkarna på Hem', () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  window.localStorage.setItem(GUIDE_SEEN_KEY, 'true');
  const queryClient = new QueryClient({ defaultOptions: { queries: { staleTime: Infinity } } });
  queryClient.setQueryData(keys.places('hh-1'), [{ id: 'p1', name: 'Kyl', kind: 'fridge' }]);
  queryClient.setQueryData(keys.items('hh-1'), []);
  const container = document.createElement('div');
  const root = createRoot(container);
  act(() => root.render(
    <QueryClientProvider client={queryClient}><MemoryRouter><HomePage /></MemoryRouter></QueryClientProvider>,
  ));

  expect(container.querySelector('h1')?.textContent).toBe('iSkafferi');
  expect(container.querySelector('button[aria-label="Hjälp"]')).not.toBeNull();
  const place = container.querySelector('[data-tour="places"] button.sk-place')!;
  expect(place.querySelector('.sk-place__background svg')).not.toBeNull();
  expect(place.textContent).toContain('Kyl');
  expect(place.textContent).toContain('0 varor');
  expect(place.textContent).toContain('Inga aktiva datumpåminnelser');
  const hrefs = [...container.querySelectorAll('a')].map((a) => a.getAttribute('href'));
  expect(hrefs).toEqual(expect.arrayContaining(
    ['/inventera', '/lager', '/recept', '/grundvaror', '/hushall', '/installningar'],
  ));
  expect(container.textContent).toContain('Logga ut');

  act(() => root.unmount());
  queryClient.clear();
  window.localStorage.removeItem(GUIDE_SEEN_KEY);
  vi.unstubAllGlobals();
});
