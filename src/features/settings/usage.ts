import { supabase } from '../../lib/supabase';

export interface UsageEvent {
  event: string;
  source: string | null;
  created_at: string;
  meta: Record<string, unknown> | null;
}

export interface UsageRow {
  key: string;
  d30: number;
  d90: number;
}

export interface UsageSummary {
  pages: UsageRow[];
  actions: UsageRow[];
  unusedPages: string[];
  topRemoved: { name: string; count: number }[];
}

export const KNOWN_PAGES = [
  '/', '/lager', '/lager/utskrift', '/plats/:id', '/vara/ny', '/vara/:id', '/grundvaror', '/hushall',
  '/installningar', '/lista', '/skanna', '/matsedel', '/recept', '/recept/sparade', '/recept/nytt',
  '/recept/:id/redigera', '/installningar/anvandning', '/inventera',
] as const;

const DAY = 86_400_000;

function count(events: UsageEvent[], keyOf: (e: UsageEvent) => string | null, now: number): UsageRow[] {
  const map = new Map<string, UsageRow>();
  for (const e of events) {
    const key = keyOf(e);
    if (!key) continue;
    const age = now - Date.parse(e.created_at);
    if (!(age >= -DAY && age <= 90 * DAY)) continue;
    const row = map.get(key) ?? { key, d30: 0, d90: 0 };
    row.d90 += 1;
    if (age <= 30 * DAY) row.d30 += 1;
    map.set(key, row);
  }
  return [...map.values()].sort((a, b) => b.d30 - a.d30 || b.d90 - a.d90 || a.key.localeCompare(b.key, 'sv'));
}

export function summarizeUsage(events: UsageEvent[], now = Date.now()): UsageSummary {
  const pageEvents = events.filter((e) => e.event === 'page_view');
  const pages = count(pageEvents, (e) => e.source, now);
  const actions = count(events.filter((e) => e.event !== 'page_view'), (e) => e.event, now);
  const recentPages = new Set(
    pageEvents.filter((e) => {
      const age = now - Date.parse(e.created_at);
      return age >= -DAY && age <= 60 * DAY;
    }).map((e) => e.source),
  );
  const removed = new Map<string, number>();
  for (const e of events) {
    const age = now - Date.parse(e.created_at);
    if (!(age >= -DAY && age <= 90 * DAY)) continue;
    const name = e.event === 'item_removed' && typeof e.meta?.name === 'string' ? e.meta.name.trim() : '';
    if (name) removed.set(name, (removed.get(name) ?? 0) + 1);
  }
  const topRemoved = [...removed].map(([name, n]) => ({ name, count: n }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, 'sv')).slice(0, 10);
  return { pages, actions, unusedPages: KNOWN_PAGES.filter((p) => !recentPages.has(p)), topRemoved };
}

export async function fetchUsageEvents(householdId: string): Promise<UsageEvent[]> {
  const since = new Date(Date.now() - 90 * DAY).toISOString();
  const all: UsageEvent[] = [];
  // Sidor om 1000 (API-gränsen) med stabil ordning, tills en sida är kortare.
  for (let page = 0; page < 50; page += 1) {
    const { data, error } = await supabase
      .from('app_events')
      .select('event, source, created_at, meta')
      .eq('household_id', householdId)
      .gte('created_at', since)
      .order('created_at', { ascending: false })
      .order('id', { ascending: false })
      .range(page * 1000, page * 1000 + 999);
    if (error) throw new Error('Användningen kunde inte hämtas.');
    const rows = (data ?? []) as UsageEvent[];
    all.push(...rows);
    if (rows.length < 1000) break;
  }
  return all;
}
