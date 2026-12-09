// Receptspecifik allergenregel. Kompletterar checkProduct (shopping/preferences.ts), vars ordlista
// är byggd för produkters ingredienstexter och missar t.ex. "pasta" eller "västerbottensost".
// Ren logik, inga nätverksanrop.

// Normaliserar text: NFC + gemener (svenska)
// (accenter på e/i/n vikas bort så crème/creme och chèvre/chevre matchar lika; å, ä, ö behålls)
export const normText = (s: string): string =>
  s.normalize('NFC').toLocaleLowerCase('sv').replace(/[éèêë]/g, 'e').replace(/[íìîï]/g, 'i').replace(/ñ/g, 'n');

// Matchsyntax för termer (matchas mot varje ord i texten):
//   "x" delsträng, "^x" börjar med, "x$" slutar med, "=x" exakt ord.
// Termer med mellanslag matchas som delsträng i hela texten.
function matches(token: string, term: string): boolean {
  if (term.startsWith('=')) return token === term.slice(1);
  if (term.startsWith('^')) return token.startsWith(term.slice(1));
  if (term.endsWith('$')) return token.endsWith(term.slice(0, -1));
  return token.includes(term);
}

interface Group {
  key: string;
  label: string;
  aliases: string[]; // ord i profilens allergi/kost som pekar på gruppen (ordet börjar med aliaset)
  notIfEntry?: string[];
  terms: string[]; // ord i receptet som betyder att allergenet finns
  exemptPhrases?: string[]; // fraser som tas bort ur texten före kontroll (t.ex. kokosmjölk)
  exemptTokens?: string[]; // ord som aldrig räknas som träff
  strictTerms?: string[]; // extra termer vid utbyte (osäkra produkter, t.ex. margarin)
  stripLactoseFree?: boolean; // "laktosfri X" är tillåtet
  skipIfText?: RegExp; // hela texten är undantagen (t.ex. "glutenfri pasta")
}

const MILK_TERMS = [
  'mjölk', 'milk', 'laktos', 'lactose', 'grädd', '^smör', 'smör$', 'bregott', 'yoghurt', 'yogurt', 'kvarg', 'quark',
  'crème', 'creme', 'cremefraiche', '=fil', 'kesella', 'keso', 'mascarpone', 'mozzarella', 'parmesan', 'parmigiano',
  '=grana', 'grana padano', 'halloumi', 'feta', 'ricotta', 'brie', 'camembert', 'cheddar', 'gorgonzola', 'pecorino', 'emmental',
  'gruyère', 'gruyere', 'manchego', 'gouda', 'edamer', 'burrata', 'paneer', 'cheese', 'butter', 'cream', 'skyr',
  'kefir', 'ghee', 'vassle', 'kasein', 'casein', 'whey', 'pesto', 'tzatziki', 'bechamel', 'béchamel', 'vaniljsås',
  'pannacotta', '=glass', '^glass', 'vit choklad', 'vitchoklad', 'mjölkchoklad', 'milk chocolate',
  // alla slags ost: allt som slutar på "ost" samt vanliga sammansättningar
  'chevre', 'getost', 'leverpastej', 'kolasås', 'chokladsås', 'risgrynsgröt', 'glass$', 'quorn', 'ost$', 'osten$', 'ostar$', 'ostkaka', 'ostsås', 'ostbåg', 'ostkrok', 'osttårta',
];
const MILK_EXEMPT_PHRASES = [
  'kokosmjölk', 'kokosgrädde', 'kokosyoghurt', 'kokosglass', 'havredryck', 'havremjölk', 'havregrädde', 'havrefil',
  'havreglass', 'havreyoghurt', 'sojamjölk', 'sojagrädde', 'sojayoghurt', 'mandelmjölk', 'rismjölk', 'ärtmjölk',
  'växtbaserad', 'mjölkfri', 'coconut milk', 'coconut cream', 'oat milk', 'almond milk', 'soy milk',
  'peanut butter', 'almond butter', 'cocoa butter', 'shea butter',
];
const MILK_EXEMPT_TOKENS = [
  'kakaosmör', 'nötsmör', 'nötssmör', 'mandelsmör', 'sheasmör', 'cashewsmör', 'sesamsmör', 'kokossmör', '=smörgås', 'smörgåsgurka',
  '=toast', '=rost', '=kost', '=most', '=post', '=frost', '=host', 'sojaost$', 'tofuost$',
];

