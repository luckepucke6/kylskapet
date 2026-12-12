import type { Product, LookupResult } from '../products/types';
import type { ItemCategory } from '../inventory/types';

export type BatchEntryStatus = 'queued' | 'looking' | 'hit' | 'unknown' | 'error';

export interface BatchEntryDetails {
  placeId: string | null;
  category: ItemCategory;
  qtyType: 'count' | 'level' | 'weight';
  count: number;
  level: number;
  amount: number | null;
  unit: 'g' | 'ml' | null;
  expiresOn: string | null;
}

export interface BatchQueueEntry {
  barcode: string;
  count: number;
  status: BatchEntryStatus;
  product?: Product;
  error?: string;
  details?: BatchEntryDetails;
}

export interface BatchQueueState {
  entries: BatchQueueEntry[];
  requestId: string | null;
}

export type BatchQueueAction =
  | { type: 'scan'; barcode: string }
  | { type: 'start'; barcode: string }
  | { type: 'resolve'; barcode: string; result: LookupResult }
  | { type: 'rescue'; barcode: string; product: Product }
  | { type: 'setDetails'; barcode: string; details: BatchEntryDetails }
  | { type: 'fail'; barcode: string; error: string }
  | { type: 'remove'; barcode: string }
  | { type: 'removeMany'; barcodes: string[] }
  | { type: 'setRequestId'; requestId: string | null }
  | { type: 'restore'; state: BatchQueueState };

export const EMPTY_BATCH_QUEUE: BatchQueueState = { entries: [], requestId: null };

export function reduceBatchQueue(state: BatchQueueState, action: BatchQueueAction): BatchQueueState {
  if (action.type === 'restore') return action.state;
  if (action.type === 'setDetails') {
    if (state.requestId) return state;
    return {
      ...state,
      entries: state.entries.map((entry) => (
        entry.barcode === action.barcode ? { ...entry, details: action.details } : entry
      )),
    };
  }
  if (action.type === 'scan') {
    if (state.requestId || !/^\d{8,14}$/.test(action.barcode)) return state;
    const existing = state.entries.find((entry) => entry.barcode === action.barcode);
    if (existing) {
      return {
        entries: state.entries.map((entry) => (
          entry.barcode === action.barcode
            ? {
              ...entry,
              count: entry.count + 1,
              ...(entry.details?.qtyType === 'count'
                ? { details: { ...entry.details, count: entry.details.count + 1 } }
                : {}),
            }
            : entry
        )),
        requestId: state.requestId,
      };
    }
    return {
      entries: [...state.entries, { barcode: action.barcode, count: 1, status: 'queued' }],
      requestId: state.requestId,
    };
  }
  if (action.type === 'remove') {
    if (state.requestId) return state;
    return {
      entries: state.entries.filter((entry) => entry.barcode !== action.barcode),
      requestId: null,
    };
  }
  if (action.type === 'removeMany') {
    const removed = new Set(action.barcodes);
    return {
      entries: state.entries.filter((entry) => !removed.has(entry.barcode)),
      requestId: null,
    };
  }
  if (action.type === 'setRequestId') return { ...state, requestId: action.requestId };

  return {
    entries: state.entries.map((entry) => {
      if (entry.barcode !== action.barcode) return entry;
      if (action.type === 'start') {
        return entry.status === 'queued' ? { ...entry, status: 'looking', error: undefined } : entry;
      }
      if (action.type === 'rescue') {
        return {
          ...entry,
          status: 'hit',
          product: action.product,
          error: undefined,
        };
      }
      if (action.type === 'fail') {
        return { ...entry, status: 'error', error: action.error };
      }
      if (action.result.status === 'hit') {
        return { ...entry, status: 'hit', product: action.result.product, error: undefined };
      }
      if (action.result.status === 'unknown') {
        return { ...entry, status: 'unknown', product: undefined, error: undefined };
      }
      return { ...entry, status: 'error', product: undefined, error: action.result.message };
    }),
    requestId: state.requestId,
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item) => typeof item === 'string');
}

function isProduct(value: unknown): value is Product {
  if (!isRecord(value) || !isRecord(value.baseNutrition)) return false;
  const nutrition = value.baseNutrition;
  const hasDefaultPlaceId = !('defaultPlaceId' in value)
    || value.defaultPlaceId === null
    || typeof value.defaultPlaceId === 'string';
  const nutrients = ['kcal', 'protein', 'carbs', 'fat', 'sugar', 'salt', 'fiber'];
  return (
    hasDefaultPlaceId &&
    typeof value.householdId === 'string' &&
    typeof value.barcode === 'string' &&
    typeof value.name === 'string' &&
    (value.brand === null || typeof value.brand === 'string') &&
    nutrients.every((key) => nutrition[key] === null || typeof nutrition[key] === 'number') &&
    (value.nutriscore === null || ['a', 'b', 'c', 'd', 'e'].includes(String(value.nutriscore))) &&
    (value.nova === null || (typeof value.nova === 'number' && value.nova >= 1 && value.nova <= 4)) &&
    (value.packageWeightG === null || typeof value.packageWeightG === 'number') &&
    (value.defaultLocation === null || typeof value.defaultLocation === 'string') &&
    (value.category === null || typeof value.category === 'string') &&
    (value.imageUrl === null || typeof value.imageUrl === 'string') &&
    isStringArray(value.allergens) &&
    isStringArray(value.traces) &&
    isStringArray(value.searchTerms) &&
    (value.ingredientsText === null || typeof value.ingredientsText === 'string') &&
    typeof value.ingredientsKnown === 'boolean' &&
    ['off', 'ai', 'manual'].includes(String(value.source)) &&
    (value.source === 'off' || value.ingredientsKnown === false) &&
    ['ok', 'incomplete', 'suspect'].includes(String(value.nutritionStatus))
  );
}

