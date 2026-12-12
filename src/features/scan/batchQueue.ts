import type { Product, LookupResult } from '../products/types';
import type { ItemCategory } from '../inventory/types';

export type BatchQuickStep = 'level' | 'expiry' | 'done';
export type BatchLookupStatus = 'pending' | 'loading' | 'found' | 'unknown' | 'error';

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

export interface BatchRow {
  id: string;
  barcode: string;
  count: number;
  quick: BatchQuickStep;
  details?: BatchEntryDetails;
}

export interface BatchLookup {
  status: BatchLookupStatus;
  product?: Product;
  error?: string;
}

export interface BatchQueueState {
  rows: BatchRow[];
  lookups: Record<string, BatchLookup>;
  requestId?: string;
}

export type BatchQueueAction =
  | { type: 'scan'; barcode: string }
  | { type: 'start'; barcode: string }
  | { type: 'resolve'; barcode: string; result: LookupResult }
  | { type: 'rescue'; barcode: string; product: Product }
  | { type: 'fail'; barcode: string; error: string }
  | { type: 'quickLevel'; id: string; choice: 'unopened' | 4 | 3 | 2 | 1; details?: BatchEntryDetails }
  | { type: 'quickExpiry'; id: string; date: string }
  | { type: 'quickSkipExpiry'; id: string }
  | { type: 'setDetails'; id: string; details: BatchEntryDetails }
  | { type: 'remove'; id: string }
  | { type: 'removeMany'; ids: string[] }
  | { type: 'setRequestId'; requestId: string | null }
  | { type: 'restore'; state: BatchQueueState };

export const EMPTY_BATCH_QUEUE: BatchQueueState = { rows: [], lookups: {} };

export function defaultRowDetails(row: BatchRow, product?: Product): BatchEntryDetails {
  return {
    placeId: product?.defaultPlaceId ?? null,
    category: product?.category ?? 'other',
    qtyType: 'count',
    count: row.count,
    level: 4,
    amount: null,
    unit: null,
    expiresOn: null,
  };
}

function withoutUnusedLookup(
  rows: BatchRow[],
  lookups: Record<string, BatchLookup>,
  barcode: string,
): Record<string, BatchLookup> {
  if (rows.some((row) => row.barcode === barcode) || !(barcode in lookups)) return lookups;
  const next = { ...lookups };
  delete next[barcode];
  return next;
}

