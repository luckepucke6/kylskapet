export interface Recipe {
  slug: string;
  title: string;
  category: 'breakfast' | 'lunch' | 'dinner' | 'snack' | 'lunchbox' | 'dessert';
  portions: number;
  minutes: number;
  health: 'healthy' | 'balanced' | 'indulgent';
  tags: string[];
  diets: string[];
  ingredients: string[];
  ingredients_parsed: {
    name: string;
    amount: number | null;
    unit: string | null;
    raw: string;
  }[];
  steps: string[];
}

export interface RecipeFile {
  file: string;
  data: unknown;
}

export interface ValidationError {
  file: string;
  slug: string;
  reason: string;
}

export const HOUSEHOLD_DIET_MAP: Record<string, string> = {
  vegetarian: 'Vegetarisk',
  vegan: 'Vegan',
  glutenfree: 'Glutenfri',
  lactosefree: 'Laktosfri',
};

const categories = new Set<Recipe['category']>([
  'breakfast', 'lunch', 'dinner', 'snack', 'lunchbox', 'dessert',
]);
const healthValues = new Set<Recipe['health']>(['healthy', 'balanced', 'indulgent']);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function cleanString(value: unknown): string | null {
  return typeof value === 'string' ? value.trim() : null;
}

function characterLength(value: string): number {
  return [...value].length;
}

function postgresArraySize(values: string[]): number {
  if (values.length === 0) return 16;
  return 24 + values.reduce((size, value) => size + Math.ceil((4 + new TextEncoder().encode(value).length) / 4) * 4, 0);
}

function normalizedStringArray(
  value: unknown,
  field: string,
  errors: string[],
  limit: number,
  lowercase = false,
  deduplicate = false,
): string[] | null {
  if (!Array.isArray(value)) {
    errors.push(`${field} måste vara en array`);
    return null;
  }
  if (value.length > limit) errors.push(`${field} får innehålla högst ${limit} värden`);

  const result: string[] = [];
  for (const item of value) {
    const text = cleanString(item);
    if (text === null) {
      errors.push(`${field} måste bara innehålla strängar`);
      continue;
    }
    const normalized = lowercase ? text.toLowerCase() : text;
    if (!deduplicate || !result.includes(normalized)) result.push(normalized);
  }
  if (postgresArraySize(result) > (field === 'steps' ? 32768 : field === 'ingredients' ? 16384 : 4096)) {
    errors.push(`${field} överskrider databasens storleksgräns`);
  }
  return result;
}

function normalizeDiet(value: string): string {
  // Match known values to the diet quick-options; preserve unsupported values.
  return HOUSEHOLD_DIET_MAP[value] ?? value;
}

