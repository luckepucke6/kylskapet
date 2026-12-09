// Utbytesgrupper: ingredienser som i regel kan ersätta varandra i matlagning.
// Namnen är normaliserade (gemener, svenska tecken kvar). Första ordet är gruppens "bas".
export const SUBSTITUTE_GROUPS: string[][] = [
  ['grädde', 'matlagningsgrädde', 'vispgrädde', 'crème fraiche', 'creme fraiche'],
  ['pasta', 'spaghetti', 'penne', 'makaroner', 'fusilli', 'tagliatelle', 'farfalle', 'rigatoni'],
  ['lök', 'gul lök', 'rödlök', 'schalottenlök'],
  ['buljong', 'hönsbuljong', 'grönsaksbuljong', 'köttbuljong', 'fond'],
  ['ost', 'riven ost', 'cheddar', 'prästost', 'herrgårdsost', 'grevé', 'greveost'],
  ['ris', 'jasminris', 'basmatiris', 'långkornigt ris'],
  ['mjöl', 'vetemjöl', 'vetemjöl special'],
  ['olja', 'rapsolja', 'olivolja', 'neutral olja', 'matolja'],
  // Blandar mjölkfritt/mjölkhaltigt: utbytet kontrolleras mot allergier (strikt regel räknar margarin/matfett som mjölk)
  ['smör', 'margarin', 'bregott', 'matfett'],
  ['färs', 'nötfärs', 'blandfärs', 'fläskfärs', 'köttfärs'],
  ['mjölk', 'standardmjölk', 'mellanmjölk', 'lättmjölk', 'minimjölk'],
  ['yoghurt', 'naturell yoghurt', 'turkisk yoghurt', 'gräddfil', 'filmjölk'],
  ['tomatpuré', 'tomatpasta', 'koncentrerad tomat'],
  ['krossade tomater', 'passerade tomater', 'tomatsås', 'hela tomater', 'tomater på burk'],
  ['potatis', 'färskpotatis', 'mjölig potatis', 'fast potatis'],
  ['kyckling', 'kycklingfilé', 'kycklinglårfilé', 'kycklingbröst'],
  ['skinka', 'kokt skinka', 'rökt skinka', 'bacon'],
  ['korv', 'falukorv', 'prinskorv', 'grillkorv'],
  ['vinäger', 'vitvinsvinäger', 'äppelcidervinäger', 'ättika'],
  ['socker', 'strösocker', 'florsocker', 'farinsocker'],
  ['bröd', 'formfranska', 'toast', 'tunnbröd'],
  ['tortilla', 'tortillabröd', 'wrap', 'wraps'],
  ['bönor', 'vita bönor', 'kidneybönor', 'svarta bönor', 'bruna bönor'],
  ['sojasås', 'soja', 'tamari'],
  ['senap', 'dijonsenap', 'fransk senap'],
  ['ketchup', 'tomatketchup'],
  ['kokosmjölk', 'kokosgrädde'],
  ['nudlar', 'äggnudlar', 'risnudlar', 'woknudlar'],
  ['paprika', 'röd paprika', 'gul paprika', 'grön paprika'],
  ['bladspenat', 'spenat', 'babyspenat'],
];

// Normaliserar ett namn: gemener, enkla mellanrum, utan skiljetecken
function norm(name: string): string {
  return name.toLocaleLowerCase('sv').replace(/[^\p{L}\p{N}\s]/gu, ' ').replace(/\s+/g, ' ').trim();
}

// Hittar de grupper ett namn hör till (exakt träff på hela namnet)
function groupsOf(name: string): string[][] {
  const n = norm(name);
  if (!n) return [];
  return SUBSTITUTE_GROUPS.filter((group) => group.some((member) => norm(member) === n));
}

export interface FindSubstituteOptions {
  // Returnerar true om ersättaren är tillåten (bryter inte mot allergi/kost)
  isAllowed?: (substituteName: string) => boolean;
}

// Returnerar ett namn ur lagret som kan ersätta ingrediensen, annars null.
export function findSubstitute(
  ingredientName: string,
  pantryNames: string[],
  opts: FindSubstituteOptions = {},
): string | null {
  const groups = groupsOf(ingredientName);
  if (!groups.length) return null;
  const wanted = norm(ingredientName);
  for (const pantryName of pantryNames) {
    const n = norm(pantryName);
    if (!n || n === wanted) continue;
    // Samma grupp och tillåten enligt allergi/kost
    const sameGroup = groups.some((group) => group.some((member) => norm(member) === n));
    if (sameGroup && (opts.isAllowed?.(pantryName) ?? true)) return pantryName;
  }
  return null;
}
