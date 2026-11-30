import { useCallback, useEffect, useRef, useState } from 'react';
import { fetchSavedRecipes } from './saved';
import type { SavedRecipe } from './saved';

export function useSavedRecipes(householdId: string | null) {
  const [recipes, setRecipes] = useState<SavedRecipe[]>([]);
  const [loading, setLoading] = useState(Boolean(householdId));
  const [error, setError] = useState<string | null>(null);
  const requestVersion = useRef(0);

  const reload = useCallback(async () => {
    const version = ++requestVersion.current;
    if (!householdId) {
      setRecipes([]);
      setError(null);
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const fetched = await fetchSavedRecipes(householdId);
      if (requestVersion.current === version) setRecipes(fetched);
    } catch (reason) {
      if (requestVersion.current === version) {
        setError(reason instanceof Error ? reason.message : 'Kunde inte hämta dina recept.');
      }
    } finally {
      if (requestVersion.current === version) setLoading(false);
    }
  }, [householdId]);

  useEffect(() => {
    void reload();
  }, [reload]);

  return { recipes, loading, error, reload };
}
