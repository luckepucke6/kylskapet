import type { Level } from '../../lib/levels';

export type QtyType = 'level' | 'count' | 'weight';
export type ItemCategory =
  | 'dairy'
  | 'meat'
  | 'produce'
  | 'dry'
  | 'spice'
  | 'frozen'
  | 'bread'
  | 'drink'
  | 'other';

export type PlaceKind = 'fridge' | 'freezer' | 'pantry' | 'spice' | 'fruit' | 'custom';

export interface Nutrition {
  nutriscore: 'a' | 'b' | 'c' | 'd' | 'e' | null;
  nova: 1 | 2 | 3 | 4 | null;
  per100: {
    energyKcal: number | null;
    fat: number | null;
    saturatedFat: number | null;
    carbs: number | null;
    sugars: number | null;
    fiber: number | null;
    protein: number | null;
    salt: number | null;
  };
}

export interface Item {
  id: string;
  household_id: string;
  place_id: string;
  name: string;
  category: ItemCategory;
  qty_type: QtyType;
  level: Level | null;
  count: number | null;
  amount: number | null;
  unit: 'g' | 'ml' | null;
  expires_on: string | null;
  barcode: string | null;
  image_url: string | null;
  nutrition: Nutrition | null;
  created_at: string;
  updated_at: string;
}

export interface Place {
  id: string;
  household_id: string;
  name: string;
  kind: PlaceKind;
  sort_order: number;
}

export interface Staple {
  id: string;
  household_id: string;
  name: string;
}

export interface ItemInput {
  household_id: string;
  place_id: string;
  name: string;
  category: ItemCategory;
  qty_type: QtyType;
  level: Level | null;
  count: number | null;
  amount: number | null;
  unit: 'g' | 'ml' | null;
  expires_on: string | null;
  barcode: string | null;
  image_url?: string | null;
  nutrition?: Nutrition | null;
}

export type ItemUpdate = Partial<Omit<ItemInput, 'household_id'>>;
