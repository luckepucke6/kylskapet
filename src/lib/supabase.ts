import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

/**
 * Anger om Supabase-miljövariablerna är konfigurerade i .env.
 */
export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseAnonKey);

if (!isSupabaseConfigured) {
  console.warn(
    'Supabase-miljövariabler saknas. Kopiera .env.example till .env och fyll i VITE_SUPABASE_URL och VITE_SUPABASE_ANON_KEY.',
  );
}

/**
 * Delad Supabase-klient skapad från import.meta.env.
 */
export const supabase = createClient(
  supabaseUrl || 'http://localhost:54321',
  supabaseAnonKey || 'placeholder-anon-key',
);
