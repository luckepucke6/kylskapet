import type { ItemCategory } from './types';

export interface ScannedProduct {
  barcode: string;
  name: string;
  category: ItemCategory;
  imageUrl: string | null;
  quantity: string | null;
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
}

interface OpenFoodFactsResponse {
  status?: number;
  product?: OpenFoodFactsProduct;
}

const DATABASE_ERROR = 'Kunde inte nå produktdatabasen.';

export async function lookupBarcode(
  raw: string,
  signal?: AbortSignal,
): Promise<ScannedProduct | null> {
  const code = normalizeBarcode(raw);
  if (!code) return null;

  const url = `https://world.openfoodfacts.org/api/v2/product/${code}.json?fields=product_name,product_name_sv,brands,categories_tags,image_front_small_url,quantity`;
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
  };
}
