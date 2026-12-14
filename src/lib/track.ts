import { ensureHousehold } from '../features/auth/useHousehold';
import { supabase } from './supabase';

let retryAfter = 0;

/** Loggar en händelse i bakgrunden. Appens flöde fortsätter även vid loggningsfel. */
export function track(event: string, source?: string, meta?: Record<string, unknown>): void {
  if (import.meta.env.MODE === 'test' || !event) return;

  void Promise.resolve().then(async () => {
    if (globalThis.navigator?.onLine === false || Date.now() < retryAfter) return;

    const { data, error: sessionError } = await supabase.auth.getSession();
    const userId = data.session?.user.id;
    if (sessionError || !userId) return;

    const householdId = await ensureHousehold(supabase, userId);
    const json = JSON.stringify(meta ?? {});
    // Lämna utrymme för PostgreSQL:s JSON-formatering och spara ett kort utdrag om det behövs.
    const limitedMeta = new TextEncoder().encode(json).byteLength <= 1000
      ? JSON.parse(json)
      : { truncated: true, preview: json.slice(0, 256).replace(/[\uD800-\uDBFF]$/, '') };

    const { error } = await supabase.from('app_events').insert({
      household_id: householdId,
      user_id: userId,
      event: Array.from(event).slice(0, 64).join(''),
      source: source === undefined ? null : Array.from(source).slice(0, 32).join(''),
      meta: limitedMeta,
    });
    // Pausa efter saknad tabell så täta händelser inte upprepar samma anrop.
    if (error?.code === 'PGRST205' || error?.code === '42P01') {
      retryAfter = Date.now() + 60_000;
    }
  }).catch(() => {
    // Loggningen får misslyckas tyst, även före migrationen.
  });
}
