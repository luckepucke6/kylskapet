import type { Level } from '../../lib/levels';

export type QtyType = 'level' | 'count' | 'weight';
export type DateKind = 'best_before' | 'use_by';

export function dateKindLabel(dateKind?: DateKind | null): string {
  if (dateKind === 'best_before') return 'Bäst före';
  if (dateKind === 'use_by') return 'Sista förbrukningsdag';
  return 'Datum';
}

export function nextDateKind(expiresOn: string, previousDate: string | null, previousKind?: DateKind | null): DateKind | null {
  if (!expiresOn) return null;
  return previousDate ? previousKind ?? null : 'best_before';
}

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

export interface ItemTimes {
  cooked_at?: string | null;
  chilled_at?: string | null;
  reminder_on?: string | null;
}

export interface Item extends ItemTimes {
  // Tillagad mat, även när inga tider är satta.
  is_cooked?: boolean;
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
  date_kind?: DateKind | null;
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

export interface ItemInput extends ItemTimes {
  is_cooked?: boolean;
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
  date_kind?: DateKind | null;
  barcode: string | null;
  image_url?: string | null;
  nutrition?: Nutrition | null;
}

// En DB-trigger tömmer date_kind när expires_on ändras via vanlig update. Ett satt datum
// måste därför gå via updateItemDate (RPC); här får datumet bara rensas, båda fälten samtidigt.
export type ItemUpdate = Partial<Omit<ItemInput, 'household_id' | 'expires_on' | 'date_kind'>> &
  ({ expires_on?: never; date_kind?: never } | { expires_on: null; date_kind: null });

// Minne över tidigare val per varunamn (fylls av en DB-trigger, klienten läser bara)
export interface ItemMemory {
  household_id: string;
  name_norm: string;
  category: ItemCategory | null;
  place_id: string | null;
  qty_type: QtyType | null;
  updated_at: string;
}
