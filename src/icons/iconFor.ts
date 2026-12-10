import type { IconName } from './Icon';

/** Ordträffar på varunamnet (först) – portat från designsystemets Skafferi.iconFor. */
const WORDS: Array<[RegExp, IconName]> = [
  [/potatis/i, 'potato'], [/vitlök/i, 'garlic'], [/citron|lime/i, 'lemon'], [/avokado/i, 'avocado'], [/gurka/i, 'cucumber'],
  [/paprika/i, 'bellpepper'], [/broccoli|blomkål/i, 'broccoli'], [/svamp|champinjon/i, 'mushroom'], [/bär|jordgubb|blåbär|hallon/i, 'berries'],
  [/\bris\b|risgryn/i, 'rice'], [/mjöl/i, 'flour'], [/olja/i, 'oil'], [/juice/i, 'juice'], [/kaffe/i, 'coffee'], [/choklad/i, 'chocolate'],
  [/flingor|müsli|granola/i, 'cereal'], [/honung/i, 'honey'], [/glass/i, 'icecream'], [/pizza/i, 'pizza'], [/ärtor|wokgrönsaker/i, 'peas'],
  [/färs/i, 'mince'], [/skinka|pålägg|salami/i, 'coldcuts'],
  [/kyckling/i, 'chicken'], [/ägg/i, 'egg'], [/mjölk|grädde|\bfil\b/i, 'milk'], [/ost/i, 'cheese'], [/smör|bregott/i, 'butter'],
  [/yoghurt|kvarg|kesella/i, 'yogurt'], [/äpple|päron/i, 'apple'], [/banan/i, 'banana'],
  [/morot|morötter/i, 'carrot'], [/lök/i, 'onion'], [/tomat|krossade/i, 'can'],
  [/kyckling|kött|färs|fläsk/i, 'meat'], [/korv/i, 'sausage'],
  [/pasta|spaghetti|nudlar|makaroner/i, 'pasta'], [/lax|fisk|torsk|räkor/i, 'fish'],
  [/bröd|knäcke|tortilla/i, 'bread'], [/ris|havre|mjöl|gryn/i, 'grains'],
  [/burk|bönor|kikärt/i, 'can'], [/juice|läsk|öl|vin|vatten|kaffe/i, 'bottle'],
  [/chili|krydd|salt|peppar|sås/i, 'chili'], [/sallad|spenat|gurka|broccoli|paprika/i, 'produce'],
];

/** Appens svenska kategorinamn → ikon. */
const CATEGORY: Record<string, IconName> = {
  dairy: 'dairy',
  meat: 'meat',
  fish: 'fish',
  produce: 'produce',
  dry: 'grains',
  spice: 'chili',
  frozen: 'snowflake',
  bread: 'bread',
  drink: 'bottle',
  other: 'other',
  mejeri: 'dairy',
  'kött & fisk': 'meat',
  'frukt & grönt': 'produce',
  torrvaror: 'grains',
  'kryddor & såser': 'chili',
  fryst: 'snowflake',
  'bröd & bakat': 'bread',
  dryck: 'bottle',
  övrigt: 'other',
};

/** Väljer ikon för en vara: först varunamnet, sedan kategorin. */
export function iconFor(name: string | undefined, category?: string): IconName {
  for (const [re, icon] of WORDS) if (re.test(name ?? '')) return icon;
  return CATEGORY[(category ?? '').toLocaleLowerCase('sv')] ?? 'other';
}
