import type { ItemCategory, Nutrition, PlaceKind } from '../inventory/types';

export type NutritionStatus = 'ok' | 'incomplete' | 'suspect';
export type ProductSource = 'off' | 'ai' | 'manual';

export interface BaseNutrition {
  kcal: number | null;
  protein: number | null;
  carbs: number | null;
  fat: number | null;
  sugar: number | null;
  salt: number | null;
  fiber: number | null;
}

export interface Product {
  householdId: string;
  barcode: string;
  name: string;
  brand: string | null;
  baseNutrition: BaseNutrition;
  nutriscore: Nutrition['nutriscore'];
  nova: Nutrition['nova'];
  packageWeightG: number | null;
  defaultPlaceId: string | null;
  defaultLocation: PlaceKind | null;
  category: ItemCategory | null;
  imageUrl: string | null;
  allergens: string[];
  traces: string[];
  searchTerms: string[];
  ingredientsText: string | null;
  ingredientsKnown: boolean;
  source: ProductSource;
  nutritionStatus: NutritionStatus;
}

export type LookupResult =
  | { status: 'hit'; product: Product; from: 'cache' | 'off' }
  | { status: 'unknown'; barcode: string }
  | { status: 'error'; message: string };
