import type { ScannedProduct } from '../inventory/openfoodfacts';

export type ProductCheck = { status: 'ok' | 'warning' | 'unknown'; reasons: string[] };

// En ordgrupp: vad användaren kan skriva (aliases), OFF-taggar, och ord att leta efter i ingredienstexten.
// terms = delsträng (fångar sammansatta ord som vetemjöl), starts = ord som börjar med termen (kortare rötter),
// exact = hela ord. Allt jämförs utan att ta bort å/ä/ö (så "nöt" inte blir "not").
type Allergen = {
  aliases: string[];
  tags: string[];
  terms: string[];
  starts?: string[];
  exact?: string[];
  label: string;
  // Taggen "nuts" säger inte vilken nöt; träff på tagg är då bara en misstanke
  broadTags?: boolean;
  // Ord som ser ut som gruppens termer men inte hör dit (kakaosmör, kokosmjölk)
  exempt?: string[];
  // Dessa ord räknas bort ur posten före matchning: bara jordnöt väljer inte trädnötter, men "Nötter och jordnötter" gör det
  notIfEntry?: string[];
  // Alias måste vara hela ord (så "vitlök" inte blir "lök")
  wholeAlias?: boolean;
};

// Ord som innehåller mjölkterm men inte är mjölk
const MILK_EXEMPT = ['kakaosmör', 'kokosmjölk', 'kokosgrädde', 'jordnötssmör', 'nötsmör', 'mandelsmör', 'sheasmör', 'cashewsmör', 'sesamsmör', 'cocoa butter', 'cacao butter', 'peanut butter', 'almond butter', 'shea butter', 'coconut milk', 'coconut cream'];

const TREE_NUT_TERMS = ['hasselnöt', 'valnöt', 'mandel', 'almond', 'cashew', 'pistage', 'pistachio', 'pekan', 'pecan', 'paranöt', 'macadamia', 'hazelnut', 'walnut', 'marsipan', 'nougat', 'nutella', 'praliné'];

