import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import type { Session } from '@supabase/supabase-js';
import { supabase } from '../../lib/supabase';
import { resetHouseholdCache } from './useHousehold';

interface AuthValue {
  session: Session | null;
  loading: boolean;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthValue | null>(null);

/** Håller reda på inloggad session och laddningsstatus. */
export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);

  // Rensar all användarbunden cache (frågor, hushåll, receptcache)
  const clearUserCaches = useCallback(() => {
    queryClient.clear();
    resetHouseholdCache();
    for (let index = sessionStorage.length - 1; index >= 0; index -= 1) {
      const key = sessionStorage.key(index);
      if (key?.startsWith('skafferi-recipes')) sessionStorage.removeItem(key);
    }
  }, [queryClient]);

  useEffect(() => {
    let lastUserId: string | null = null;
    // Hämta befintlig session vid start
    supabase.auth.getSession().then(({ data }) => {
      lastUserId = data.session?.user.id ?? null;
      setSession(data.session);
    }).catch(() => {
      setSession(null);
    }).finally(() => setLoading(false));
    // Lyssna på inloggning/utloggning
    const { data } = supabase.auth.onAuthStateChange((_event, s) => {
      const nextUserId = s?.user.id ?? null;
      // Utloggad (även i annan flik) eller annan användare: släng gammal data
      if (lastUserId && nextUserId !== lastUserId) clearUserCaches();
      lastUserId = nextUserId;
      setSession(s);
      setLoading(false);
    });
    return () => data.subscription.unsubscribe();
  }, [clearUserCaches]);

  const signOut = async () => {
    const { error } = await supabase.auth.signOut();
    if (error) throw error;
    // Rensa först efter lyckad utloggning
    clearUserCaches();
    try { window.localStorage.removeItem('sk-putaway-mode'); } catch { /* ignoreras */ }
  };

  return <AuthContext.Provider value={{ session, loading, signOut }}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth måste användas inom AuthProvider');
  return ctx;
}
