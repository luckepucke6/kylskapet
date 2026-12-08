import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  addMealPlanEntry,
  deleteMealPlanEntry,
  fetchMealPlanEntries,
  moveMealPlanEntry,
} from './api';
import type { MealPlanEntryInput } from './types';

function mealPlanKey(householdId: string, startDay: string, endDay: string) {
  return ['mealPlan', householdId, startDay, endDay] as const;
}

export function useMealPlan(householdId: string | null, startDay: string, endDay: string) {
  const queryClient = useQueryClient();
  const [actionError, setActionError] = useState<string | null>(null);
  const query = useQuery({
    queryKey: mealPlanKey(householdId ?? '', startDay, endDay),
    queryFn: () => fetchMealPlanEntries(householdId!, startDay, endDay),
    enabled: Boolean(householdId),
  });

  async function refreshPlan() {
    if (householdId) {
      await queryClient.invalidateQueries({ queryKey: ['mealPlan', householdId] });
    }
  }

  async function runAction(action: () => Promise<unknown>) {
    setActionError(null);
    try {
      await action();
      await refreshPlan();
      return true;
    } catch (reason) {
      setActionError(reason instanceof Error ? reason.message : 'Kunde inte ändra matsedeln.');
      return false;
    }
  }

  return {
    entries: query.data ?? [],
    loading: Boolean(householdId) && query.isPending,
    error: actionError ?? (query.error instanceof Error ? query.error.message : null),
    refresh: query.refetch,
    addEntry: (input: MealPlanEntryInput) => runAction(() => {
      if (!householdId) throw new Error('Hushållet kunde inte hämtas.');
      return addMealPlanEntry(householdId, input);
    }),
    moveEntry: (id: string, day: string) => runAction(() => moveMealPlanEntry(id, day)),
    removeEntry: (id: string) => runAction(() => deleteMealPlanEntry(id)),
  };
}
