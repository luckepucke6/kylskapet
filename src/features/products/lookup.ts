import type { Nutrition } from '../inventory/types';
import { lookupBarcode, normalizeBarcode, type ScannedProduct } from '../inventory/openfoodfacts';
import { fetchProduct, saveOffProduct } from './api';
import { brandFromOff } from './brandSuggestions';
import { nutritionStatus } from './nutritionStatus';
import type { BaseNutrition, LookupResult, Product } from './types';

type LookupOptions = {
  householdId: string;
  signal?: AbortSignal;
};

function isAbortError(reason: unknown): boolean {
  return (
    typeof reason === 'object' &&
    reason !== null &&
    'name' in reason &&
    reason.name === 'AbortError'
  );
}

function errorMessage(reason: unknown): string {
  return (
    typeof reason === 'object' &&
    reason !== null &&
    'message' in reason &&
    typeof reason.message === 'string'
  )
    ? reason.message
    : 'Kunde inte slå upp streckkoden.';
}

function packageWeightFromQuantity(quantity: string | null): number | null {
  if (!quantity) return null;
  const match = /^\s*(\d+(?:[.,]\d+)?)\s*(kg|g|ml|l)\s*$/iu.exec(quantity);
  if (!match) return null;
  const amount = Number(match[1].replace(',', '.'));
  if (!Number.isFinite(amount) || amount <= 0) return null;
  const unit = match[2].toLocaleLowerCase('en');
  const grams = unit === 'kg' || unit === 'l' ? amount * 1000 : amount;
  return Number.isFinite(grams) && grams < 100000 ? grams : null;
}

function baseFromScanned(product: ScannedProduct): BaseNutrition {
  const per100 = product.nutrition?.per100;
  return {
    kcal: per100?.energyKcal ?? null,
    protein: per100?.protein ?? null,
    carbs: per100?.carbs ?? null,
    fat: per100?.fat ?? null,
    sugar: per100?.sugars ?? null,
    salt: per100?.salt ?? null,
    fiber: per100?.fiber ?? null,
  };
}

export function scannedToProduct(scanned: ScannedProduct, householdId: string): Product {
  const baseNutrition = baseFromScanned(scanned);
  return {
    householdId,
    barcode: scanned.barcode,
    name: scanned.name.slice(0, 100),
    brand: brandFromOff(scanned.brands),
    baseNutrition,
    nutriscore: scanned.nutrition?.nutriscore ?? null,
    nova: scanned.nutrition?.nova ?? null,
    packageWeightG: packageWeightFromQuantity(scanned.quantity),
    defaultPlaceId: null,
    defaultLocation: null,
    category: scanned.category,
    imageUrl: scanned.imageUrl,
    allergens: scanned.allergens,
    traces: scanned.traces,
    searchTerms: scanned.searchTerms.slice(0, 20),
    ingredientsText: scanned.ingredientsText?.slice(0, 5000) ?? null,
    ingredientsKnown: scanned.ingredientsKnown,
    source: 'off',
    nutritionStatus: nutritionStatus(baseNutrition),
  };
}

export function productToScanned(product: Product): ScannedProduct {
  const { baseNutrition } = product;
  const nutrition: Nutrition = {
    nutriscore: product.nutriscore,
    nova: product.nova,
    per100: {
      energyKcal: baseNutrition.kcal,
      protein: baseNutrition.protein,
      carbs: baseNutrition.carbs,
      fat: baseNutrition.fat,
      sugars: baseNutrition.sugar,
      salt: baseNutrition.salt,
      fiber: baseNutrition.fiber,
      saturatedFat: null,
    },
  };
  return {
    barcode: product.barcode,
    name: product.name,
    category: product.category ?? 'other',
    imageUrl: product.imageUrl,
    quantity: product.packageWeightG === null ? null : `${product.packageWeightG} g`,
    nutrition,
    searchTerms: product.searchTerms,
    allergens: product.allergens,
    traces: product.traces,
    ingredientsText: product.ingredientsText,
    ingredientsKnown: product.ingredientsKnown,
  };
}

export async function lookupProduct(
  barcode: string,
  { householdId, signal }: LookupOptions,
): Promise<LookupResult> {
  const normalized = normalizeBarcode(barcode);
  if (!normalized) return { status: 'unknown', barcode };

  let cacheFailed = false;
  try {
    const cached = await fetchProduct(householdId, normalized, signal);
    if (signal?.aborted) throw new DOMException('Uppslaget avbröts.', 'AbortError');
    if (cached) return { status: 'hit', product: cached, from: 'cache' };
  } catch (reason) {
    if (isAbortError(reason)) throw reason;
    if (signal?.aborted) throw new DOMException('Uppslaget avbröts.', 'AbortError');
    // Cachen är frivillig (t.ex. tabellen saknas före migrering): fortsätt mot Open Food Facts
    cacheFailed = true;
    console.warn('Produktcachen kunde inte läsas:', errorMessage(reason));
  }

  try {
    const scanned = await lookupBarcode(normalized, signal);
    if (signal?.aborted) throw new DOMException('Uppslaget avbröts.', 'AbortError');
    if (!scanned) {
      return cacheFailed
        ? { status: 'error', message: 'Hushållets produkter kunde inte hämtas.' }
        : { status: 'unknown', barcode: normalized };
    }
    const product = scannedToProduct(scanned, householdId);
    if (signal?.aborted) throw new DOMException('Uppslaget avbröts.', 'AbortError');
    let conflict = false;
    try {
      conflict = await saveOffProduct(product) === 'conflict';
    } catch (reason) {
      if (isAbortError(reason)) throw reason;
      if (signal?.aborted) throw new DOMException('Uppslaget avbröts.', 'AbortError');
      // Cachelagringen är frivillig; OFF-träffen används ändå.
      console.warn('Produktcachen kunde inte skrivas:', errorMessage(reason));
    }
    if (signal?.aborted) throw new DOMException('Uppslaget avbröts.', 'AbortError');
    if (conflict) {
      const current = await fetchProduct(householdId, normalized, signal);
      if (signal?.aborted) throw new DOMException('Uppslaget avbröts.', 'AbortError');
      if (!current) return { status: 'error', message: 'Hushållets produkter kunde inte hämtas.' };
      return { status: 'hit', product: current, from: 'cache' };
    }
    return { status: 'hit', product, from: 'off' };
  } catch (reason) {
    if (isAbortError(reason)) throw reason;
    if (signal?.aborted) throw new DOMException('Uppslaget avbröts.', 'AbortError');
    return { status: 'error', message: errorMessage(reason) };
  }
}