const ALLERGENS: Allergen[] = [
  {
    aliases: ['mjölk', 'milk', 'laktos', 'lactose', 'mejeri', 'laktosfri', 'kasein', 'vassle'],
    tags: ['milk'],
    terms: ['mjölk', 'milk', 'laktos', 'lactose', 'grädde', 'smör', 'yoghurt', 'yogurt', 'kasein', 'casein', 'vassle', 'whey', 'cheese', 'mozzarella', 'parmesan', 'cheddar', 'fetaost', 'kvarg', 'filmjölk', 'butter', 'cream', 'färskost', 'smältost', 'gräddfil', 'crème fraîche', 'crème fraiche', 'creme fraîche', 'creme fraiche', 'cremefraiche', 'créme fraiche', 'keso', 'halloumi', 'feta', 'brie', 'gräddsås', 'skyr', 'kefir', 'ghee', 'pesto', 'tzatziki'],
    starts: ['ost', 'smor'],
    exempt: MILK_EXEMPT,
    label: 'mjölk',
  },
  {
    aliases: ['gluten', 'vete', 'wheat', 'glutenfri', 'celiaki'],
    tags: ['gluten', 'wheat', 'rye', 'barley', 'oats'],
    terms: ['gluten', 'vete', 'wheat', 'korn', 'barley', 'råg', 'rye', 'havre', 'oat', 'dinkel', 'spelt', 'maltextrakt', 'semolina', 'durum', 'couscous', 'bulgur', 'seitan', 'mannagryn', 'grahamsmjöl', 'ströbröd', 'skorpmjöl', 'panko', 'lasagneplatt', 'sojasås', 'soy sauce', 'tagliatelle', 'penne', 'gnocchi', 'ramen', 'udon', 'malt', 'panering', 'panerad'],
    exact: ['öl', 'beer'],
    label: 'gluten/vete',
  },
  {
    aliases: ['ägg', 'egg', 'eggs'],
    tags: ['eggs'],
    terms: ['ägg', 'egg', 'majonnäs', 'maionnäs', 'albumin', 'lysozym', 'pannkak', 'aioli', 'bearnaise', 'béarnaise', 'hollandaise', 'maräng', 'meringue', 'carbonara'],
    label: 'ägg',
  },
  {
    aliases: ['jordnöt', 'jordnötter', 'peanut', 'peanuts'],
    tags: ['peanuts'],
    terms: ['jordnöt', 'peanut', 'arachis'],
    label: 'jordnötter',
  },
  {
    aliases: ['nöt', 'nötter', 'nuts', 'trädnöt'],
    notIfEntry: ['jordnöt', 'peanut'],
    tags: ['nuts', 'peanuts'],
    terms: ['nöt', 'peanut', ...TREE_NUT_TERMS],
    exact: ['nut', 'nuts'],
    label: 'nötter',
  },
  { aliases: ['mandel', 'almond'], tags: ['nuts'], terms: ['mandel', 'almond', 'marsipan', 'amaretto'], label: 'mandel', broadTags: true },
  { aliases: ['cashew'], tags: ['nuts'], terms: ['cashew'], label: 'cashew', broadTags: true },
  { aliases: ['hasselnöt', 'hazelnut'], tags: ['nuts'], terms: ['hasselnöt', 'hazelnut', 'nutella', 'nougat', 'praliné'], label: 'hasselnöt', broadTags: true },
  { aliases: ['valnöt', 'walnut'], tags: ['nuts'], terms: ['valnöt', 'walnut'], label: 'valnöt', broadTags: true },
  { aliases: ['pistage', 'pistachio'], tags: ['nuts'], terms: ['pistage', 'pistachio'], label: 'pistage', broadTags: true },
  { aliases: ['pekan', 'pecan'], tags: ['nuts'], terms: ['pekan', 'pecan'], label: 'pekannöt', broadTags: true },
  { aliases: ['paranöt', 'brazil'], tags: ['nuts'], terms: ['paranöt', 'brazil nut'], label: 'paranöt', broadTags: true },
  { aliases: ['macadamia'], tags: ['nuts'], terms: ['macadamia'], label: 'macadamia', broadTags: true },
  {
    aliases: ['soja', 'soy', 'soya'],
    tags: ['soybeans', 'soy', 'soya'],
    terms: ['soja', 'soy', 'tofu', 'edamame', 'tempeh', 'miso'],
    label: 'soja',
  },
  {
    aliases: ['fisk', 'fish'],
    tags: ['fish'],
    terms: ['fisk', 'fish', 'tonfisk', 'makrill', 'ansjovis', 'anchov', 'torsk', 'sill', 'gravlax', 'löjrom', 'kaviar', 'sardell', 'sardin', 'strömming', 'worcestershire'],
    starts: ['lax', 'sej', 'rom', 'salmon', 'tuna', 'cod'],
    label: 'fisk',
  },
  {
    aliases: ['skaldjur', 'kräft', 'räk', 'blötdjur', 'shellfish', 'crustacean', 'mollus'],
    tags: ['crustaceans', 'molluscs', 'shellfish'],
    terms: ['skaldjur', 'kräft', 'krabba', 'hummer', 'mussla', 'musslor', 'ostron', 'bläckfisk', 'shellfish', 'crustacean', 'mollusc', 'shrimp', 'prawn', 'lobster', 'oyster', 'krill', 'ishavsräk'],
    starts: ['räk', 'crab'],
    label: 'skaldjur',
  },
  { aliases: ['selleri', 'celery'], tags: ['celery'], terms: ['selleri', 'celery'], label: 'selleri' },
  { aliases: ['senap', 'mustard'], tags: ['mustard'], terms: ['senap', 'mustard'], label: 'senap' },
  { aliases: ['sesam', 'sesame'], tags: ['sesame', 'sesame seeds'], terms: ['sesam', 'sesame', 'tahini'], label: 'sesam' },
  { aliases: ['lupin'], tags: ['lupin'], terms: ['lupin'], label: 'lupin' },
  {
    aliases: ['sulfit', 'sulphite', 'sulfite', 'svaveldioxid'],
    tags: ['sulphur dioxide and sulphites', 'sulphites', 'sulfites'],
    terms: ['sulfit', 'sulphite', 'sulfite', 'svaveldioxid', 'sulphur dioxide'],
    exact: ['e220', 'e221', 'e222', 'e223', 'e224', 'e225', 'e226', 'e227', 'e228'],
    label: 'sulfit',
  },
  { aliases: ['kiwi'], tags: [], terms: ['kiwi'], label: 'kiwi' },
];