const TREE_NUT_TERMS = [
  'hasselnöt', 'valnöt', 'mandel', 'mandl', 'almond', 'cashew', 'pistage', 'pistachio', 'pekan', 'pecan', 'paranöt',
  'macadamia', 'hazelnut', 'walnut', 'marsipan', 'nougat', 'nutella', 'praliné', 'amaretto', 'pinjenöt',
  'pinjekärn', 'pesto', 'nöt',
];
const NUT_EXEMPT_PHRASES = [
  'muskotnöt', 'kokosnöt', 'nötfärs', 'nötkött', 'nötbuljong', 'nötfond', 'nötbiff', 'nötstek', 'nötkreatur',
  'nötlever', 'nötgryta', 'nötfläsk', 'nötter i skal', 'mandelpotatis',
];

const GROUPS: Group[] = [
  {
    key: 'milk', label: 'mjölk', aliases: ['mjölk', 'milk', 'mejeri', 'kasein', 'vassle'],
    terms: MILK_TERMS, exemptPhrases: MILK_EXEMPT_PHRASES, exemptTokens: MILK_EXEMPT_TOKENS,
    strictTerms: ['margarin', 'matfett'],
  },
  {
    key: 'lactose', label: 'laktos', aliases: ['laktos', 'lactose'],
    terms: MILK_TERMS, exemptPhrases: MILK_EXEMPT_PHRASES, exemptTokens: MILK_EXEMPT_TOKENS,
    strictTerms: ['margarin', 'matfett'], stripLactoseFree: true,
  },
  {
    key: 'gluten', label: 'gluten', aliases: ['gluten', 'vete', 'wheat', 'celiaki'],
    skipIfText: /glutenfri|gluten free|gluten-free/,
    terms: [
      'gluten', 'leverpastej', 'korv$', '=soja', 'polarkak', 'blodpudding', 'blodkorv', 'fiskpinn', '^vete', 'vete$', 'dinkel', 'spelt', '^råg', 'råg$', '^korn', '=korn', 'havre', 'semolina', 'durum',
      'couscous', 'bulgur', 'seitan', 'mannagryn', 'grahams', 'ströbröd', 'panko', 'panerad', 'panering', 'malt',
      '^pasta', 'pasta$', 'spaghetti', 'makaron', 'fusilli', 'farfalle', 'rigatoni', 'penne', 'tagliatelle',
      'lasagne', 'tortellini', 'ravioli', 'gnocchi', 'cannelloni', 'orzo', 'ramen', 'udon', 'nudl', 'bröd', 'kex',
      '^tortilla', 'wrap', 'pizza', 'deg$', '=bulle', '=bullar', '=bullen', 'kanelbull', '^pita', 'naan', '^wasa',
      'knäcke', '^fralla', '=franska', 'formfranska', '=toast', 'baguette', 'ciabatta', 'focaccia', 'croissant',
      'brioche', 'crouton', 'krutong', 'pannkak', 'våffel', 'smörgås', 'oblat', 'mjöl$', '=öl', '=beer', 'sojasås',
      'soy sauce', 'müsli', 'muesli', 'granola', 'cornflakes', 'savoiardi', 'wonton', 'dumpling', 'gyoza',
    ],
    exemptTokens: [
      'bovete', 'potatismjöl', 'majsmjöl', 'rismjöl', 'kikärtsmjöl', 'mandelmjöl', 'kokosmjöl', 'quinoamjöl',
      'linsmjöl', 'jordnötsmjöl', 'sojamjöl', 'bönmjöl', 'tapiokamjöl', 'risnudl', 'glasnudl', 'sojanudl', 'majsnudl',
      'konjac', 'shirataki', 'tomatpasta$', 'currypasta$', 'chilipasta$', 'misopasta$', 'vitlökspasta$',
      'ingefärspasta$', 'kryddpasta$', 'sesampasta$', '^pitaya',
    ],
  },
  {
    key: 'egg', label: 'ägg', aliases: ['ägg', 'egg'],
    terms: [
      'ägg', '=egg', '=eggs', 'majonnäs', 'maionnäs', 'mayo', 'aioli', 'albumin', 'lysozym', 'pannkak', 'maräng',
      'meringue', 'bearnaise', 'béarnaise', 'hollandaise', 'carbonara', 'savoiardi', 'brioche', 'våffel',
      'remoulad', 'tartarsås', 'quorn', 'glass$',
    ],
    exemptTokens: ['äggplanta'],
  },
  {
    key: 'peanut', label: 'jordnötter', aliases: ['jordnöt', 'peanut'], terms: ['jordnöt', 'peanut', 'arachis'],
  },
  {
    key: 'nuts', label: 'nötter', aliases: ['nöt', 'nuts', 'trädnöt'], notIfEntry: ['jordnöt', 'peanut'],
    terms: [...TREE_NUT_TERMS, 'jordnöt', 'peanut', 'arachis', '=nut', '=nuts'], exemptPhrases: NUT_EXEMPT_PHRASES,
  },
  { key: 'almond', label: 'mandel', aliases: ['mandel', 'almond'], terms: ['mandel', 'mandl', 'almond', 'marsipan', 'amaretto'], exemptPhrases: ['mandelpotatis'] },
  { key: 'cashew', label: 'cashew', aliases: ['cashew'], terms: ['cashew'] },
  { key: 'hazelnut', label: 'hasselnöt', aliases: ['hasselnöt', 'hazelnut'], terms: ['hasselnöt', 'hazelnut', 'nutella', 'nougat', 'praliné'] },
  { key: 'walnut', label: 'valnöt', aliases: ['valnöt', 'walnut'], terms: ['valnöt', 'walnut'] },
  { key: 'pistachio', label: 'pistage', aliases: ['pistage', 'pistachio'], terms: ['pistage', 'pistachio'] },
  { key: 'pecan', label: 'pekannöt', aliases: ['pekan', 'pecan'], terms: ['pekan', 'pecan'] },
  { key: 'brazil', label: 'paranöt', aliases: ['paranöt', 'brazil'], terms: ['paranöt', 'brazil nut'] },
  { key: 'macadamia', label: 'macadamia', aliases: ['macadamia'], terms: ['macadamia'] },
  { key: 'soy', label: 'soja', aliases: ['soja', 'soy'], terms: ['soja', 'soy', 'tofu', 'edamame', 'tempeh', 'miso', 'tamari', 'shoyu', 'oumph', 'vegofärs', 'vegobit', 'vegobiff', 'sojafärs', 'sojabit', 'sojaprotein'] },
  {
    key: 'fish', label: 'fisk', aliases: ['fisk', 'fish'],
    terms: [
      'fisk', 'fish', '^lax', '^torsk', '^sill', '^sej', 'makrill', 'ansjovis', 'anchov', 'sardell', 'sardin',
      'strömming', 'öring', 'abborre', 'gädda', 'kolja', 'rödspätta', 'flundra', 'tilapia', 'panga', 'gravlax',
      '=rom', 'rom$', 'gös', 'röding', 'forell', 'sill$', 'lax$', 'tonfisk', 'löjrom', 'kaviar', 'tobiko', 'currypasta', 'worcestershire', 'salmon', '=tuna', '=cod',
    ],
    exemptTokens: ['arom$', 'krom$'],
  },
  {
    key: 'shellfish', label: 'skaldjur', aliases: ['skaldjur', 'kräft', 'räk', 'blötdjur', 'shellfish', 'crustacean', 'mollus', 'mussl'],
    terms: [
      'skaldjur', 'kräft', 'krabba', 'hummer', 'mussla', 'musslor', '^räk', 'räkor$', 'räka$', 'ostron', 'bläckfisk', 'scampi',
      'shellfish', 'shrimp', 'prawn', 'lobster', 'oyster', 'krill', 'tigerräk', 'currypasta',
    ],
  },
  { key: 'celery', label: 'selleri', aliases: ['selleri', 'celery'], terms: ['selleri', 'celery', 'buljong', 'bouillon'] },
  { key: 'mustard', label: 'senap', aliases: ['senap', 'mustard'], terms: ['senap', 'mustard', 'dijon', 'bostongurka'] },
  { key: 'sesame', label: 'sesam', aliases: ['sesam', 'sesame'], terms: ['sesam', 'sesame', 'tahini', 'tahin', 'hummus'] },
  { key: 'lupin', label: 'lupin', aliases: ['lupin'], terms: ['lupin'] },
];

