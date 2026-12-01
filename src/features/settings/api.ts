import { supabase } from '../../lib/supabase';
import { EMPTY_SETTINGS, type HouseholdSettings } from './types';

const MAX_ITEMS = 30;
const MAX_LENGTH = 60;
export const MAX_ITEMS_ERROR = 'Högst 30 poster';

// Trimmar, tar bort tomma och dubbletter (skiftlägesokänsligt), begränsar antal och längd
export function normalizeList(values: string[], max = MAX_ITEMS): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const raw of values) {
    if (typeof raw !== 'string') continue;
    const value = raw.trim().slice(0, MAX_LENGTH).trim();
    const key = value.toLowerCase();
    if (!value || seen.has(key)) continue;
    seen.add(key);
    result.push(value);
    if (result.length >= max) break;
  }
  return result;
}

// Gör om okänt värde från databasen till en ren stränglista
function asList(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((x): x is string => typeof x === 'string') : [];
}

// Hämtar inställningar; returnerar tomma om rad saknas
export async function fetchSettings(householdId: string): Promise<HouseholdSettings> {
  const { data, error } = await supabase
    .from('household_settings')
    .select('allergies, diets, dislikes, tools')
    .eq('household_id', householdId)
    .maybeSingle();
  if (error) throw error;
  if (!data) return { ...EMPTY_SETTINGS };
  return {
    allergies: asList(data.allergies),
    diets: asList(data.diets),
    dislikes: asList(data.dislikes),
    tools: asList(data.tools),
  };
}

// Sparar (upsert) normaliserade inställningar och returnerar det som sparades
export async function saveSettings(
  householdId: string,
  settings: HouseholdSettings,
): Promise<HouseholdSettings> {
  // Kapa aldrig tyst: fler än 30 unika poster i en lista är ett fel
  for (const list of [settings.allergies, settings.diets, settings.dislikes, settings.tools]) {
    if (normalizeList(list, Infinity).length > MAX_ITEMS) throw new Error(MAX_ITEMS_ERROR);
  }
  const clean: HouseholdSettings = {
    allergies: normalizeList(settings.allergies),
    diets: normalizeList(settings.diets),
    dislikes: normalizeList(settings.dislikes),
    tools: normalizeList(settings.tools),
  };
  const { error } = await supabase
    .from('household_settings')
    .upsert({ household_id: householdId, ...clean }, { onConflict: 'household_id' });
  if (error) throw error;
  return clean;
}