export function validateRecipes(files: RecipeFile[]): { ok: Recipe[]; errors: ValidationError[] } {
  const errors: ValidationError[] = [];
  const entries: { file: string; slug: string; value: unknown }[] = [];
  const slugCounts = new Map<string, number>();

  for (const { file, data } of files) {
    if (!Array.isArray(data)) {
      errors.push({ file, slug: '', reason: 'filen måste innehålla en JSON-array' });
      continue;
    }
    for (const value of data) {
      const slug = isRecord(value) ? cleanString(value.slug) ?? '' : '';
      entries.push({ file, slug, value });
      if (slug) slugCounts.set(slug, (slugCounts.get(slug) ?? 0) + 1);
    }
  }

  const ok: Recipe[] = [];
  for (const { file, slug, value } of entries) {
    const reasons: string[] = [];
    if (!isRecord(value)) {
      errors.push({ file, slug, reason: 'receptet måste vara ett objekt' });
      continue;
    }

    const title = cleanString(value.title);
    if (title === null || characterLength(title) < 1 || characterLength(title) > 200) {
      reasons.push('title måste vara 1–200 tecken');
    }

    const cleanSlug = cleanString(value.slug);
    if (cleanSlug === null || !/^[a-z0-9-]{1,80}$/.test(cleanSlug)) {
      reasons.push('slug måste följa formatet ^[a-z0-9-]{1,80}$');
    } else if ((slugCounts.get(cleanSlug) ?? 0) > 1) {
      reasons.push('slug måste vara unik över alla filer');
    }

    const category = cleanString(value.category);
    if (category === null || !categories.has(category as Recipe['category'])) {
      reasons.push('category måste vara breakfast, lunch, dinner, snack, lunchbox eller dessert');
    }

    const portions = value.portions;
    if (typeof portions !== 'number' || !Number.isInteger(portions) || portions < 1 || portions > 50) {
      reasons.push('portions måste vara ett heltal mellan 1 och 50');
    }

    const minutes = value.minutes;
    if (typeof minutes !== 'number' || !Number.isInteger(minutes) || minutes < 0 || minutes > 1000) {
      reasons.push('minutes måste vara ett heltal mellan 0 och 1000');
    }

    const health = cleanString(value.health);
    if (health === null || !healthValues.has(health as Recipe['health'])) {
      reasons.push('health måste vara healthy, balanced eller indulgent');
    }

    const tags = normalizedStringArray(value.tags, 'tags', reasons, 30, true, true);
    const rawDiets = normalizedStringArray(value.diets, 'diets', reasons, 30, true, true);
    const diets = rawDiets?.map(normalizeDiet) ?? null;
    const ingredientsParsed: Recipe['ingredients_parsed'] = [];
    if (!Array.isArray(value.ingredients_parsed)) {
      reasons.push('ingredients_parsed måste vara en array');
    } else {
      if (value.ingredients_parsed.length > 100) reasons.push('ingredients_parsed får innehålla högst 100 värden');
      for (const [index, item] of value.ingredients_parsed.entries()) {
        if (!isRecord(item)) {
          reasons.push(`ingredients_parsed[${index}] måste vara ett objekt`);
          continue;
        }
        const name = cleanString(item.name);
        const raw = cleanString(item.raw);
        const unit = item.unit === null ? null : cleanString(item.unit);
        const amount = item.amount;
        if (name === null || name.length < 1) reasons.push(`ingredients_parsed[${index}].name måste vara en sträng`);
        if (raw === null || raw.length < 1) reasons.push(`ingredients_parsed[${index}].raw måste vara en sträng`);
        if (item.unit !== null && unit === null) reasons.push(`ingredients_parsed[${index}].unit måste vara en sträng eller null`);
        if (amount !== null && (typeof amount !== 'number' || !Number.isFinite(amount))) {
          reasons.push(`ingredients_parsed[${index}].amount måste vara ett tal eller null`);
        }
        if (name !== null && raw !== null && (item.unit === null || unit !== null)
          && (amount === null || (typeof amount === 'number' && Number.isFinite(amount)))) {
          ingredientsParsed.push({ name, amount: amount as number | null, unit, raw });
        }
      }
      if (new TextEncoder().encode(JSON.stringify(ingredientsParsed)).length > 65536) {
        reasons.push('ingredients_parsed överskrider databasens storleksgräns');
      }
    }

    const ingredients = ingredientsParsed.map((item) => item.raw);
    if (ingredients.length > 60) reasons.push('ingredients får innehålla högst 60 värden');
    if (postgresArraySize(ingredients) > 16384) reasons.push('ingredients överskrider databasens storleksgräns');

    const steps = normalizedStringArray(value.steps, 'steps', reasons, 40);

    if (reasons.length > 0) {
      errors.push(...reasons.map((reason) => ({ file, slug: cleanSlug ?? slug, reason })));
      continue;
    }

    ok.push({
      slug: cleanSlug!,
      title: title!,
      category: category as Recipe['category'],
      portions: portions as number,
      minutes: minutes as number,
      health: health as Recipe['health'],
      tags: tags!,
      diets: diets!,
      ingredients,
      ingredients_parsed: ingredientsParsed,
      steps: steps!,
    });
  }
  return { ok, errors };
}
