import type { ItemCategory, Nutrition } from './types';

export interface ScannedProduct {
  barcode: string;
  name: string;
  brands?: string;
  category: ItemCategory;
  imageUrl: string | null;
  quantity: string | null;
  nutrition: Nutrition | null;
  searchTerms: string[];
  allergens: string[];
  traces: string[];
  ingredientsText: string | null;
  ingredientsKnown: boolean;
}

const CATEGORY_TAGS: Array<[ItemCategory, string[]]> = [
  ['dairy', ['dairies', 'milks', 'cheeses', 'yogurts']],
  ['meat', ['meats', 'fishes', 'seafood', 'poultry']],
  ['produce', ['fruits', 'vegetables', 'fresh-foods']],
  ['dry', ['pastas', 'cereals', 'flours', 'rices', 'legumes']],
  ['spice', ['spices', 'sauces', 'condiments', 'seasonings']],
  ['bread', ['breads', 'biscuits-and-cakes']],
  ['drink', ['beverages', 'waters', 'juices']],
];

export function categoryFromTags(tags: string[] | undefined): ItemCategory {
  const normalizedTags = (tags ?? []).map((tag) => tag.toLowerCase());

  if (normalizedTags.some((tag) => tag.includes('frozen-foods'))) {
    return 'frozen';
  }

  for (const [category, categoryTags] of CATEGORY_TAGS) {
    if (normalizedTags.some((tag) => categoryTags.some((match) => tag.includes(match)))) {
      return category;
    }
  }

  return 'other';
}

export function normalizeBarcode(raw: string): string | null {
  const barcode = raw.trim();
  return /^\d{8,14}$/.test(barcode) ? barcode : null;
}

// OFF-svar är otrodd data: alla fält är unknown tills de validerats
type OpenFoodFactsProduct = Record<string, unknown>;

// Sträng eller null (fel typ blir null)
function strOrNull(value: unknown): string | null {
  return typeof value === 'string' ? value : null;
}

// Lista av strängar (fel typ blir tom lista, icke-strängar filtreras bort)
function strArray(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((v): v is string => typeof v === 'string') : [];
}

// Ingredienstext räknas bara om den har minst tre bokstäver
function meaningful(text: string | null): text is string {
  return text !== null && (text.match(/\p{L}/gu) ?? []).length >= 3;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function finiteNumber(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

function isNutriscore(value: unknown): value is NonNullable<Nutrition['nutriscore']> {
  return typeof value === 'string' && /^[a-e]$/.test(value);
}

function isNova(value: unknown): value is NonNullable<Nutrition['nova']> {
  return typeof value === 'number' && Number.isInteger(value) && value >= 1 && value <= 4;
}

function searchTermsFromTags(tags: string[]): string[] {
  const genericTerms = new Set(['foods', 'food', 'plant based foods', 'beverages']);
  const terms = new Set<string>();

  for (const tag of tags.slice(-8)) {
    const term = tag
      .replace(/^[a-z]{2,3}:/iu, '')
      .replace(/-/gu, ' ')
      .trim()
      .toLocaleLowerCase('sv')
      .slice(0, 40);
    if (term && !genericTerms.has(term)) terms.add(term);
  }

  return [...terms];
}

function cleanTags(tags: string[]): string[] {
  // Open Food Facts prefixes tags with a language code, such as "en:milk".
  return [
    ...new Set(
      tags
        .map((tag) => tag.replace(/^[a-z]{2,3}:/iu, '').trim())
        .filter(Boolean),
    ),
  ];
}

export function parseNutrition(product: unknown): Nutrition | null {
  if (!isRecord(product)) return null;

  const nutriments = isRecord(product.nutriments) ? product.nutriments : {};
  const nutriscore = isNutriscore(product.nutriscore_grade) ? product.nutriscore_grade : null;
  const nova = isNova(product.nova_group) ? product.nova_group : null;

  // Open Food Facts can return missing or malformed nutrient values.
  const nutrition: Nutrition = {
    nutriscore,
    nova,
    per100: {
      energyKcal: finiteNumber(nutriments['energy-kcal_100g']),
      fat: finiteNumber(nutriments.fat_100g),
      saturatedFat: finiteNumber(nutriments['saturated-fat_100g']),
      carbs: finiteNumber(nutriments.carbohydrates_100g),
      sugars: finiteNumber(nutriments.sugars_100g),
      fiber: finiteNumber(nutriments.fiber_100g),
      protein: finiteNumber(nutriments.proteins_100g),
      salt: finiteNumber(nutriments.salt_100g),
    },
  };

  const hasData =
    nutrition.nutriscore !== null ||
    nutrition.nova !== null ||
    Object.values(nutrition.per100).some((value) => value !== null);
  return hasData ? nutrition : null;
}

const DATABASE_ERROR = 'Kunde inte nå produktdatabasen.';

export async function lookupBarcode(
  raw: string,
  signal?: AbortSignal,
): Promise<ScannedProduct | null> {
  const code = normalizeBarcode(raw);
  if (!code) return null;

  const url = `https://world.openfoodfacts.org/api/v2/product/${code}.json?fields=product_name,product_name_sv,brands,categories_tags,allergens_tags,traces_tags,ingredients_text_sv,ingredients_text_en,image_front_small_url,quantity,nutriscore_grade,nova_group,nutriments`;
  let response: Response;

  try {
    response = await fetch(url, { signal });
  } catch {
    throw new Error(DATABASE_ERROR);
  }

  if (response.status === 404) return null;
  if (!response.ok) throw new Error(DATABASE_ERROR);

  let data: unknown;
  try {
    data = await response.json();
  } catch {
    throw new Error(DATABASE_ERROR);
  }

  if (!isRecord(data) || data.status !== 1 || !isRecord(data.product)) return null;

  const product: OpenFoodFactsProduct = data.product;
  const name = (strOrNull(product.product_name_sv) || strOrNull(product.product_name) || '').trim();
  if (!name) return null;
  const brands = strOrNull(product.brands);
  const categoryTags = strArray(product.categories_tags);
  const allergens = cleanTags(strArray(product.allergens_tags));
  const traces = cleanTags(strArray(product.traces_tags));
  // Bara svenska eller engelska ingredienser; generisk text kan vara på annat språk
  const svText = strOrNull(product.ingredients_text_sv)?.trim() ?? null;
  const enText = strOrNull(product.ingredients_text_en)?.trim() ?? null;
  const ingredientsText = meaningful(svText) ? svText : meaningful(enText) ? enText : null;

  let imageUrl: string | null = null;
  const rawImage = strOrNull(product.image_front_small_url);
  if (rawImage) {
    try {
      if (new URL(rawImage).protocol === 'https:') imageUrl = rawImage;
    } catch {
      imageUrl = null;
    }
  }

  return {
    barcode: code,
    name: name.slice(0, 100),
    ...(brands === null ? {} : { brands }),
    category: categoryFromTags(categoryTags),
    imageUrl,
    quantity: strOrNull(product.quantity),
    nutrition: parseNutrition(product),
    searchTerms: searchTermsFromTags(categoryTags),
    allergens,
    traces,
    ingredientsText,
    // Ingredienser är kända bara om en meningsfull sv/en-text finns
    ingredientsKnown: ingredientsText !== null,
  };
}
