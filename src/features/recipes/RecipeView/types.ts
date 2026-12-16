import type { RecipeCategory } from '../api';
import type { RecipeMacros } from '../macros';

// Gemensam receptmodell för alla källor (AI, bibliotek, sparat)
export type RecipeSource = 'ai' | 'library' | 'saved';

export interface RecipeViewIngredient {
  text: string;
  // Har hemma (true) eller saknas (false). Okänt (undefined) visar ingen status
  have?: boolean;
  // Ingrediensen kan bytas mot något hemma
  substituted?: boolean;
}

export interface RecipeViewModel {
  id: string;
  source: RecipeSource;
  title: string;
  badge: 'AI-recept' | 'Biblioteksrecept' | 'Sparat recept';
  portions: number;
  minutes: number;
  category: RecipeCategory;
  ingredients: RecipeViewIngredient[];
  missing: string[];
  steps: string[];
  macros: RecipeMacros | null;
}

export const categoryLabels: Record<RecipeCategory, string> = {
  breakfast: 'Frukost',
  lunch: 'Lunch',
  dinner: 'Middag',
  snack: 'Mellanmål',
  lunchbox: 'Matlådor',
  dessert: 'Efterrätt',
};
