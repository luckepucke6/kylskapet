import { useEffect } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '../../lib/supabase';
import { subscribeToBrandChanges } from './api';
import { filterBrandSuggestions, hasBrandSearch } from './brandSuggestions';

const brandQueryKey = (householdId: string) => ['product-brands', householdId] as const;

async function fetchBrands(householdId: string, signal: AbortSignal): Promise<string[]> {
  const brands: string[] = [];
  const pageSize = 500;
  for (let offset = 0; ; offset += pageSize) {
    const { data, error } = await supabase
      .from('products')
      .select('brand')
      .eq('household_id', householdId)
      .not('brand', 'is', null)
      .neq('brand', '')
      .order('barcode')
      .range(offset, offset + pageSize - 1)
      .abortSignal(signal);
    if (error) throw new Error(error.message);
    for (const row of data) {
      if (typeof row.brand === 'string') brands.push(row.brand);
    }
    if (data.length < pageSize) return brands;
  }
}

export function useBrandSuggestions(householdId: string, input: string): string[] {
  const queryClient = useQueryClient();
  const { data } = useQuery({
    queryKey: brandQueryKey(householdId),
    queryFn: ({ signal }) => fetchBrands(householdId, signal),
    enabled: Boolean(householdId) && hasBrandSearch(input),
    // Lägg inte kvar märken i cachen när formuläret stängs eller hushållet byts.
    gcTime: 0,
  });

  useEffect(() => subscribeToBrandChanges(householdId, () => {
    void queryClient.invalidateQueries({ queryKey: brandQueryKey(householdId), exact: true });
  }), [householdId, queryClient]);

  return filterBrandSuggestions(data ?? [], input);
}
