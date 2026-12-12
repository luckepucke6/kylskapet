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
  extra?: Record<string, unknown>;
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
export const MAX_BATCH_ROWS = 200;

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
    if (state.requestId || state.rows.length >= MAX_BATCH_ROWS || !/^\d{8,14}$/.test(action.barcode)) return state;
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

interface RestoredEntry {
  row: BatchRow | null;
  invalidDetails: boolean;
}

function partialEntryDetails(value: unknown, row: BatchRow): BatchEntryDetails | undefined {
  if (!isRecord(value)) return undefined;
  const details = defaultRowDetails(row);
  const validCategory = typeof value.category === 'string'
    && itemCategories.includes(value.category as ItemCategory);
  const validCount = typeof value.count === 'number' && Number.isInteger(value.count)
    && value.count >= 1 && value.count <= 1000;
  const validLevel = typeof value.level === 'number' && Number.isInteger(value.level)
    && value.level >= 0 && value.level <= 4;
  const validExpiry = value.expiresOn === null
    || (typeof value.expiresOn === 'string' && isCalendarDate(value.expiresOn));
  const validPlace = value.placeId === null || typeof value.placeId === 'string';
  const validAmount = value.amount === null
    || (typeof value.amount === 'number' && Number.isFinite(value.amount));
  const validUnit = value.unit === null || value.unit === 'g' || value.unit === 'ml';
  const validQtyType = value.qtyType === 'count' || value.qtyType === 'level' || value.qtyType === 'weight';
  const validWeight = value.qtyType !== 'weight'
    || (typeof value.amount === 'number' && Number.isFinite(value.amount) && value.amount > 0
      && (value.unit === 'g' || value.unit === 'ml'));
  if (validCategory) details.category = value.category as ItemCategory;
  if (validCount) details.count = value.count as number;
  if (validLevel) details.level = value.level as number;
  if (validExpiry) details.expiresOn = value.expiresOn as string | null;
  if (validPlace) details.placeId = value.placeId as string | null;
  if (validQtyType && validWeight) {
    details.qtyType = value.qtyType as BatchEntryDetails['qtyType'];
    if (validAmount) details.amount = value.amount as number | null;
    if (validUnit) details.unit = value.unit as BatchEntryDetails['unit'];
  } else if (value.qtyType !== 'weight') {
    if (validAmount) details.amount = value.amount as number | null;
    if (validUnit) details.unit = value.unit as BatchEntryDetails['unit'];
  }
  return details;
}

function restoreEntry(value: unknown, legacy = false): RestoredEntry {
  if (!isRecord(value) || typeof value.barcode !== 'string' || !/^\d{8,14}$/.test(value.barcode)) {
    return { row: null, invalidDetails: false };
  }
  if (typeof value.count !== 'number' || !Number.isSafeInteger(value.count) || value.count < 1) {
    return { row: null, invalidDetails: false };
  }
  const id = typeof value.id === 'string' && value.id.length > 0 ? value.id : legacy ? crypto.randomUUID() : null;
  const quick = legacy ? 'done' : value.quick;
  if (!id || (quick !== 'level' && quick !== 'expiry' && quick !== 'done')) {
    return { row: null, invalidDetails: false };
  }
  const row: BatchRow = {
    id,
    barcode: value.barcode,
    count: value.count,
    quick: quick as BatchQuickStep,
  };
  const hasDetails = 'details' in value;
  const validDetails = isBatchEntryDetails(value.details);
  const details = validDetails
    ? value.details as BatchEntryDetails
    : partialEntryDetails(value.details, row);
  if (details) row.details = details;
  const knownFields = new Set(['id', 'barcode', 'count', 'quick', 'details', 'extra']);
  if (legacy) {
    knownFields.add('status');
    knownFields.add('product');
    knownFields.add('error');
  }
  const extra = {
    ...(isRecord(value.extra) ? value.extra : {}),
    ...Object.fromEntries(Object.entries(value).filter(([key]) => !knownFields.has(key))),
  };
  if (Object.keys(extra).length > 0) row.extra = extra;
  const invalidDetails = hasDetails && !validDetails;
  if (invalidDetails && row.quick === 'done') row.quick = 'expiry';
  return { row, invalidDetails };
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
  storage?: Pick<Storage, 'getItem'> & Partial<Pick<Storage, 'setItem'>>,
): { state: BatchQueueState; error: string | null; protectRaw?: true } {
  const unreadableError = 'Den sparade skanningskön kunde inte läsas. En kopia har sparats.';
  let stored: string | null = null;
  try {
    stored = (storage ?? window.localStorage).getItem(`skafferi-scan-batch:${householdId}`);
    if (stored === null) return { state: EMPTY_BATCH_QUEUE, error: null };
    const parsed: unknown = JSON.parse(stored);
    if (Array.isArray(parsed)) {
      const restored = migrateLegacyQueue(parsed);
      if (restored.invalidRows || restored.invalidDetails || restored.duplicateIds) {
        return withBackup(
          householdId,
          stored,
          storage,
          restored.state,
          'Några sparade rader kunde inte läsas. En kopia har sparats.',
        );
      }
      return { state: restored.state, error: null };
    }
    if (!isRecord(parsed)) {
      return withBackup(householdId, stored, storage, EMPTY_BATCH_QUEUE, unreadableError);
    }
    if (typeof parsed.version === 'number' && parsed.version > 2) {
      return withBackup(householdId, stored, storage, EMPTY_BATCH_QUEUE, unreadableError);
    }
    if (Array.isArray(parsed.entries)) {
      const restored = migrateLegacyQueue(parsed.entries, validRequestId(parsed.requestId));
      if (restored.invalidRows || restored.invalidDetails || restored.duplicateIds) {
        return withBackup(
          householdId,
          stored,
          storage,
          restored.state,
          'Några sparade rader kunde inte läsas. En kopia har sparats.',
        );
      }
      return { state: restored.state, error: null };
    }
    if (parsed.version !== 2 || !Array.isArray(parsed.rows) || !isRecord(parsed.lookups)) {
      return withBackup(householdId, stored, storage, EMPTY_BATCH_QUEUE, unreadableError);
    }
    const rows: BatchRow[] = [];
    const ids = new Set<string>();
    let invalidRows = false;
    let invalidDetails = false;
    let duplicateIds = false;
    for (const value of parsed.rows) {
      const restored = restoreEntry(value);
      if (!restored.row) {
        invalidRows = true;
        continue;
      }
      const row = restored.row;
      invalidDetails ||= restored.invalidDetails;
      if (ids.has(row.id)) {
        duplicateIds = true;
        do {
          row.id = crypto.randomUUID();
        } while (ids.has(row.id));
      }
      ids.add(row.id);
      rows.push(row);
    }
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
    const state = { rows, lookups, ...(requestId ? { requestId } : {}) };
    if (!invalidRows && !invalidDetails && !duplicateIds) return { state, error: null };
    return withBackup(
      householdId,
      stored,
      storage,
      state,
      'Några sparade rader kunde inte läsas. En kopia har sparats.',
    );
  } catch {
    if (stored !== null) {
      return withBackup(householdId, stored, storage, EMPTY_BATCH_QUEUE, unreadableError);
    }
    return { state: EMPTY_BATCH_QUEUE, error: 'Den sparade skanningskön kunde inte läsas.' };
  }
}