// Vanliga ogillanden som inte är allergener (inga OFF-taggar, bara ordsökning)
const DISLIKE_GROUPS: Allergen[] = [
  { aliases: ['koriander', 'coriander', 'cilantro'], tags: [], terms: ['koriander', 'coriander', 'cilantro'], label: 'koriander' },
  { aliases: ['svamp', 'mushroom'], tags: [], terms: ['svamp', 'champinjon', 'kantarell', 'shiitake', 'mushroom'], label: 'svamp' },
  { aliases: ['oliv', 'olive'], tags: [], terms: ['oliv', 'olive'], label: 'oliver' },
  { aliases: ['lök', 'onion', 'rödlök', 'gul lök'], wholeAlias: true, tags: [], terms: ['onion', 'schalott', 'rödlök', 'gullök', 'salladslök', 'silverlök', 'vårlök'], starts: ['lök'], label: 'lök' },
];

// Kött (för pescetarisk kost: bara dessa är förbjudna)
const MEAT_ONLY = [
  'kött', 'meat', 'nötkött', 'beef', 'fläsk', 'pork', 'kyckling', 'chicken', 'kalkon', 'turkey',
  'lamm', 'lamb', 'anka', 'biff', 'köttbull', 'köttfärs', 'nötfärs', 'blandfärs',
  'gelatin', 'gelatine', 'ister', 'lard', 'kalv', 'chorizo', 'pancetta', 'prosciutto', 'lever', 'bacon', 'skinka', 'ham', 'korv', 'sausage', 'salami', 'kebab',
];

// Fisk och skaldjur (förbjudet för vegetarisk och vegansk kost)
const FISH_WORDS = [
  'fisk', 'fish', 'skaldjur', 'seafood', 'lax', 'gravlax', 'torsk', 'tonfisk', 'sill', 'makrill',
  'räk', 'ishavsräk', 'ansjovis', 'anchov', 'krabba', 'hummer', 'kräft', 'mussla', 'musslor', 'ostron',
  'löjrom', 'salmon', 'tuna', 'shrimp', 'prawn', 'crab', 'lobster', 'oyster',
];

const MEAT_AND_FISH = [...MEAT_ONLY, ...FISH_WORDS];

// Ord som gör att buljong/fond inte kan avgöras (kan vara kött- eller fiskbaserad)
const UNSURE_BROTH = ['buljong', 'bouillon', 'broth', 'fond'];

const DAIRY_ANIMAL = [
  'färskost', 'smältost', 'gräddfil', 'crème fraîche', 'crème fraiche', 'creme fraîche', 'creme fraiche',
  'keso', 'halloumi', 'feta', 'brie', 'cheddar', 'gräddsås', 'skyr', 'kefir', 'ghee', 'pesto', 'tzatziki',
  'aioli', 'bearnaise', 'béarnaise', 'hollandaise', 'maräng', 'carbonara', 'majonnäs',
];

const ANIMAL_INGREDIENTS = [
  ...MEAT_AND_FISH,
  ...DAIRY_ANIMAL,
  'mjölk',
  'milk',
  'laktos',
  'whey',
  'vassle',
  'casein',
  'kasein',
  'smör',
  'butter',
  'ost',
  'cheese',
  'grädde',
  'cream',
  'yoghurt',
  'yogurt',
  'ägg',
  'egg',
  'honung',
  'honey',
];

const MEAT_AND_FISH_TAGS = [
  'meat',
  'meats',
  'beef',
  'pork',
  'poultry',
  'chicken',
  'fish',
  'seafood',
  'crustaceans',
  'molluscs',
  'gelatin',
  'gelatine',
  'lard',
];

// Taggar för kött (utan fisk/skaldjur), för pescetarisk kost
const MEAT_ONLY_TAGS = ['meat', 'meats', 'beef', 'pork', 'poultry', 'chicken', 'gelatin', 'gelatine', 'lard'];

const ANIMAL_TAGS = [
  ...MEAT_AND_FISH_TAGS,
  'milk',
  'eggs',
  'honey',
  'whey',
  'casein',
];

function normalize(value: string): string {
  return value
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLocaleLowerCase('sv');
}

// Lätt normalisering som behåller å/ä/ö (annars blir "nöt" "not" och ger falska träffar)
function plain(value: string): string {
  return value.normalize('NFC').toLocaleLowerCase('sv');
}

