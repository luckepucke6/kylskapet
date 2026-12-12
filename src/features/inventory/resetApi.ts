import { supabase } from '../../lib/supabase';

export interface LastInventoryReset {
  item_count: number;
  created_at: string;
}

export interface InventoryResetResult {
  restored: number;
  skipped: number;
}

export async function resetInventory(
  householdId: string,
  expectedCount: number,
  confirm: string,
): Promise<number> {
  const { data, error } = await supabase.rpc('reset_inventory', {
    p_household_id: householdId,
    p_expected_count: expectedCount,
    p_confirm: confirm,
  });
  if (error) {
    if (error.message.includes('Lagret ändrades, försök igen')) {
      throw new Error('Lagret ändrades, försök igen');
    }
    const code = (error as { code?: string }).code ?? '?';
    throw new Error(`Nollställningen misslyckades (${code}: ${error.message.slice(0, 120)}). Försök igen.`);
  }
  if (typeof data !== 'number') throw new Error('Nollställningen gav ett oväntat svar.');
  return data;
}

export async function restoreInventoryReset(
  householdId: string,
  createdAt?: string,
): Promise<InventoryResetResult> {
  const { data, error } = await supabase.rpc('restore_inventory_reset', {
    p_household_id: householdId,
    p_created_at: createdAt ?? null,
  });
  if (error) {
    if (error.message.includes('Det finns ingen nollställning att ångra')) {
      throw new Error('Det finns ingen nollställning att ångra.');
    }
    if (error.message.includes('Kopian är äldre än 30 dagar')) {
      throw new Error('Kopian är äldre än 30 dagar och kan inte återställas.');
    }
    if (error.message.includes('ersatts av en nyare')) {
      throw new Error('Det finns en nyare nollställning. Ladda om sidan.');
    }
    throw new Error('Återställningen misslyckades. Försök igen.');
  }

  const result = data as Partial<InventoryResetResult> | null;
  if (
    !result ||
    typeof result.restored !== 'number' ||
    typeof result.skipped !== 'number'
  ) {
    throw new Error('Återställningen gav ett oväntat svar.');
  }
  return { restored: result.restored, skipped: result.skipped };
}

export async function getLastReset(householdId: string): Promise<LastInventoryReset | null> {
  const { data, error } = await supabase
    .from('inventory_resets')
    .select('item_count, created_at')
    .eq('household_id', householdId)
    .gte('created_at', new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString())
    .maybeSingle();
  if (error) throw new Error('Kunde inte hämta senaste nollställningen.');
  return data as LastInventoryReset | null;
}
