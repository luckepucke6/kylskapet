import type { LevelChoice } from '../../lib/levels';
import type { Product, LookupResult } from '../products/types';
import type { DateKind, ItemCategory } from '../inventory/types';
import type { ScannedItemInput } from './api';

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
  dateKind?: DateKind | null;
}

export interface BatchRow {
  id: string;
  barcode: string;
  count: number;
  quick: BatchQuickStep;
  quickQuantitySelected?: boolean;
  quickCategoryMissing?: boolean;
  quickDeferred?: boolean;
  details?: BatchEntryDetails;
  extra?: Record<string, unknown>;
}

export interface BatchLookup {
  status: BatchLookupStatus;
  product?: Product;
  error?: string;
  recheckHousehold?: true;
}

export interface BatchQueueState {
  rows: BatchRow[];
  lookups: Record<string, BatchLookup>;
  requestId?: string;
  requestReadyOnly?: true;
  rpcVersion?: BatchSaveAttempt['rpcVersion'];
  attempt?: BatchSaveAttempt;
  waitingScans?: string[];
}

export interface BatchSaveAttempt {
  rpcVersion: 1 | 2;
  rowIds: string[];
  items: ScannedItemInput[];
}

export type BatchQueueAction =
  | { type: 'scan'; barcode: string }
  | { type: 'waitForSave'; barcode: string }
  | { type: 'queueWaitingScans' }
  | { type: 'start'; barcode: string }
  | { type: 'resolve'; barcode: string; result: LookupResult }
  | { type: 'rescue'; barcode: string; product: Product }
  | { type: 'fail'; barcode: string; error: string }
  | { type: 'quickLevel'; id: string; choice: 'unopened' | LevelChoice; details?: BatchEntryDetails }
  | { type: 'quickExpiry'; id: string; date: string }
  | { type: 'quickSkipExpiry'; id: string }
  | { type: 'quickEditDetails'; id: string; details: BatchEntryDetails; quantitySelected: boolean; categoryMissing?: boolean }
  | { type: 'quickComplete'; id: string; details: BatchEntryDetails }
  | { type: 'quickDefer'; id: string }
  | { type: 'setDetails'; id: string; details: BatchEntryDetails }
  | { type: 'remove'; id: string }
  | { type: 'removeMany'; ids: string[] }
  | { type: 'setRequestId'; requestId: string | null; readyOnly?: true; attempt?: BatchSaveAttempt }
  | { type: 'restore'; state: BatchQueueState };

export const EMPTY_BATCH_QUEUE: BatchQueueState = { rows: [], lookups: {} };
export const MAX_BATCH_ROWS = 200;
export const MAX_BATCH_SCANS = 1000;

export function totalBatchScans(rows: ReadonlyArray<{ count: number }>): number {
  return rows.reduce((total, row) => total + row.count, 0);
}