const tokensOf = (s: string): string[] => s.split(/[^\p{L}\p{N}]+/u).filter(Boolean);

// Vilka grupper pekar profilens allergi/kost på? (ordet i profilen börjar med ett alias)
function groupsFor(entry: string): Group[] {
  const tokens = tokensOf(normText(entry));
  return GROUPS.filter((g) =>
    tokens.some((t) => g.aliases.some((a) => t.startsWith(a)))
    && !(g.notIfEntry ?? []).some((n) => tokens.some((t) => t.startsWith(n))));
}

// Träffar gruppens termer i texten?
function groupHit(text: string, group: Group, strict: boolean): boolean {
  let t = normText(text);
  if (group.skipIfText?.test(t)) return false;
  for (const phrase of group.exemptPhrases ?? []) t = t.split(normText(phrase)).join(' ');
  // "laktosfri mjölk" är ok för laktosintolerans: ta bort ordet efter "laktosfri"
  if (group.stripLactoseFree) t = t.replace(/laktosfri\w*\s+\S+/gu, ' ').replace(/laktosfri\w*/gu, ' ');
  const terms = [...group.terms, ...(strict ? group.strictTerms ?? [] : [])].map(normText);
  const tokens = tokensOf(t);
  const exempt = (group.exemptTokens ?? []).map(normText);
  const spaced = terms.filter((x) => x.includes(' '));
  if (spaced.some((x) => t.includes(x))) return true;
  return tokens.some((tok) =>
    !exempt.some((e) => matches(tok, e))
    && terms.some((term) => !term.includes(' ') && matches(tok, term)));
}

