// Allergiliknande kost ("Glutenfri", "Laktosfritt", "Nötfria", "utan gluten", "Gluten" ...) får aldrig strykas av en override.
// OBS: ALLERGY_ALIASES och isAllergyLikeDiet är identiska med src/features/recipes/allergens.ts
// (Deno kan inte importera från src). Ändra båda samtidigt.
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
