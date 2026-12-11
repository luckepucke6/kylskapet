import type { Product, LookupResult } from '../products/types';

export type BatchEntryStatus = 'queued' | 'looking' | 'hit' | 'unknown' | 'error';

export interface BatchQueueEntry {
  barcode: string;
  count: number;
  status: BatchEntryStatus;
  product?: Product;
  error?: string;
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
  | { type: 'fail'; barcode: string; error: string }
  | { type: 'remove'; barcode: string }
  | { type: 'removeMany'; barcodes: string[] }
  | { type: 'setRequestId'; requestId: string | null }
  | { type: 'restore'; state: BatchQueueState };

export const EMPTY_BATCH_QUEUE: BatchQueueState = { entries: [], requestId: null };

export function reduceBatchQueue(state: BatchQueueState, action: BatchQueueAction): BatchQueueState {
  if (action.type === 'restore') return action.state;
  if (action.type === 'scan') {
    if (state.requestId || !/^\d{8,14}$/.test(action.barcode)) return state;
    const existing = state.entries.find((entry) => entry.barcode === action.barcode);
    if (existing) {
      return {
        entries: state.entries.map((entry) => (
          entry.barcode === action.barcode ? { ...entry, count: entry.count + 1 } : entry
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
  const nutrients = ['kcal', 'protein', 'carbs', 'fat', 'sugar', 'salt', 'fiber'];
  return (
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

function restoreEntry(value: unknown): BatchQueueEntry | null {
  if (!isRecord(value) || typeof value.barcode !== 'string' || !/^\d{8,14}$/.test(value.barcode)) return null;
  if (typeof value.count !== 'number' || !Number.isSafeInteger(value.count) || value.count < 1) return null;
  const statuses: BatchEntryStatus[] = ['queued', 'looking', 'hit', 'unknown', 'error'];
  if (typeof value.status !== 'string' || !statuses.includes(value.status as BatchEntryStatus)) return null;
  const status: BatchEntryStatus = value.status === 'looking' ? 'queued' : value.status as BatchEntryStatus;
  const product = value.product;
  if (status === 'hit' && (!isProduct(product) || product.barcode !== value.barcode)) return null;
  return {
    barcode: value.barcode,
    count: value.count,
    status,
    ...(status === 'hit' && isProduct(product) ? { product } : {}),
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
