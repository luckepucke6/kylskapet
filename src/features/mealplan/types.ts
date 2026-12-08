export type Meal = 'breakfast' | 'lunch' | 'dinner' | 'lunchbox' | 'snack' | 'dessert';

export const MEALS: { value: Meal; label: string }[] = [
  { value: 'breakfast', label: 'Frukost' },
  { value: 'lunch', label: 'Lunch' },
  { value: 'dinner', label: 'Middag' },
  { value: 'lunchbox', label: 'Matlåda' },
  { value: 'snack', label: 'Mellanmål' },
  { value: 'dessert', label: 'Efterrätt' },
];

export interface MealPlanEntry {
  id: string;
  household_id: string;
  day: string;
  meal: Meal;
  title: string;
  saved_recipe_id: string | null;
  note: string | null;
  missing: string[];
  position: number;
  created_by: string | null;
  created_at: string;
}

export interface MealPlanEntryInput {
  day: string;
  meal: Meal;
  title: string;
  missing?: string[];
  saved_recipe_id?: string;
  note?: string | null;
  position?: number;
}
