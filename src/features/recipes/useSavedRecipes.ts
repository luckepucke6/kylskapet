import { useQuery } from '@tanstack/react-query';
import { keys } from '../../lib/queryKeys';
import { fetchSavedRecipes } from './saved';

export function useSavedRecipes(householdId: string | null) {
  const query = useQuery({
    queryKey: keys.savedRecipes(householdId ?? ''),
    queryFn: () => fetchSavedRecipes(householdId!),
    enabled: Boolean(householdId),
  });
  return {
    recipes: query.data ?? [],
    loading: Boolean(householdId) && query.isPending,
    error: query.error instanceof Error ? query.error.message : null,
    reload: query.refetch,
  };
}