export function hasSelectedQuantity(row: BatchRow): row is BatchRow & { details: BatchEntryDetails } {
  // Äldre rader kan ha ett snabbvalssteg men sakna en sparad mängd.
  return Boolean(row.details) && (row.quickQuantitySelected ?? row.quick !== 'level');
}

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
    const {
      requestId: _oldRequestId, requestReadyOnly: _oldReadyOnly, rpcVersion: _oldVersion,
      attempt: _oldAttempt, ...withoutRequestId
    } = state;
    return action.requestId
      ? {
        ...withoutRequestId,
        requestId: action.requestId,
        ...(action.readyOnly ? { requestReadyOnly: action.readyOnly } : {}),
        ...(action.attempt ? { attempt: action.attempt } : {}),
      }
      : withoutRequestId;
  }
  if (action.type === 'waitForSave') {
    if (!/^\d{8,14}$/.test(action.barcode) || (state.waitingScans?.length ?? 0) >= MAX_BATCH_SCANS) return state;
    return { ...state, waitingScans: [...(state.waitingScans ?? []), action.barcode] };
  }
  if (action.type === 'queueWaitingScans') {
    if (state.requestId || !state.waitingScans?.length) return state;
    const { waitingScans, ...queue } = state;
    let updated = queue;
    for (const [index, barcode] of waitingScans.entries()) {
      const next = reduceBatchQueue(updated, { type: 'scan', barcode });
      if (next === updated) {
        // En full kö behåller väntande koder tills nästa rad tas bort.
        return index === 0 ? state : { ...updated, waitingScans: waitingScans.slice(index) };
      }
      updated = next;
    }
    return updated;
  }
  if (action.type === 'scan') {
    if (state.requestId || state.rows.length >= MAX_BATCH_ROWS || totalBatchScans(state.rows) >= MAX_BATCH_SCANS || !/^\d{8,14}$/.test(action.barcode)) return state;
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
    if (state.requestId && (action.type === 'rescue' || (state.attempt && action.type === 'start'))) return state;
    const current = state.lookups[action.barcode];
    if (!current) return state;
    let lookup: BatchLookup;
    if (action.type === 'start') {
      if (current.status !== 'pending') return state;
      lookup = { status: 'loading', ...(current.recheckHousehold ? { recheckHousehold: true } : {}) };
    } else if (action.type === 'rescue') {
      lookup = { status: 'found', product: action.product };
    } else if (action.type === 'fail') {
      // Ett omförsök efter produktbyte ska överleva ett misslyckat uppslag.
      lookup = {
        status: 'error', error: action.error,
        ...(current.recheckHousehold ? { recheckHousehold: true } : {}),
      };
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
      ...(row.quickQuantitySelected === false ? { quickQuantitySelected: true } : {}),
      details,
    };
  } else if (action.type === 'quickExpiry' || action.type === 'quickSkipExpiry') {
    if (!hasSelectedQuantity(row)) return state;
    updated = {
      ...row,
      quick: 'done',
      details: {
        ...row.details,
        expiresOn: action.type === 'quickExpiry' ? action.date : null,
        ...(action.type === 'quickSkipExpiry' && row.details.dateKind !== undefined ? { dateKind: null } : {}),
      },
    };
  } else if (action.type === 'quickEditDetails') {
    updated = {
      ...row,
      quick: action.quantitySelected ? 'expiry' : 'level',
      quickQuantitySelected: action.quantitySelected,
      ...(action.categoryMissing !== undefined ? { quickCategoryMissing: action.categoryMissing } : {}),
      details: action.details,
    };
  } else if (action.type === 'quickComplete') {
    if (!hasSelectedQuantity(row)
      || (row.quickCategoryMissing && action.details.category === 'other')
      || !action.details.placeId || !isBatchEntryDetails(action.details)) return state;
    updated = {
      ...row,
      quick: 'done',
      quickQuantitySelected: true,
      ...(row.quickDeferred ? { quickDeferred: false } : {}),
      details: action.details,
    };
  } else if (action.type === 'quickDefer') {
    updated = {
      ...row,
      quick: hasSelectedQuantity(row) ? 'expiry' : 'level',
      quickDeferred: true,
    };
  } else {
    updated = {
      ...row,
      quick: 'done',
      ...(row.quickQuantitySelected !== undefined ? { quickQuantitySelected: true } : {}),
      ...(row.quickCategoryMissing ? { quickCategoryMissing: false } : {}),
      ...(row.quickDeferred ? { quickDeferred: false } : {}),
      details: action.details,
    };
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
  const validDateKind = value.dateKind == null
    || (value.expiresOn !== null && isDateKind(value.dateKind));
  return validCategory && validQtyType && validPlace && validCount && validLevel
    && validAmount && validUnit && validWeight && validExpiry && validDateKind;
}

function isDateKind(value: unknown): value is DateKind {
  return value === 'best_before' || value === 'use_by';
}

function isCalendarDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function isBatchSaveAttempt(value: unknown, householdId: string, rows: BatchRow[]): value is BatchSaveAttempt {
  if (!isRecord(value) || (value.rpcVersion !== 1 && value.rpcVersion !== 2)
    || !Array.isArray(value.rowIds) || !Array.isArray(value.items)) return false;
  const { rowIds, items } = value;
  if (!rowIds.length || rowIds.length > MAX_BATCH_ROWS || rowIds.length !== items.length
    || new Set(rowIds).size !== rowIds.length) return false;
  const rowsById = new Map(rows.map((row) => [row.id, row]));
  return items.every((item: unknown, index) => {
    const row = rowsById.get(rowIds[index]);
    return row && isRecord(item) && isBatchEntryDetails(item)
      && item.householdId === householdId && item.barcode === row.barcode && item.scans === row.count
      && typeof item.name === 'string' && item.name.length > 0
      && typeof item.placeId === 'string' && item.placeId.length > 0
      && (item.imageUrl === null || typeof item.imageUrl === 'string')
      && (value.rpcVersion === 2 || (item.qtyType === 'count' && item.expiresOn === null && item.count === item.scans));
  }) && items.reduce((total, item) => total + item.scans, 0) <= MAX_BATCH_SCANS;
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
  if (value.dateKind === null || (details.expiresOn && isDateKind(value.dateKind))) {
    details.dateKind = value.dateKind;
  }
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
  const quickFields = ['quickQuantitySelected', 'quickCategoryMissing', 'quickDeferred'] as const;
  for (const field of quickFields) {
    if (typeof value[field] === 'boolean') row[field] = value[field];
  }
  const hasDetails = 'details' in value;
  const validDetails = isBatchEntryDetails(value.details);
  const details = validDetails
    ? value.details as BatchEntryDetails
    : partialEntryDetails(value.details, row);
  if (details) row.details = details;
  const knownFields = new Set(['id', 'barcode', 'count', 'quick', 'details', 'extra', ...quickFields]);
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
  if (invalidDetails) row.quickQuantitySelected = false;
  return { row, invalidDetails };
}

function restoreLookup(value: unknown, barcode: string, householdId: string): BatchLookup | null {
  if (!isRecord(value) || typeof value.status !== 'string') return null;
  const status = value.status === 'hit'
    ? 'found'
    : value.status === 'looking' || value.status === 'queued'
    ? 'pending'
    : value.status;
  if (!['pending', 'loading', 'found', 'unknown', 'error'].includes(status)) return null;
  if (status === 'found') {
    if (!isProduct(value.product) || value.product.barcode !== barcode) return null;
    // Behåll skanningarna och slå upp koden på nytt i köns hushåll.
    if (value.product.householdId !== householdId) return { status: 'pending', recheckHousehold: true };
    return {
      status,
      product: { ...value.product, defaultPlaceId: value.product.defaultPlaceId ?? null },
    };
  }
  return {
    status: status === 'loading' ? 'pending' : status as BatchLookupStatus,
    ...(typeof value.error === 'string' ? { error: value.error } : {}),
    ...((status === 'pending' || status === 'loading' || status === 'error') && value.recheckHousehold === true
      ? { recheckHousehold: true } : {}),
  };
}

// Senast lästa eller skrivna köversion per hushåll i den här fliken.
const seenQueueRev = new Map<string, number>();
const queueKeyFor = (householdId: string) => `skafferi-scan-batch:${householdId}`;

function storedRev(raw: string | null): number {
  if (raw === null) return 0;
  try {
    const parsed: unknown = JSON.parse(raw);
    return isRecord(parsed) && typeof parsed.rev === 'number' ? parsed.rev : 0;
  } catch {
    return 0;
  }
}

export const QUEUE_CONFLICT_ERROR = 'Skanningskön ändrades i en annan flik. Ladda om sidan för att se den senaste kön.';

