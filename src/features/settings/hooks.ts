import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { fetchSettings, saveSettings } from './api';
import { EMPTY_SETTINGS, type HouseholdSettings } from './types';
import { keys } from '../../lib/queryKeys';

export function useSettings(householdId: string | null) {
  const queryClient = useQueryClient();
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const query = useQuery({
    queryKey: keys.settings(householdId ?? ''),
    queryFn: () => fetchSettings(householdId!),
    enabled: Boolean(householdId),
  });
  const settings = query.data ?? EMPTY_SETTINGS;

  async function save(next: HouseholdSettings) {
    if (!householdId) return false;
    setSaving(true);
    setSaveError(null);
    try {
      await queryClient.cancelQueries({ queryKey: keys.settings(householdId) });
      const saved = await saveSettings(householdId, next);
      queryClient.setQueryData(keys.settings(householdId), saved);
      void queryClient.invalidateQueries({ queryKey: keys.settings(householdId) });
      return true;
    } catch (reason) {
      setSaveError(reason instanceof Error ? reason.message : 'Kunde inte spara inställningarna.');
      return false;
    } finally {
      setSaving(false);
    }
  }

  const error = saveError ?? (query.error instanceof Error ? query.error.message : null);
  const ready = Boolean(householdId && query.data !== undefined && !query.isPending && !query.error);
  return {
    settings,
    loading: Boolean(householdId) && query.isPending,
    saving,
    error,
    ready,
    refresh: query.refetch,
    save,
  };
}
