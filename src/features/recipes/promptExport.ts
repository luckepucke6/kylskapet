import { assessDate } from '../../lib/dateRules';
import { getLevelLabel } from '../../lib/levels';
import { isAvailable } from '../inventory/availability';
import type { Item, PlaceKind, Staple } from '../inventory/types';
import type { HouseholdSettings } from '../settings/types';
import { filterRecipeItems, type HealthLevel, type RecipeCategory } from './api';

// Felmeddelanden som i fetchRecipes
export const EMPTY_PANTRY_MESSAGE = 'Lägg till några varor först';
export const DATE_CHECK_MESSAGE = 'Några varor behöver kontroll av märkningen innan de kan användas i recept';

const categoryText: Record<RecipeCategory | 'any', string> = {
  any: 'valfri måltid',
  breakfast: 'frukost',
  lunch: 'lunch',
  dinner: 'middag',
  snack: 'mellanmål',
  lunchbox: 'matlådor',
  dessert: 'efterrätt',
};

const healthText: Record<HealthLevel, string> = {
  any: 'valfritt',
  healthy: 'hälsosamt',
  balanced: 'balanserat',
  indulgent: 'lyxigare',
};

const placeText: Record<PlaceKind, string> = {
  fridge: 'kyl', freezer: 'frys', pantry: 'skafferi', spice: 'kryddor', fruit: 'frukt', custom: 'annan plats',
};

export interface PromptInput {
  items: Item[];
  places: { id: string; name: string; kind: PlaceKind }[];
  staples: Staple[];
  // Profilen som gäller för sökningen (inkl. ändringar)
  profile: HouseholdSettings;
  options: {
    category: RecipeCategory | 'any';
    portions: number;
    count: number;
    maxMissing: number;
    healthLevel: HealthLevel;
    mustUse?: string[];
    useAll?: boolean;
  };
  now?: Date;
}

function quantity(item: Item): string {
  if (item.qty_type === 'count') return `${item.count ?? 0} st`;
  if (item.qty_type === 'weight') return `${item.amount ?? 0} ${item.unit ?? ''}`.trim();
  return getLevelLabel(item.level ?? 0);
}

function list(values: string[]): string {
  return values.length ? values.join(', ') : 'inga';
}

// Bygger en svensk textprompt för en vanlig chatt. Kastar samma fel som fetchRecipes vid tomt lager.
export function buildRecipePrompt({ items, places, staples, profile, options, now = new Date() }: PromptInput): string {
  const placeById = new Map(places.map((place) => [place.id, place]));
  const placeKinds = new Map(places.map((place) => [place.id, place.kind]));
  const inStock = items.filter((item) => isAvailable(item) && placeById.has(item.place_id));
  if (inStock.length === 0) throw new Error(EMPTY_PANTRY_MESSAGE);
  // Varor som kräver datumkontroll lämnas ut
  const eligible = filterRecipeItems(inStock, placeKinds, now);
  if (eligible.length === 0) throw new Error(DATE_CHECK_MESSAGE);

  // Varor som går ut snart först
  const rows = eligible.map((item) => {
    const assessment = assessDate({
      name: item.name, category: item.category, expiresOn: item.expires_on,
      placeKind: placeKinds.get(item.place_id), dateKind: item.date_kind, now,
    });
    const place = placeById.get(item.place_id)!;
    const date = item.expires_on
      ? `, ${item.date_kind === 'use_by' ? 'sista förbrukningsdag' : 'bäst före'} ${item.expires_on}`
      : '';
    return {
      days: assessment.daysLeft ?? Number.POSITIVE_INFINITY,
      text: `- ${item.name} (${placeText[place.kind]}: ${place.name}): ${quantity(item)}${date}`,
    };
  }).sort((a, b) => a.days - b.days).map((row) => row.text);

  const allowedNames = new Set(eligible.map((item) => item.name.trim().toLocaleLowerCase('sv-SE')));
  const mustUse = (options.mustUse ?? []).filter((name) => allowedNames.has(name.trim().toLocaleLowerCase('sv-SE')));
  const pantryRule = options.useAll || mustUse.length === 0
    ? 'Använd gärna allt jag har hemma, men du behöver inte använda allt.'
    : `Recepten ska använda dessa varor: ${mustUse.join(', ')}.`;

  const lines = [
    'Du är en hjälpsam svensk matlagningsassistent. Föreslå recept utifrån det jag har hemma.',
    '',
    'Mina val:',
    `- Måltid: ${categoryText[options.category]}`,
    `- Portioner: ${options.portions}`,
    `- Antal förslag: ${options.count}`,
    `- Nyttighet: ${healthText[options.healthLevel]}`,
    `- Högst ${options.maxMissing} saknade varor per recept`,
    `- ${pantryRule}`,
    '',
    'Det här har jag hemma (varor som går ut snart först):',
    ...rows,
    '',
    `Grundvaror jag alltid har: ${staples.length ? staples.map((staple) => staple.name).join(', ') : 'inga angivna'}`,
    '',
    'Min profil:',
    `- Allergier: ${list(profile.allergies)}`,
    `- Kost: ${list(profile.diets)}`,
    `- Ogillar: ${list(profile.dislikes)}`,
    `- Redskap: ${list(profile.tools)}`,
    '',
    'Så vill jag ha svaret (vanlig text, inte JSON):',
    '- Föreslå verkliga svenska rätter som folk faktiskt lagar, inte påhittade kombinationer.',
    '- Använd realistiska mängder för antalet portioner.',
    '- Utelämna hellre en vara än att tvinga in den i receptet.',
    '- Ge en kort motivering till varför receptet passar det jag har hemma.',
    '- Ge en ingredienslista med mängder.',
    '- Ge numrerade steg och en tidsangivelse.',
    '- Markera tydligt vilka varor som saknas i mitt lager.',
    '- Allergier och sådant jag ogillar får aldrig förekomma i något recept.',
  ];
  return lines.join('\n');
}