export function loadBatchQueue(
  householdId: string,
  storage?: Pick<Storage, 'getItem'> & Partial<Pick<Storage, 'setItem'>>,
): { state: BatchQueueState; error: string | null; protectRaw?: true; blockedAttempt?: true } {
  const unreadableError = 'Den sparade skanningskön kunde inte läsas. En kopia har sparats.';
  let stored: string | null = null;
  try {
    stored = (storage ?? window.localStorage).getItem(`skafferi-scan-batch:${householdId}`);
    seenQueueRev.set(householdId, storedRev(stored));
    if (stored === null) return { state: EMPTY_BATCH_QUEUE, error: null };
    const parsed: unknown = JSON.parse(stored);
    if (Array.isArray(parsed)) {
      const restored = migrateLegacyQueue(parsed, householdId);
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
      const restored = migrateLegacyQueue(parsed.entries, householdId, validRequestId(parsed.requestId));
      if (restored.state.requestId && (parsed.rpcVersion === 1 || parsed.rpcVersion === 2)) {
        restored.state.rpcVersion = parsed.rpcVersion;
      }
      if (restored.invalidRows || restored.invalidDetails || restored.duplicateIds) {
        if (restored.state.requestId) return unreadableAttempt(restored.state);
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
      const lookup = restoreLookup(rawLookup, barcode, householdId);
      if (lookup) lookups[barcode] = lookup;
    }
    for (const row of rows) {
      if (!(row.barcode in lookups)) lookups[row.barcode] = { status: 'pending' };
    }
    const requestId = validRequestId(parsed.requestId);
    const attempt = isBatchSaveAttempt(parsed.attempt, householdId, rows) ? parsed.attempt : undefined;
    const waitingScans = Array.isArray(parsed.waitingScans) ? parsed.waitingScans.filter(
      (barcode): barcode is string => typeof barcode === 'string' && /^\d{8,14}$/.test(barcode),
    ) : [];
    const invalidWaitingScans = parsed.waitingScans !== undefined
      && (!Array.isArray(parsed.waitingScans) || parsed.waitingScans.length !== waitingScans.length);
    const state: BatchQueueState = {
      rows,
      lookups,
      ...(requestId ? { requestId } : {}),
      ...(requestId && parsed.requestReadyOnly === true ? { requestReadyOnly: true } : {}),
      ...(requestId && !attempt && (parsed.rpcVersion === 1 || parsed.rpcVersion === 2)
        ? { rpcVersion: parsed.rpcVersion } : {}),
      ...(requestId && attempt ? { attempt } : {}),
      ...(waitingScans.length ? { waitingScans } : {}),
    };
    if ((parsed.attempt !== undefined && (!requestId || !attempt))
      || (requestId && !attempt && (invalidRows || invalidDetails || duplicateIds))) {
      return unreadableAttempt(state);
    }
    if (!invalidRows && !invalidDetails && !duplicateIds && !invalidWaitingScans) return { state, error: null };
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

function unreadableAttempt(state: BatchQueueState) {
  // Ett skadat försök får aldrig byggas om och skickas med samma id.
  return {
    state,
    error: 'Det sparade tilläggsförsöket kunde inte läsas.',
    protectRaw: true,
    blockedAttempt: true,
  } as const;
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
  householdId: string,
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
      }, row.barcode, householdId);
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
  storage?: Pick<Storage, 'setItem'> & Partial<Pick<Storage, 'getItem'>>,
  protectRaw = false,
): string | null {
  try {
    const target = storage ?? window.localStorage;
    if (protectRaw) {
      if (!target.getItem) return 'Den tidigare skanningskön kunde inte läsas.';
      const stored = target.getItem(`skafferi-scan-batch:${householdId}`);
      if (stored !== null && !backupBatchQueue(householdId, stored, {
        getItem: target.getItem.bind(target), setItem: target.setItem.bind(target),
      })) {
        return 'Skanningskön är inte sparad. Den tidigare kön kunde inte säkerhetskopieras.';
      }
    }
    // Versionslås: skriv inte om en annan flik hunnit spara en nyare version.
    let rev = 0;
    if (target.getItem) {
      const current = storedRev(target.getItem(queueKeyFor(householdId)));
      if (current !== (seenQueueRev.get(householdId) ?? 0)) return QUEUE_CONFLICT_ERROR;
      rev = current + 1;
    }
    const saved = {
      version: 2,
      ...(rev ? { rev } : {}),
      rows: state.rows,
      lookups: state.lookups,
      ...(state.requestId ? { requestId: state.requestId } : {}),
      ...(state.requestId && state.requestReadyOnly ? { requestReadyOnly: true } : {}),
      ...(state.requestId && !state.attempt && state.rpcVersion ? { rpcVersion: state.rpcVersion } : {}),
      ...(state.requestId && state.attempt ? { attempt: state.attempt } : {}),
      ...(state.waitingScans?.length ? { waitingScans: state.waitingScans } : {}),
    };
    target.setItem(queueKeyFor(householdId), JSON.stringify(saved));
    if (rev) seenQueueRev.set(householdId, rev);
    return null;
  } catch {
    return 'Skanningskön kunde inte sparas i den här webbläsaren.';
  }
}
