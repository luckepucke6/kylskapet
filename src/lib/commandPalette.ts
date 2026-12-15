import type { Item, Place } from '../features/inventory/types';
import type { ShortcutId } from './keyboardShortcuts';

export type CommandGroup = 'actions' | 'places' | 'items';

export interface PaletteEntry {
  id: string;
  group: CommandGroup;
  title: string;
  subtitle?: string;
  keywords?: string[];
  shortcutId?: ShortcutId;
  to?: string;
  actionType?: 'focus-search' | 'focus-nav' | 'toggle-help';
}

export const COMMAND_GROUP_LABELS: Record<CommandGroup, string> = {
  actions: 'Åtgärder & sidor',
  places: 'Platser',
  items: 'Varor i lagret',
};

const GROUP_ORDER: Record<CommandGroup, number> = {
  actions: 0,
  places: 1,
  items: 2,
};

export function buildActionEntries(): PaletteEntry[] {
  return [
    { id: 'action:new-item', group: 'actions', title: 'Ny vara', subtitle: 'Lägg till i lagret', keywords: ['lägg till', 'skapa'], shortcutId: 'new-item', to: '/vara/ny' },
    { id: 'action:scan-many', group: 'actions', title: 'Skanna flera', subtitle: 'Lägg till varor i rad', keywords: ['streckkod'], to: '/skanna' },
    { id: 'action:home', group: 'actions', title: 'Hem', subtitle: 'Översikt', keywords: ['start', 'översikt'], shortcutId: 'nav-home', to: '/' },
    { id: 'action:inventory', group: 'actions', title: 'Lager', subtitle: 'Alla varor hemma', keywords: ['skafferi', 'varor', 'alla'], shortcutId: 'nav-inventory', to: '/lager' },
    { id: 'action:shopping', group: 'actions', title: 'Inköpslista', subtitle: 'Handla och bocka av', keywords: ['handla', 'butik', 'lista'], shortcutId: 'nav-shopping', to: '/lista' },
    { id: 'action:recipes', group: 'actions', title: 'Recept', subtitle: 'Förslag utifrån lagret', keywords: ['mat', 'laga', 'förslag'], shortcutId: 'nav-recipes', to: '/recept' },
    { id: 'action:meal-plan', group: 'actions', title: 'Matsedel', subtitle: 'Planera måltider', keywords: ['veckomeny'], to: '/matsedel' },
    { id: 'action:saved-recipes', group: 'actions', title: 'Mina recept', subtitle: 'Sparade recept och favoriter', keywords: ['favoriter', 'sparade', 'recept'], to: '/recept/sparade' },
    { id: 'action:new-recipe', group: 'actions', title: 'Nytt recept', subtitle: 'Spara eller importera recept', keywords: ['importera', 'skapa recept'], to: '/recept/nytt' },
    { id: 'action:staples', group: 'actions', title: 'Alltid hemma', subtitle: 'Grundvaror', keywords: ['grundvaror', 'basvaror'], to: '/grundvaror' },
    { id: 'action:settings', group: 'actions', title: 'Inställningar', subtitle: 'Profil, redskap & kortkommandon', keywords: ['profil', 'allergi', 'redskap', 'kortkommandon', 'genvägar'], shortcutId: 'nav-settings', to: '/installningar' },
    { id: 'action:household', group: 'actions', title: 'Hushåll', subtitle: 'Bjud in eller hantera hushåll', keywords: ['inbjudan', 'familj', 'kod'], to: '/hushall' },
    { id: 'action:print', group: 'actions', title: 'Skriv ut lager', subtitle: 'Utskrift, JSON och text', keywords: ['export', 'json', 'utskrift'], to: '/lager/utskrift' },
    { id: 'action:focus-search', group: 'actions', title: 'Fokusera sökfält', subtitle: 'Hoppa till sidans sökruta', keywords: ['sök', 'hitta'], shortcutId: 'focus-search', actionType: 'focus-search' },
    { id: 'action:focus-nav', group: 'actions', title: 'Fokusera menyraden', subtitle: 'Hoppa till huvudmenyn', keywords: ['meny', 'navigering', 'flikar'], shortcutId: 'focus-nav', actionType: 'focus-nav' },
    { id: 'action:help', group: 'actions', title: 'Visa tangentbordsgenvägar', subtitle: 'Översikt över kortkommandon', keywords: ['hjälp', 'genvägar', 'kortkommandon'], shortcutId: 'toggle-help', actionType: 'toggle-help' },
  ];
}

export function buildPlaceEntries(places: readonly Pick<Place, 'id' | 'name'>[]): PaletteEntry[] {
  return places.map((place) => ({
    id: `place:${place.id}`,
    group: 'places',
    title: place.name,
    subtitle: 'Öppna plats',
    to: `/plats/${place.id}`,
  }));
}

export function buildItemEntries(
  items: readonly (Pick<Item, 'id' | 'name' | 'place_id'> & { search_terms?: (string | null)[] | null })[],
  places: readonly Pick<Place, 'id' | 'name'>[],
): PaletteEntry[] {
  const placeNames = new Map(places.map((p) => [p.id, p.name]));
  return items.map((item) => ({
    id: `item:${item.id}`,
    group: 'items',
    title: item.name,
    subtitle: placeNames.get(item.place_id) ?? 'Lagervara',
    keywords: Array.isArray(item.search_terms) ? item.search_terms.filter((term): term is string => typeof term === 'string') : undefined,
    to: `/vara/${item.id}`,
  }));
}

function scoreEntry(entry: PaletteEntry, tokens: string[]): number {
  const title = entry.title.toLowerCase();
  const subtitle = (entry.subtitle ?? '').toLowerCase();
  const keywords = (entry.keywords ?? []).map((k) => k.toLowerCase());
  const haystack = [title, subtitle, ...keywords].join(' ');

  for (const token of tokens) {
    if (!haystack.includes(token)) return 0;
  }

  const fullQuery = tokens.join(' ');
  if (title === fullQuery) return 100;
  if (title.startsWith(fullQuery)) return 85;

  const titleWords = title.split(/\s+/);
  if (tokens.every((token) => titleWords.some((word) => word.startsWith(token)))) {
    return 70;
  }

  if (tokens.every((token) => title.includes(token))) {
    return 55;
  }

  if (keywords.some((k) => k.startsWith(fullQuery)) || subtitle.startsWith(fullQuery)) {
    return 40;
  }

  return 25;
}

export function filterPaletteEntries(
  entries: readonly PaletteEntry[],
  query: string,
  maxTotal = 20,
): PaletteEntry[] {
  const normalized = query.trim().toLowerCase();
  if (!normalized) {
    const actions = entries.filter((e) => e.group === 'actions').slice(0, 8);
    const places = entries.filter((e) => e.group === 'places').slice(0, 6);
    const items = entries.filter((e) => e.group === 'items').slice(0, Math.max(0, maxTotal - actions.length - places.length));
    return [...actions, ...places, ...items].slice(0, maxTotal);
  }

  const tokens = normalized.split(/\s+/).filter(Boolean);
  const scored: { entry: PaletteEntry; score: number }[] = [];

  for (const entry of entries) {
    const score = scoreEntry(entry, tokens);
    if (score > 0) {
      scored.push({ entry, score });
    }
  }

  scored.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    const groupDiff = GROUP_ORDER[a.entry.group] - GROUP_ORDER[b.entry.group];
    if (groupDiff !== 0) return groupDiff;
    return a.entry.title.localeCompare(b.entry.title, 'sv');
  });

  return scored.slice(0, maxTotal).map((item) => item.entry);
}