function withBackup(
  householdId: string,
  stored: string,
  storage: Pick<Storage, 'getItem'> & Partial<Pick<Storage, 'setItem'>> | undefined,
  state: BatchQueueState,
  successError: string,
): { state: BatchQueueState; error: string | null; protectRaw?: true } {
  if (backupBatchQueue(householdId, stored, storage)) {
    return { state, error: successError };
  }
  return {
    state,
    error: 'Den sparade skanningskön kunde inte läsas. Den kunde inte säkerhetskopieras.',
    protectRaw: true,
  };
}

function backupBatchQueue(
  householdId: string,
  stored: string,
  storage?: Pick<Storage, 'getItem'> & Partial<Pick<Storage, 'setItem'>>,
): boolean {
  let target: Pick<Storage, 'getItem'> & Partial<Pick<Storage, 'setItem'>>;
  try {
    target = storage ?? window.localStorage;
  } catch {
    return false;
  }
  const backupKey = `skafferi-scan-batch:${householdId}:backup`;
  try {
    if (target.getItem(backupKey) === stored) return true;
    if (target.getItem(backupKey) === null && target.setItem) {
      target.setItem(backupKey, stored);
      if (target.getItem(backupKey) === stored) return true;
    }
  } catch {
    // Continue with a separate backup key if the main backup cannot be used.
  }
  if (!target.setItem) return false;
  const extraBackupKey = `${backupKey}:${Date.now()}:${crypto.randomUUID()}`;
  try {
    if (target.getItem(extraBackupKey) === null) {
      target.setItem(extraBackupKey, stored);
      return target.getItem(extraBackupKey) === stored;
    }
  } catch {
    // The raw queue remains protected from autosaving when no backup can be confirmed.
  }
  return false;
}

function validRequestId(value: unknown): string | undefined {
  return typeof value === 'string'
    && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/iu.test(value)
    ? value
    : undefined;
}

function migrateLegacyQueue(
  entries: unknown[],
  requestId?: string,
): { state: BatchQueueState; invalidRows: boolean; invalidDetails: boolean; duplicateIds: boolean } {
  const rows: BatchRow[] = [];
  const lookups: Record<string, BatchLookup> = {};
  const ids = new Set<string>();
  let invalidRows = false;
  let invalidDetails = false;
  let duplicateIds = false;
  for (const value of entries) {
    const restored = restoreEntry(value, true);
    if (!restored.row) {
      invalidRows = true;
      continue;
    }
    const row = restored.row;
    invalidDetails ||= restored.invalidDetails;
    if (ids.has(row.id)) {
      duplicateIds = true;
      do {
        row.id = crypto.randomUUID();
      } while (ids.has(row.id));
    }
    ids.add(row.id);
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
  return {
    state: { rows, lookups, ...(requestId ? { requestId } : {}) },
    invalidRows,
    invalidDetails,
    duplicateIds,
  };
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
    (storage ?? window.localStorage).setItem(`skafferi-scan-batch:${householdId}`, JSON.stringify(saved));
    return null;
  } catch {
    return 'Skanningskön kunde inte sparas i den här webbläsaren.';
  }
}