export type AllergyStatus = 'hit' | 'ok' | 'unknown';

export interface AllergyOptions {
  strict?: boolean; // vid utbyte: räkna osäkra produkter (margarin) som allergen
}

// Kontrollerar en text mot en allergi/allergiliknande kost. Okänd allergi söks som ord, annars "unknown".
export function allergyStatus(text: string, entry: string, opts: AllergyOptions = {}): AllergyStatus {
  const groups = groupsFor(entry);
  if (groups.length) return groups.some((g) => groupHit(text, g, opts.strict ?? false)) ? 'hit' : 'ok';
  const word = normText(entry).trim();
  if (word.length >= 2 && normText(text).includes(word)) return 'hit';
  return 'unknown'; // går inte att kontrollera: försiktighet, blockera
}

// Första allergiorsaken i texten (träff eller okontrollerbar), annars null
export function allergyViolation(text: string, allergies: string[], opts: AllergyOptions = {}): string | null {
  for (const entry of allergies) {
    const status = allergyStatus(text, entry, opts);
    if (status === 'hit') return `Innehåller ${groupsFor(entry)[0]?.label ?? entry}`;
    if (status === 'unknown') return `Kan inte kontrolleras automatiskt: ${entry}`;
  }
  return null;
}

// ---- Allergiliknande kost (Glutenfri, Laktosfri, Nötfritt, utan gluten ...) ----
// OBS: ALLERGY_ALIASES och isAllergyLikeDiet är identiska med supabase/functions/recipes/allergens.ts.
// Ändra båda samtidigt.
export const ALLERGY_ALIASES = [
  'mjölk', 'milk', 'mejeri', 'kasein', 'vassle', 'laktos', 'lactose', 'gluten', 'vete', 'wheat', 'celiaki',
  'ägg', 'egg', 'jordnöt', 'peanut', 'nöt', 'nuts', 'trädnöt', 'mandel', 'almond', 'cashew', 'hasselnöt',
  'hazelnut', 'valnöt', 'walnut', 'pistage', 'pistachio', 'pekan', 'pecan', 'paranöt', 'brazil', 'macadamia',
  'soja', 'soy', 'fisk', 'fish', 'skaldjur', 'kräft', 'räk', 'blötdjur', 'shellfish', 'crustacean', 'mollus',
  'mussl', 'selleri', 'celery', 'senap', 'mustard', 'sesam', 'lupin', 'sulfit',
];
export function isAllergyLikeDiet(diet: string): boolean {
  const d = diet.normalize('NFC').toLocaleLowerCase('sv').trim();
  if (!d) return false;
  const tokens = d.split(/[^\p{L}\p{N}]+/u).filter(Boolean);
  return tokens.some((t) => ALLERGY_ALIASES.some((a) => t.startsWith(a)))
    || /fri(a|tt)?$/.test(d) || /^utan /.test(d) || /free$/.test(d) || /allergi|intolerans|celiaki/.test(d);
}

// Har receptet själv angivit kosten i sin diets-lista? ("Glutenfri" eller "glutenfree" för "glutenfritt")
export function recipeHasDiet(recipeDiets: string[], diet: string): boolean {
  const want = groupsFor(diet).map((g) => g.key);
  const wanted = normText(diet).trim();
  return recipeDiets.some((rd) => {
    const have = groupsFor(rd).map((g) => g.key);
    if (want.length) return want.some((k) => have.includes(k));
    return normText(rd).trim() === wanted; // okänd allergiliknande kost: exakt samma ord
  });
}
