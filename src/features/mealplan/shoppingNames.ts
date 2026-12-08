// Gränser som matchar databasen (0004_hardening.sql och 0014_meal_plan.sql)
export const MAX_MEAL_MISSING_COUNT = 30;
export const MAX_MEAL_MISSING_LENGTH = 200;
export const MAX_SHOPPING_NAME_LENGTH = 100;

// Trimmar, tar bort tomma namn och kapar varje namn till maxLength tecken (och listan till maxCount om angivet)
export function capNames(names: string[], maxLength: number, maxCount?: number): string[] {
  const cleaned = names
    .map((name) => name.trim().slice(0, maxLength).trim())
    .filter((name) => name.length > 0);
  return maxCount === undefined ? cleaned : cleaned.slice(0, maxCount);
}

// Namn som sparas i meal_plan_entries.missing: max 30 st, max 200 tecken
export function capMealMissing(names: string[]): string[] {
  return capNames(names, MAX_MEAL_MISSING_LENGTH, MAX_MEAL_MISSING_COUNT);
}

// Samlar listor med saknade varor till inköpslistan: kapar till 100 tecken och tar bort dubbletter
export function collectShoppingNames(lists: string[][]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const name of capNames(lists.flat(), MAX_SHOPPING_NAME_LENGTH)) {
    const key = name.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(name);
  }
  return out;
}
