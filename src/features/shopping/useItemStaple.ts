import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { keys } from '../../lib/queryKeys';
import { supabase } from '../../lib/supabase';
import { normalizeItemName } from '../inventory/itemMemory';

export function useItemStapleNames(householdId: string | null) {
  return useQuery({
    // Samma prefix som varuminnet så att båda läsningarna invalideras tillsammans.
    queryKey: [...keys.itemMemory(householdId ?? ''), 'stapleNames'],
    enabled: Boolean(householdId),
    queryFn: async () => {
      const names = new Set<string>();
      const pageSize = 1000;
      for (let offset = 0; ; offset += pageSize) {
        const { data, error } = await supabase
          .from('item_memory')
          .select('name_norm')
          .eq('household_id', householdId!)
          .eq('is_staple', true)
          .order('name_norm')
          .range(offset, offset + pageSize - 1);
        if (error) throw new Error('Kunde inte hämta basvarorna.');
        for (const row of data) names.add(row.name_norm);
        if (data.length < pageSize) return names;
      }
    },
  });
}

export function useItemStaple(householdId: string, name: string) {
  const queryClient = useQueryClient();
  const nameNorm = normalizeItemName(name);
  const { data } = useItemStapleNames(householdId);
  const mutation = useMutation({
    mutationFn: async (isStaple: boolean) => {
      const { error } = await supabase
        .from('item_memory')
        .update({ is_staple: isStaple })
        .eq('household_id', householdId)
        .eq('name_norm', nameNorm)
        .select('name_norm')
        .single();
      if (error) throw new Error('Kunde inte ändra basvaran.');
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: keys.itemMemory(householdId) }),
  });
  return {
    isStaple: data?.has(nameNorm) ?? false,
    disabled: !nameNorm || !data || mutation.isPending,
    error: mutation.error?.message,
    setStaple: mutation.mutate,
  };
}
