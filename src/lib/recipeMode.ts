import { useCallback, useEffect, useState } from 'react';

// Receptläge: kopiera en prompt (tillfälligt) eller låt appen generera recept
export type RecipeMode = 'prompt' | 'ai';

export const RECIPE_MODE_STORAGE_KEY = 'iskafferi:recipe-mode:v1';
export const RECIPE_MODE_CHANGED_EVENT = 'iskafferi:recipe-mode-changed';
export const DEFAULT_RECIPE_MODE: RecipeMode = 'prompt';

// Läser läget från den här enheten, standard vid saknat/ogiltigt värde
export function loadRecipeMode(): RecipeMode {
  try {
    const raw = window.localStorage.getItem(RECIPE_MODE_STORAGE_KEY);
    return raw === 'prompt' || raw === 'ai' ? raw : DEFAULT_RECIPE_MODE;
  } catch {
    return DEFAULT_RECIPE_MODE;
  }
}

export function saveRecipeMode(mode: RecipeMode): void {
  try {
    window.localStorage.setItem(RECIPE_MODE_STORAGE_KEY, mode);
  } catch {
    // Ignorera lagringsfel (t.ex. privat läge)
  }
  window.dispatchEvent(new Event(RECIPE_MODE_CHANGED_EVENT));
}

// Hook som håller läget synkat mellan sidor och flikar
export function useRecipeMode(): [RecipeMode, (mode: RecipeMode) => void] {
  const [mode, setMode] = useState<RecipeMode>(() => loadRecipeMode());
  useEffect(() => {
    const sync = () => setMode(loadRecipeMode());
    window.addEventListener(RECIPE_MODE_CHANGED_EVENT, sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener(RECIPE_MODE_CHANGED_EVENT, sync);
      window.removeEventListener('storage', sync);
    };
  }, []);
  const update = useCallback((next: RecipeMode) => {
    saveRecipeMode(next);
    setMode(next);
  }, []);
  return [mode, update];
}
