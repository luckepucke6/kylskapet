import type { QueryClient } from '@tanstack/react-query';
import { fetchItems } from '../features/inventory/api';

export const keys = {
  household: (userId: string) => ['household', userId] as const,
  items: (householdId: string, placeId?: string) => (
    placeId ? ['items', householdId, placeId] as const : ['items', householdId] as const
  ),
  places: (householdId: string) => ['places', householdId] as const,
  itemMemory: (householdId: string) => ['itemMemory', householdId] as const,
  staples: (householdId: string) => ['staples', householdId] as const,
  shopping: (householdId: string) => ['shopping', householdId] as const,
  settings: (householdId: string) => ['settings', householdId] as const,
  savedRecipes: (householdId: string) => ['savedRecipes', householdId] as const,
};

export function prefetchPlace(queryClient: QueryClient, householdId: string, placeId: string) {
  return queryClient.prefetchQuery({
    queryKey: keys.items(householdId, placeId),
    queryFn: async () => (await fetchItems(householdId)).filter((item) => item.place_id === placeId),
  });
}