function escapeRe(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/gu, '\\$&');
}

function hasWord(text: string, word: string): boolean {
  const w = plain(word).trim();
  if (!w) return false;
  return new RegExp(`(?<![\\p{L}\\p{N}])${escapeRe(w)}(?![\\p{L}\\p{N}])`, 'u').test(plain(text));
}

function startsWord(text: string, word: string): boolean {
  const w = plain(word).trim();
  if (!w) return false;
  return new RegExp(`(?<![\\p{L}\\p{N}])${escapeRe(w)}`, 'u').test(plain(text));
}

// Rensar OFF-taggar till läsbar text ("en:hazelnuts" -> "hazelnuts", "sv:mjölk" -> "mjölk")
function tagsToText(tags: string[]): string {
  return tags.map((tag) => tag.replace(/^[a-z]{2,3}:/iu, '').replace(/-/gu, ' ').trim()).join(' ');
}

// Tar bort ord som bara ser ut som mjölk (kakaosmör, kokosmjölk) ur en text
function stripExempt(text: string, exempt: string[]): string {
  let t = plain(text);
  for (const w of exempt) t = t.split(plain(w)).join(' ');
  return t;
}

// Är ingredienstexten meningsfull? Minst tre bokstäver (inte bara "-" eller "?")
function meaningfulText(text: string): boolean {
  return (text.match(/\p{L}/gu) ?? []).length >= 3;
}

function normalizedTags(tags: string[]): Set<string> {
  return new Set(
    tags.map((tag) => normalize(tag.replace(/^[a-z]{2,3}:/iu, '').replace(/-/gu, ' '))),
  );
}

// Hör en användarpost (fri text) till gruppen? Delsträng, så "mjölkallergi" och "laktosfri" träffar.
function matchesGroup(entry: string, group: Allergen): boolean {
  let e = plain(entry);
  // Ta bort undantagsord (jordnöt): finns "nöt" kvar utanför dem hör posten ändå till gruppen
  if (group.notIfEntry) {
    for (const word of group.notIfEntry) e = e.split(plain(word)).join(' ');
  }
  if (group.wholeAlias) return group.aliases.some((alias) => hasWord(e, alias));
  return group.aliases.some((alias) => e.includes(plain(alias)));
}

// Finns gruppens ord i texten? Delsträng för sammansatta ord (vetemjöl, jordnötssmör, sojalecitin).
function groupInText(text: string, group: Allergen): boolean {
  const t = group.exempt ? stripExempt(text, group.exempt) : plain(text);
  return (
    group.terms.some((term) => t.includes(plain(term))) ||
    (group.starts ?? []).some((term) => startsWord(t, term)) ||
    (group.exact ?? []).some((term) => hasWord(t, term))
  );
}

// Hittar alla grupper en post hör till
function groupsFor(entry: string, groups: Allergen[]): Allergen[] {
  return groups.filter((group) => matchesGroup(entry, group));
}

// Träffar en kostgrupp? Korta ord måste börja ett ord, längre får ingå i sammansatta ord.
function dietHit(text: string, words: string[]): boolean {
  return words.some((word) => (word.length >= 4 ? plain(text).includes(plain(word)) : startsWord(text, word)));
}