const itemCategories: ItemCategory[] = [
  'dairy', 'meat', 'produce', 'dry', 'spice', 'frozen', 'bread', 'drink', 'other',
];

function isBatchEntryDetails(value: unknown): value is BatchEntryDetails {
  if (!isRecord(value)) return false;
  const validCategory = typeof value.category === 'string'
    && itemCategories.includes(value.category as ItemCategory);
  const validQtyType = value.qtyType === 'count' || value.qtyType === 'level' || value.qtyType === 'weight';
  const validPlace = value.placeId === null || typeof value.placeId === 'string';
  const validCount = typeof value.count === 'number' && Number.isInteger(value.count)
    && value.count >= 1 && value.count <= 1000;
  const validLevel = typeof value.level === 'number' && Number.isInteger(value.level)
    && value.level >= 0 && value.level <= 4;
  const validAmount = value.amount === null
    || (typeof value.amount === 'number' && Number.isFinite(value.amount));
  const validUnit = value.unit === null || value.unit === 'g' || value.unit === 'ml';
  const validWeight = value.qtyType !== 'weight'
    || (typeof value.amount === 'number' && Number.isFinite(value.amount) && value.amount > 0
      && (value.unit === 'g' || value.unit === 'ml'));
  const validExpiry = value.expiresOn === null
    || (typeof value.expiresOn === 'string' && isCalendarDate(value.expiresOn));
  return validCategory && validQtyType && validPlace && validCount && validLevel
    && validAmount && validUnit && validWeight && validExpiry;
}

function isCalendarDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function restoreEntry(value: unknown): BatchQueueEntry | null {
  if (!isRecord(value) || typeof value.barcode !== 'string' || !/^\d{8,14}$/.test(value.barcode)) return null;
  if (typeof value.count !== 'number' || !Number.isSafeInteger(value.count) || value.count < 1) return null;
  const statuses: BatchEntryStatus[] = ['queued', 'looking', 'hit', 'unknown', 'error'];
  if (typeof value.status !== 'string' || !statuses.includes(value.status as BatchEntryStatus)) return null;
  const status: BatchEntryStatus = value.status === 'looking' ? 'queued' : value.status as BatchEntryStatus;
  const product = value.product;
  if (status === 'hit' && (!isProduct(product) || product.barcode !== value.barcode)) return null;
  const restoredProduct = isProduct(product)
    ? { ...product, defaultPlaceId: product.defaultPlaceId ?? null }
    : undefined;
  return {
    barcode: value.barcode,
    count: value.count,
    status,
    ...(status === 'hit' && restoredProduct ? { product: restoredProduct } : {}),
    ...(isBatchEntryDetails(value.details) ? { details: value.details } : {}),
    ...(typeof value.error === 'string' ? { error: value.error } : {}),
  };
}

export function loadBatchQueue(
  householdId: string,
  storage?: Pick<Storage, 'getItem'>,
): { state: BatchQueueState; error: string | null } {
  try {
    const stored = (storage ?? window.sessionStorage).getItem(`skafferi-scan-batch:${householdId}`);
    if (!stored) return { state: EMPTY_BATCH_QUEUE, error: null };
    const parsed: unknown = JSON.parse(stored);
    if (!isRecord(parsed) || !Array.isArray(parsed.entries)) {
      return { state: EMPTY_BATCH_QUEUE, error: 'Den sparade skanningskön kunde inte läsas.' };
    }
    const requestId = typeof parsed.requestId === 'string'
      && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/iu.test(parsed.requestId)
      ? parsed.requestId
      : null;
    return {
      state: {
        entries: parsed.entries.map(restoreEntry).filter((entry): entry is BatchQueueEntry => entry !== null),
        requestId,
      },
      error: null,
    };
  } catch {
    return { state: EMPTY_BATCH_QUEUE, error: 'Den sparade skanningskön kunde inte läsas.' };
  }
}

export function saveBatchQueue(
  householdId: string,
  state: BatchQueueState,
  storage?: Pick<Storage, 'setItem'>,
): string | null {
  try {
    (storage ?? window.sessionStorage).setItem(`skafferi-scan-batch:${householdId}`, JSON.stringify(state));
    return null;
  } catch {
    return 'Skanningskön kunde inte sparas i den här webbläsaren.';
  }
}
