// Makron per portion för ett recept (AI-uppskattning). Gram utom kcal.
export interface RecipeMacros {
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
  approx: boolean;
}

const MAX_KCAL = 3000;
const MAX_GRAMS = 500;

// Icke-negativt, ändligt tal
const ok = (v: unknown, max: number): v is number =>
  typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= max;

// Tolkar okänt värde till makron, eller null om något är ogiltigt
export function parseMacros(v: unknown): RecipeMacros | null {
  if (!v || typeof v !== 'object' || Array.isArray(v)) return null;
  const o = v as Record<string, unknown>;
  if (!ok(o.kcal, MAX_KCAL) || !ok(o.protein, MAX_GRAMS) || !ok(o.carbs, MAX_GRAMS) || !ok(o.fat, MAX_GRAMS)) {
    return null;
  }
  return { kcal: o.kcal, protein: o.protein, carbs: o.carbs, fat: o.fat, approx: o.approx === true };
}

// Visningstext, "ca" bara när värdena är uppskattade
export function formatMacros(m: RecipeMacros): string {
  const ca = m.approx ? 'ca ' : '';
  return `${ca}${Math.round(m.kcal)} kcal · ${Math.round(m.protein)} g protein · ${Math.round(m.carbs)} g kolhydrater · ${Math.round(m.fat)} g fett`;
}
