import { useQuery } from '@tanstack/react-query';
import type { SupabaseClient } from '@supabase/supabase-js';
import { supabase } from '../../lib/supabase';
import { useAuth } from './AuthProvider';
import { keys } from '../../lib/queryKeys';

// Pågående/klara anrop per användare, skyddar mot dubbelkörning (StrictMode)
const inflight = new Map<string, Promise<string>>();
let cachedUserId: string | null = null;

/** Hämtar användarens hushåll, eller skapar ett om det saknas (exakt en gång). */
export function ensureHousehold(client: SupabaseClient, userId: string): Promise<string> {
  if (cachedUserId && cachedUserId !== userId) inflight.clear();
  cachedUserId = userId;
  const existing = inflight.get(userId);
  if (existing) return existing;
  const p = (async () => {
    const membership = client
      .from('household_members')
      .select('household_id')
      .eq('user_id', userId);
    const orderedMembership = membership.order
      ? membership.order('created_at', { ascending: true })
      : membership;
    const { data, error } = await orderedMembership.limit(1);
    if (error) throw error;
    if (data && data.length > 0) return data[0].household_id as string;
    const res = await client.rpc('create_household', { name: 'Mitt hushåll' });
    if (res.error) throw res.error;
    return res.data as string;
  })();
  inflight.set(userId, p);
  // Vid fel tillåts nytt försök
  p.catch(() => {
    if (inflight.get(userId) === p) inflight.delete(userId);
  });
  return p;
}

/** Test-hjälp: rensa cachen. */
export function resetHouseholdCache() {
  inflight.clear();
  cachedUserId = null;
}

export function useHousehold() {
  const { session } = useAuth();
  const userId = session?.user.id;
  const query = useQuery({
    queryKey: keys.household(userId ?? ''),
    queryFn: () => ensureHousehold(supabase, userId!),
    enabled: Boolean(userId),
    // create_household muterar: ingen automatisk omkörning, visa det riktiga felet
    retry: false,
  });
  return {
    householdId: query.data ?? null,
    loading: Boolean(userId) && query.isPending,
    error: query.error ? (query.error instanceof Error && query.error.message ? query.error.message : 'Kunde inte hämta ditt hushåll.') : null,
  };
}