export function checkProduct(
  product: Pick<
    ScannedProduct,
    'allergens' | 'traces' | 'ingredientsText' | 'ingredientsKnown' | 'name'
  >,
  prefs: { allergies: string[]; diets: string[]; dislikes: string[] },
): ProductCheck {
  const reasons = new Set<string>();
  // Poster som programmet inte kan kontrollera automatiskt: aldrig "ok"
  const unchecked = new Set<string>();
  const allergenTags = normalizedTags(product.allergens);
  const traceTags = normalizedTags(product.traces);
  const ingredientText = product.ingredientsText ?? '';
  // Allergen-taggar (rensade) räknas som innehåll; spårtaggar hålls för sig
  const allergenText = tagsToText(product.allergens);
  const traceText = tagsToText(product.traces);
  const haystack = `${product.name} ${ingredientText} ${allergenText}`;

  // Allergier och intoleranser (laktosfri/glutenfri räknas som laktos/gluten)
  const checkAllergy = (entry: string, groups: Allergen[], reasonFor: (g: Allergen, tagOnly: boolean) => string) => {
    const matched = groupsFor(entry, groups);
    for (const group of matched) {
      const tagHit = group.tags.some((tag) => allergenTags.has(normalize(tag)));
      if (tagHit || groupInText(haystack, group)) reasons.add(reasonFor(group, tagHit && !groupInText(haystack, group)));
      // Spår: tagg eller gruppens ord i spårtaggarna (t.ex. "hazelnuts", "sv:mjölk")
      if (group.tags.some((tag) => traceTags.has(normalize(tag))) || groupInText(traceText, group)) {
        reasons.add(`Kan innehålla spår av ${group.label}`);
      }
    }
    return matched.length > 0;
  };

  for (const allergy of prefs.allergies) {
    const known = checkAllergy(allergy, ALLERGENS, (g, tagOnly) =>
      g.broadTags && tagOnly ? `Innehåller nötter (kan vara ${g.label})` : `Innehåller ${g.label}`);
    if (!known) {
      // Okänt ord: sök efter själva ordet, annars kan det inte kontrolleras
      if (normalize(allergy).trim().length >= 2 && normalize(haystack).includes(normalize(allergy).trim())) {
        reasons.add(`Innehåller ${allergy}`);
      } else {
        unchecked.add(`Kan inte kontrolleras automatiskt: ${allergy}`);
      }
    }
  }

  for (const diet of prefs.diets) {
    const veg = hasWord(diet, 'vegetarisk') || hasWord(diet, 'vegetarian');
    const vegan = hasWord(diet, 'vegan') || hasWord(diet, 'vegansk');
    const pesc = hasWord(diet, 'pescetarisk') || hasWord(diet, 'pescetarian');
    const free = groupsFor(diet, ALLERGENS).length > 0; // t.ex. laktosfri, glutenfri
    if (free) checkAllergy(diet, ALLERGENS, (g) => `Innehåller ${g.label}`);
    if (veg) {
      if (dietHit(haystack, MEAT_AND_FISH) || MEAT_AND_FISH_TAGS.some((tag) => allergenTags.has(normalize(tag)))) {
        reasons.add('Innehåller ingredienser som inte passar vegetarisk kost');
      }
    }
    if (vegan) {
      if (dietHit(stripExempt(haystack, MILK_EXEMPT), ANIMAL_INGREDIENTS) || ANIMAL_TAGS.some((tag) => allergenTags.has(normalize(tag)))) {
        reasons.add('Innehåller animaliska ingredienser');
      }
    }
    if (pesc) {
      if (dietHit(haystack, MEAT_ONLY) || MEAT_ONLY_TAGS.some((tag) => allergenTags.has(normalize(tag)))) reasons.add('Innehåller kött som inte passar pescetarisk kost');
    }
    // Buljong/fond kan vara kött- eller fiskbaserad: aldrig grönt
    if ((veg || vegan || pesc) && dietHit(haystack, UNSURE_BROTH)) {
      unchecked.add(`Kan inte kontrolleras automatiskt: buljong/fond (${diet})`);
    }
    if (!veg && !vegan && !pesc && !free) {
      unchecked.add(`Kan inte kontrolleras automatiskt: ${diet}`);
    }
  }

  for (const dislike of prefs.dislikes) {
    const matched = groupsFor(dislike, [...DISLIKE_GROUPS, ...ALLERGENS]);
    const lit = normalize(dislike).trim();
    const literalHit = matched.length === 0 && lit.length >= 2 && normalize(haystack).includes(lit);
    const groupHit = matched.some((g) => groupInText(haystack, g));
    if (literalHit || groupHit) {
      reasons.add(`Innehåller ogillad ingrediens: ${dislike}`);
    } else if (matched.length === 0) {
      unchecked.add(`Kan inte kontrolleras automatiskt: ${dislike}`);
    }
  }

  if (reasons.size) return { status: 'warning', reasons: [...reasons] };

  const hasPreferences =
    prefs.allergies.length > 0 || prefs.diets.length > 0 || prefs.dislikes.length > 0;
  // Ingredienserna är kända bara om en icke-tom ingredienstext finns
  const known = product.ingredientsKnown && meaningfulText(ingredientText);
  if (hasPreferences && !known) {
    return { status: 'unknown', reasons: [...unchecked] };
  }
  if (unchecked.size) return { status: 'unknown', reasons: [...unchecked] };
  return { status: 'ok', reasons: [] };
}
