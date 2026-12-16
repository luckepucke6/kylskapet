import { supabase } from '../../lib/supabase';
import type { ItemCategory, Place, PlaceKind } from '../inventory/types';
import type { BaseNutrition, NutritionStatus, Product, ProductSource } from './types';
import { trimBrand } from './brandSuggestions';
import { renamedSearchTerms, validateProductName } from './productName';

const brandChanges = new EventTarget();

export function subscribeToBrandChanges(householdId: string, listener: () => void): () => void {
  // Lokal händelse efter egna sparningar
  brandChanges.addEventListener(householdId, listener);

  // Realtidskanal för ändringar från andra enheter/användare. Fel ignoreras
  // (t.ex. om migration 0042 inte är körd gör kanalen då inget).
  let channel: ReturnType<typeof supabase.channel> | null = null;
  try {
    channel = supabase
      .channel(`product-brands:${householdId}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'products', filter: `household_id=eq.${householdId}` },
        () => listener(),
      )
      .subscribe();
  } catch {
    channel = null;
  }

  return () => {
    brandChanges.removeEventListener(householdId, listener);
    if (channel) void supabase.removeChannel(channel);
  };
}

function notifyBrandsSaved(householdId: string) {
  brandChanges.dispatchEvent(new Event(householdId));
}

type ProductRow = {
  household_id: string;
  barcode: string;
  name: string;
  brand: string | null;
  base_nutrition: BaseNutrition;
  nutriscore: Product['nutriscore'];
  nova: Product['nova'];
  package_weight_g: number | null;
  default_place_id?: string | null;
  default_location: PlaceKind | null;
  category: ItemCategory | null;
  image_url: string | null;
  allergens: string[];
  traces: string[];
  search_terms: string[];
  ingredients_text: string | null;
  ingredients_known: boolean;
  source: ProductSource;
  nutrition_status: NutritionStatus;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function stringOrNull(value: unknown): string | null {
  return typeof value === 'string' ? value : null;
}

function finiteNumberOrNull(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

function stringArray(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : [];
}

function enumValue<const T extends readonly string[]>(value: unknown, values: T): T[number] | null {
  return typeof value === 'string' && values.includes(value) ? value : null;
}

function baseNutritionFrom(value: unknown): BaseNutrition {
  const row = isRecord(value) ? value : {};
  return {
    kcal: finiteNumberOrNull(row.kcal),
    protein: finiteNumberOrNull(row.protein),
    carbs: finiteNumberOrNull(row.carbs),
    fat: finiteNumberOrNull(row.fat),
    sugar: finiteNumberOrNull(row.sugar),
    salt: finiteNumberOrNull(row.salt),
    fiber: finiteNumberOrNull(row.fiber),
  };
}

const categories = ['dairy', 'meat', 'produce', 'dry', 'spice', 'frozen', 'bread', 'drink', 'other'] as const;
const places = ['fridge', 'freezer', 'pantry', 'spice', 'fruit', 'custom'] as const;
const sources = ['off', 'ai', 'manual'] as const;
const nutritionStatuses = ['ok', 'incomplete', 'suspect'] as const;
const nutriscores = ['a', 'b', 'c', 'd', 'e'] as const;

export function toRow(product: Product): ProductRow {
  return {
    household_id: product.householdId,
    barcode: product.barcode,
    name: product.name,
    brand: product.brand,
    base_nutrition: product.baseNutrition,
    nutriscore: product.nutriscore,
    nova: product.nova,
    package_weight_g: product.packageWeightG,
    // Migration 0026 adds this column; only the RPC and rememberPlacement write it.
    default_location: product.defaultLocation,
    category: product.category,
    image_url: product.imageUrl,
    allergens: product.allergens,
    traces: product.traces,
    search_terms: product.searchTerms,
    ingredients_text: product.ingredientsText,
    ingredients_known: product.source === 'off' && product.ingredientsKnown,
    source: product.source,
    nutrition_status: product.nutritionStatus,
  };
}

export function fromRow(value: unknown): Product {
  const row = isRecord(value) ? value : {};
  const source = enumValue(row.source, sources) ?? 'manual';
  const nova = finiteNumberOrNull(row.nova);
  return {
    householdId: typeof row.household_id === 'string' ? row.household_id : '',
    barcode: typeof row.barcode === 'string' ? row.barcode : '',
    name: typeof row.name === 'string' ? row.name : '',
    brand: stringOrNull(row.brand),
    baseNutrition: baseNutritionFrom(row.base_nutrition),
    nutriscore: enumValue(row.nutriscore, nutriscores),
    nova: nova !== null && Number.isInteger(nova) && nova >= 1 && nova <= 4
      ? nova as NonNullable<Product['nova']>
      : null,
    packageWeightG: finiteNumberOrNull(row.package_weight_g),
    defaultPlaceId: stringOrNull(row.default_place_id),
    defaultLocation: enumValue(row.default_location, places),
    category: enumValue(row.category, categories),
    imageUrl: stringOrNull(row.image_url),
    allergens: stringArray(row.allergens),
    traces: stringArray(row.traces),
    searchTerms: stringArray(row.search_terms),
    ingredientsText: stringOrNull(row.ingredients_text),
    ingredientsKnown: source === 'off' && row.ingredients_known === true,
    source,
    nutritionStatus: enumValue(row.nutrition_status, nutritionStatuses) ?? 'incomplete',
  };
}

export async function fetchProduct(
  householdId: string,
  barcode: string,
  signal?: AbortSignal,
): Promise<Product | null> {
  const dataRequest = supabase
    .from('products')
    .select()
    .eq('household_id', householdId)
    .eq('barcode', barcode);
  const request = signal ? dataRequest.abortSignal(signal) : dataRequest;
  const { data, error } = await request.maybeSingle();
  if (error) throw new Error(error.message);
  return data === null ? null : fromRow(data);
}

// En ignorerad konflikt returnerar ingen rad. Då behöver uppslaget läsa hushållets produkt.
export async function saveOffProduct(product: Product): Promise<'conflict' | undefined> {
  const { data, error } = await supabase
    .from('products')
    .upsert(toRow(product), { onConflict: 'household_id,barcode', ignoreDuplicates: true })
    .select('barcode')
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (data === null) return 'conflict';
  notifyBrandsSaved(product.householdId);
}

const MAX_SEARCH_TERMS = 20;

function replaceBrandSearchTerm(terms: string[], previousBrand: string | null, brand: string | null, name: string): string[] {
  const key = (term: string | null) => term?.trim().normalize('NFC').toLocaleLowerCase('sv');
  const previous = key(previousBrand);
  const next = key(brand);
  const nameKey = key(name);
  // En sökterm som också är produktens namn ska finnas kvar.
  const isPreviousBrand = (term: string) => previous !== nameKey && key(term) === previous;
  const remaining = terms.filter((term) => !isPreviousBrand(term));
  if (brand && !remaining.some((term) => key(term) === next)) {
    const previousIndex = terms.findIndex(isPreviousBrand);
    if (remaining.length === MAX_SEARCH_TERMS) remaining.pop();
    remaining.splice(previousIndex < 0 ? remaining.length : previousIndex, 0, brand);
  }
  return remaining;
}

// Ett anrop utan fältval används också för att spara ett valt namn till nästa skanning.
export async function saveProduct(
  product: Product,
  { brandEdited = false, nameEdited = !brandEdited }: { brandEdited?: boolean; nameEdited?: boolean } = {},
): Promise<Product> {
  const name = validateProductName(product.name);
  const brand = trimBrand(product.brand);
  const { data: inserted, error } = await supabase
    .from('products')
    .upsert(toRow({ ...product, name, brand }), { onConflict: 'household_id,barcode', ignoreDuplicates: true })
    .select()
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (inserted) {
    notifyBrandsSaved(product.householdId);
    return fromRow(inserted);
  }

  // Utgå från redigerade fält även när formuläret bygger på en äldre rad.
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const current = await fetchProduct(product.householdId, product.barcode);
    if (!current) break;
    const nameChanged = nameEdited && current.name !== name;
    const brandChanged = brandEdited && current.brand !== brand;
    if (!nameChanged && !brandChanged) return current;

    const searchTerms = nameChanged
      ? renamedSearchTerms(current.searchTerms, current.name, name, MAX_SEARCH_TERMS)
      : current.searchTerms;
    let update = supabase
      .from('products')
      .update({
        ...(nameChanged ? { name } : {}),
        ...(brandChanged ? { brand } : {}),
        search_terms: brandChanged
          ? replaceBrandSearchTerm(searchTerms, current.brand, brand, nameChanged ? name : current.name)
          : searchTerms,
      })
      .eq('household_id', product.householdId)
      .eq('barcode', product.barcode)
      .eq('name', current.name);
    // Läs om raden om underlaget för söktermerna ändrades före skrivningen.
    const searchTermsLiteral = `{${current.searchTerms.map((term) => `"${term.replace(/["\\]/g, '\\$&')}"`).join(',')}}`;
    update = update.eq('search_terms', searchTermsLiteral);
    if (brandChanged) update = current.brand === null ? update.is('brand', null) : update.eq('brand', current.brand);
    const { data, error: updateError } = await update.select().maybeSingle();
    if (updateError) throw new Error(updateError.message);
    if (data) {
      notifyBrandsSaved(product.householdId);
      return fromRow(data);
    }
  }
  throw new Error('Produkten ändrades samtidigt. Försök igen.');
}

// Kommer ihåg var och som vad en produkt senast lades in, så att nästa skanning förifylls.
// Uppdaterar bara en produkt som redan finns (ingen upsert). Kräver migration 0026;
// saknas kolumnen ignoreras felet så att sparandet av varan inte stoppas.
export async function rememberPlacement(
  householdId: string,
  barcode: string,
  place: Pick<Place, 'id' | 'kind'>,
  category: ItemCategory,
): Promise<void> {
  const { error } = await supabase
    .from('products')
    .update({
      default_place_id: place.id,
      ...(place.kind !== 'custom' ? { default_location: place.kind } : {}),
      category,
    })
    .eq('household_id', householdId)
    .eq('barcode', barcode);
  if (error && error.code !== 'PGRST204' && error.code !== '42703') throw new Error(error.message);
}