export function reduceBatchQueue(state: BatchQueueState, action: BatchQueueAction): BatchQueueState {
  if (action.type === 'restore') return action.state;
  if (action.type === 'setRequestId') {
    const { requestId: _oldRequestId, ...withoutRequestId } = state;
    return action.requestId ? { ...state, requestId: action.requestId } : withoutRequestId;
  }
  if (action.type === 'scan') {
    if (state.requestId || !/^\d{8,14}$/.test(action.barcode)) return state;
    const latest = [...state.rows].reverse().find((row) => row.barcode === action.barcode);
    if (latest?.details?.qtyType === 'count'
      && (latest.quick === 'expiry' || latest.quick === 'done')) {
      return {
        ...state,
        rows: state.rows.map((row) => row.id === latest.id
          ? {
            ...row,
            count: row.count + 1,
            details: { ...row.details!, count: row.details!.count + 1 },
          }
          : row),
      };
    }
    return {
      ...state,
      rows: [...state.rows, {
        id: crypto.randomUUID(),
        barcode: action.barcode,
        count: 1,
        quick: 'level',
      }],
      lookups: action.barcode in state.lookups
        ? state.lookups
        : { ...state.lookups, [action.barcode]: { status: 'pending' } },
    };
  }
  if (action.type === 'remove' || action.type === 'removeMany') {
    if (state.requestId) return state;
    const ids = action.type === 'remove' ? new Set([action.id]) : new Set(action.ids);
    const removedBarcodes = new Set(state.rows.filter((row) => ids.has(row.id)).map((row) => row.barcode));
    const rows = state.rows.filter((row) => !ids.has(row.id));
    let lookups = state.lookups;
    for (const barcode of removedBarcodes) lookups = withoutUnusedLookup(rows, lookups, barcode);
    return { ...state, rows, lookups };
  }

  if (action.type === 'start' || action.type === 'resolve' || action.type === 'fail' || action.type === 'rescue') {
    const current = state.lookups[action.barcode];
    if (!current) return state;
    let lookup: BatchLookup;
    if (action.type === 'start') {
      if (current.status !== 'pending') return state;
      lookup = { status: 'loading' };
    } else if (action.type === 'rescue') {
      lookup = { status: 'found', product: action.product };
    } else if (action.type === 'fail') {
      lookup = { status: 'error', error: action.error };
    } else if (action.result.status === 'hit') {
      lookup = { status: 'found', product: action.result.product };
    } else if (action.result.status === 'unknown') {
      lookup = { status: 'unknown' };
    } else {
      lookup = { status: 'error', error: action.result.message };
    }
    return { ...state, lookups: { ...state.lookups, [action.barcode]: lookup } };
  }

  if (state.requestId) return state;
  const row = state.rows.find((candidate) => candidate.id === action.id);
  if (!row) return state;
  let updated: BatchRow;
  if (action.type === 'quickLevel') {
    const base = action.details ?? row.details ?? defaultRowDetails(row, state.lookups[row.barcode]?.product);
    const details: BatchEntryDetails = action.choice === 'unopened'
      ? { ...base, qtyType: 'count', count: row.count }
      : { ...base, qtyType: 'level', count: 1, level: action.choice };
    updated = {
      ...row,
      quick: 'expiry',
      details,
    };
  } else if (action.type === 'quickExpiry') {
    const details = row.details ?? defaultRowDetails(row, state.lookups[row.barcode]?.product);
    updated = {
      ...row,
      quick: 'done',
      details: { ...details, expiresOn: action.date },
    };
  } else if (action.type === 'quickSkipExpiry') {
    const details = row.details ?? defaultRowDetails(row, state.lookups[row.barcode]?.product);
    updated = {
      ...row,
      quick: 'done',
      details: { ...details, expiresOn: null },
    };
  } else {
    updated = { ...row, quick: 'done', details: action.details };
  }
  return { ...state, rows: state.rows.map((candidate) => candidate.id === action.id ? updated : candidate) };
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

export function isBatchEntryDetails(value: unknown): value is BatchEntryDetails {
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

function restoreEntry(value: unknown, legacy = false): BatchRow | null {
  if (!isRecord(value) || typeof value.barcode !== 'string' || !/^\d{8,14}$/.test(value.barcode)) return null;
  if (typeof value.count !== 'number' || !Number.isSafeInteger(value.count) || value.count < 1) return null;
  const id = typeof value.id === 'string' && value.id.length > 0 ? value.id : legacy ? crypto.randomUUID() : null;
  const quick = legacy ? 'done' : value.quick;
  if (!id || (quick !== 'level' && quick !== 'expiry' && quick !== 'done')) return null;
  return {
    id,
    barcode: value.barcode,
    count: value.count,
    quick,
    ...(isBatchEntryDetails(value.details) ? { details: value.details } : {}),
  };
}

function restoreLookup(value: unknown, barcode: string): BatchLookup | null {
  if (!isRecord(value) || typeof value.status !== 'string') return null;
  const status = value.status === 'hit'
    ? 'found'
    : value.status === 'looking' || value.status === 'queued'
    ? 'pending'
    : value.status;
  if (!['pending', 'loading', 'found', 'unknown', 'error'].includes(status)) return null;
  if (status === 'found') {
    if (!isProduct(value.product) || value.product.barcode !== barcode) return null;
    return {
      status,
      product: { ...value.product, defaultPlaceId: value.product.defaultPlaceId ?? null },
    };
  }
  return {
    status: status === 'loading' ? 'pending' : status as BatchLookupStatus,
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
    if (Array.isArray(parsed)) return { state: migrateLegacyQueue(parsed), error: null };
    if (!isRecord(parsed)) {
      return { state: EMPTY_BATCH_QUEUE, error: 'Den sparade skanningskön kunde inte läsas.' };
    }
    if (Array.isArray(parsed.entries)) {
      return { state: migrateLegacyQueue(parsed.entries, validRequestId(parsed.requestId)), error: null };
    }
    if (parsed.version !== 2 || !Array.isArray(parsed.rows) || !isRecord(parsed.lookups)) {
      return { state: EMPTY_BATCH_QUEUE, error: 'Den sparade skanningskön kunde inte läsas.' };
    }
    const rows = parsed.rows.map((row) => restoreEntry(row)).filter((row): row is BatchRow => row !== null);
    const activeBarcodes = new Set(rows.map((row) => row.barcode));
    const lookups: Record<string, BatchLookup> = {};
    for (const [barcode, rawLookup] of Object.entries(parsed.lookups)) {
      if (!activeBarcodes.has(barcode)) continue;
      const lookup = restoreLookup(rawLookup, barcode);
      if (lookup) lookups[barcode] = lookup;
    }
    for (const row of rows) {
      if (!(row.barcode in lookups)) lookups[row.barcode] = { status: 'pending' };
    }
    const requestId = validRequestId(parsed.requestId);
    return {
      state: { rows, lookups, ...(requestId ? { requestId } : {}) },
      error: null,
    };
  } catch {
    return { state: EMPTY_BATCH_QUEUE, error: 'Den sparade skanningskön kunde inte läsas.' };
  }
}

function validRequestId(value: unknown): string | undefined {
  return typeof value === 'string'
    && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/iu.test(value)
    ? value
    : undefined;
}

function migrateLegacyQueue(entries: unknown[], requestId?: string): BatchQueueState {
  const rows: BatchRow[] = [];
  const lookups: Record<string, BatchLookup> = {};
  for (const value of entries) {
    const row = restoreEntry(value, true);
    if (!row) continue;
    rows.push(row);
    if (!(row.barcode in lookups) && isRecord(value)) {
      const status = typeof value.status === 'string' ? value.status : 'queued';
      const lookup = restoreLookup({
        status,
        product: value.product,
        error: value.error,
      }, row.barcode);
      lookups[row.barcode] = lookup ?? { status: 'pending' };
    }
  }
  return { rows, lookups, ...(requestId ? { requestId } : {}) };
}

export function saveBatchQueue(
  householdId: string,
  state: BatchQueueState,
  storage?: Pick<Storage, 'setItem'>,
): string | null {
  try {
    const saved = {
      version: 2,
      rows: state.rows,
      lookups: state.lookups,
      ...(state.requestId ? { requestId: state.requestId } : {}),
    };
    (storage ?? window.sessionStorage).setItem(`skafferi-scan-batch:${householdId}`, JSON.stringify(saved));
    return null;
  } catch {
    return 'Skanningskön kunde inte sparas i den här webbläsaren.';
  }
}
