import type { ItemCategory, Nutrition } from './types';

export interface ScannedProduct {
  barcode: string;
  name: string;
  category: ItemCategory;
  imageUrl: string | null;
  quantity: string | null;
  nutrition: Nutrition | null;
  searchTerms: string[];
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

interface OpenFoodFactsProduct {
  product_name_sv?: string | null;
  product_name?: string | null;
  categories_tags?: string[];
  image_front_small_url?: string | null;
  quantity?: string | null;
  nutriscore_grade?: unknown;
  nova_group?: unknown;
  nutriments?: unknown;
}

interface OpenFoodFactsResponse {
  status?: number;
  product?: OpenFoodFactsProduct;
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

function searchTermsFromTags(tags: string[] | undefined): string[] {
  const genericTerms = new Set(['foods', 'food', 'plant based foods', 'beverages']);
  const terms = new Set<string>();

  for (const tag of (tags ?? []).slice(-8)) {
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

  const url = `https://world.openfoodfacts.org/api/v2/product/${code}.json?fields=product_name,product_name_sv,brands,categories_tags,image_front_small_url,quantity,nutriscore_grade,nova_group,nutriments`;
  let response: Response;

  try {
    response = await fetch(url, { signal });
  } catch {
    throw new Error(DATABASE_ERROR);
  }

  if (response.status === 404) return null;
  if (!response.ok) throw new Error(DATABASE_ERROR);

  let data: OpenFoodFactsResponse;
  try {
    data = (await response.json()) as OpenFoodFactsResponse;
  } catch {
    throw new Error(DATABASE_ERROR);
  }

  if (data.status !== 1 || !data.product) return null;

  const product = data.product;
  const name = (product.product_name_sv || product.product_name || '').trim();
  if (!name) return null;

  let imageUrl: string | null = null;
  if (product.image_front_small_url) {
    try {
      const parsedImageUrl = new URL(product.image_front_small_url);
      if (parsedImageUrl.protocol === 'https:') {
        imageUrl = product.image_front_small_url;
      }
    } catch {
      imageUrl = null;
    }
  }

  return {
    barcode: code,
    name: name.slice(0, 100),
    category: categoryFromTags(product.categories_tags),
    imageUrl,
    quantity: product.quantity ?? null,
    nutrition: parseNutrition(product),
    searchTerms: searchTermsFromTags(product.categories_tags),
  };
}
