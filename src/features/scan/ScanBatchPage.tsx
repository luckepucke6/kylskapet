import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { Button } from '../../components/Button';
import { BottomSheet } from '../../components/Motion/BottomSheet';
import { useBarcodeReceiver } from '../../components/BarcodeInput/BarcodeInputProvider';
import { useHousehold } from '../auth/useHousehold';
import { fetchItems } from '../inventory/api';
import { useItemMemory, usePlaces } from '../inventory/hooks';
import type { Item } from '../inventory/types';
import { isEditableTarget } from '../../lib/keyboardShortcuts';
import { keys } from '../../lib/queryKeys';
import { supabase } from '../../lib/supabase';
import { track } from '../../lib/track';
import { lookupProduct } from '../products/lookup';
import type { Product } from '../products/types';
import { useSettings } from '../settings/hooks';
import { isMissingScanRpc, scannedItemPayload, SCAN_RPC_UPDATE_MESSAGE, type ScannedItemInput } from './api';
import { ProductRescueForm } from './ProductRescueForm';
import {
  EMPTY_BATCH_QUEUE,
  MAX_BATCH_ROWS,
  MAX_BATCH_SCANS,
  defaultRowDetails,
  hasSelectedQuantity,
  isBatchEntryDetails,
  totalBatchScans,
  loadBatchQueue,
  reduceBatchQueue,
  saveBatchQueue,
} from './batchQueue';
import type { BatchEntryDetails, BatchQueueAction, BatchQueueState, BatchRow, BatchSaveAttempt } from './batchQueue';
import { effectiveDetails } from './scanDetails';
import { ScanEntrySheet } from './ScanEntrySheet';
import { QuickEntryPanel } from './QuickEntryPanel';
import { ScanQueueList } from './ScanQueueList';
import { playScanSound, unlockScanAudio } from './scanSound';
import { useWakeLock } from '../../lib/useWakeLock';

const BATCH_RPC_TIMEOUT_MS = 30_000;
const UNCLEAR_SAVE_ERROR = 'Svaret från databasen är oklart. Försök lägga till igen.';

type ProductEditor = { rowId: string; mode: 'photo' | 'manual' | 'rename'; owner: object };

function isValidExpiry(expiresOn: string | null, today: number): boolean {
  if (!expiresOn) return true;
  const day = Date.parse(`${expiresOn}T00:00:00Z`);
  return Math.abs(day - today) <= 3650 * 86_400_000;
}

function toScannedItem(
  row: BatchRow,
  product: Product,
  details: BatchEntryDetails & { placeId: string },
  householdId: string,
): ScannedItemInput {
  return {
    ...details,
    householdId,
    barcode: product.barcode,
    name: Array.from(product.name.trim()).slice(0, 100).join(''),
    imageUrl: product.imageUrl,
    scans: row.count,
  };
}

async function sendAttempt(attempt: BatchSaveAttempt, requestId: string) {
  // Versionen i den sparade kön avgör exakt vilket anrop som får göras.
  const scannedItems = attempt.items.map((item) => scannedItemPayload(item, requestId, attempt.rpcVersion));
  const controller = new AbortController();
  let timeout: ReturnType<typeof setTimeout> | undefined;
  try {
    const request = supabase.rpc(attempt.rpcVersion === 2 ? 'add_scanned_items_v2' : 'add_scanned_items', {
      scanned_items: scannedItems,
    });
    const deadline = new Promise<never>((_, reject) => {
      timeout = setTimeout(() => {
        reject(new Error(UNCLEAR_SAVE_ERROR));
        controller.abort();
      }, BATCH_RPC_TIMEOUT_MS);
    });
    return await Promise.race([request.abortSignal?.(controller.signal) ?? request, deadline]);
  } catch {
    throw new Error(UNCLEAR_SAVE_ERROR);
  } finally {
    clearTimeout(timeout);
  }
}

export function ScanBatchPage() {
  const queryClient = useQueryClient();
  const { householdId, loading: householdLoading, error: householdError } = useHousehold();
  const { places, loading: placesLoading, error: placesError } = usePlaces(householdId);
  // Minnet blockerar inte: tom lista medan det laddar eller vid fel
  const { memory } = useItemMemory(householdId);
  const { settings, ready: settingsReady, error: settingsError } = useSettings(householdId);
  const { register } = useBarcodeReceiver();
  const [hydratedQueue, setQueue] = useState(EMPTY_BATCH_QUEUE);
  const queueRef = useRef(hydratedQueue);
  const [started, setStarted] = useState(false);
  // En skanning kom innan Starta skanning trycktes
  const [scannedEarly, setScannedEarly] = useState(false);
  const [saving, setSaving] = useState(false);
  const [storageError, setStorageError] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [hydratedHousehold, setHydratedHousehold] = useState<string | null>(null);
  const queue = hydratedHousehold === householdId ? hydratedQueue : EMPTY_BATCH_QUEUE;
  const [blockedAttempt, setBlockedAttempt] = useState(false);
  const [waitingScansFull, setWaitingScansFull] = useState(false);
  const [productEditor, setProductEditor] = useState<ProductEditor | null>(null);
  const [productSaving, setProductSaving] = useState(false);
  const [inventory, setInventory] = useState<{ householdId: string; items: Item[] } | null>(null);
  const [detailsRowId, setDetailsRowId] = useState<string | null>(null);
  const [openRowId, setOpenRowId] = useState<string | null>(null);
  const [stickyQuickId, setStickyQuickId] = useState<string | null>(null);
  const mainRef = useRef<HTMLElement>(null);
  const footerRef = useRef<HTMLDivElement>(null);
  const controllers = useRef(new Map<string, AbortController>());
  const requestedLookups = useRef(new Set<string>());
  const productWrite = useRef<ProductEditor | null>(null);
  const requestInFlightRef = useRef(false);
  const protectedRawQueue = useRef(false);
  const persistedQueue = useRef<BatchQueueState | null>(null);
  const queueOwner = useRef<object | null>(null);
  const userChangePending = useRef(false);
  const [slotTick, setSlotTick] = useState(0);
  const wakeLock = useWakeLock(started);

  const dispatch = useCallback((action: BatchQueueAction) => {
    const next = reduceBatchQueue(queueRef.current, action);
    if (next === queueRef.current) return;
    queueRef.current = next;
    setQueue(next);
  }, []);

  const dispatchUserChange = useCallback((action: BatchQueueAction) => {
    const previous = queueRef.current;
    dispatch(action);
    if (queueRef.current !== previous) userChangePending.current = true;
  }, [dispatch]);

  const persistQueue = useCallback((id: string, state: BatchQueueState) => {
    const error = saveBatchQueue(id, state, undefined, protectedRawQueue.current);
    setStorageError(error);
    if (error) return false;
    protectedRawQueue.current = false;
    userChangePending.current = false;
    persistedQueue.current = state;
    return true;
  }, []);

  useEffect(() => {
    if (!householdId || hydratedHousehold === householdId) return;
    queueOwner.current = {};
    requestInFlightRef.current = false;
    for (const controller of controllers.current.values()) controller.abort();
    controllers.current.clear();
    requestedLookups.current.clear();
    productWrite.current = null;
    setProductSaving(false);
    setSaving(false);
    setSaveError(null);
    setStorageError(null);
    setWaitingScansFull(false);
    setStickyQuickId(null);
    setOpenRowId(null);
    setProductEditor(null);
    setDetailsRowId(null);
    const loaded = loadBatchQueue(householdId);
    dispatch({ type: 'restore', state: loaded.state });
    // Vid ett läsfel kan det fortfarande finnas äldre rader i lagringen.
    protectedRawQueue.current = Boolean(loaded.protectRaw || (loaded.error && loaded.state === EMPTY_BATCH_QUEUE));
    persistedQueue.current = null;
    userChangePending.current = false;
    setBlockedAttempt(Boolean(loaded.blockedAttempt));
    setLoadError(loaded.error);
    setHydratedHousehold(householdId);
  }, [dispatch, householdId, hydratedHousehold]);

  useEffect(() => {
    if (!householdId || hydratedHousehold !== householdId || queue !== queueRef.current
      || persistedQueue.current === queue || blockedAttempt) return;
    // Automatiska uppslag får inte skriva över en kö som saknar säkerhetskopia.
    if (protectedRawQueue.current && !userChangePending.current) return;
    persistQueue(householdId, queue);
  }, [blockedAttempt, householdId, hydratedHousehold, persistQueue, queue]);

  useEffect(() => {
    if (!householdId || hydratedHousehold !== householdId || blockedAttempt || queue.attempt) return;
    for (const [barcode, controller] of controllers.current) {
      if (!(barcode in queue.lookups)) {
        controller.abort();
        controllers.current.delete(barcode);
      }
    }
    for (const [barcode, lookup] of Object.entries(queue.lookups)) {
      if (controllers.current.size >= 3) break;
      if (lookup.status !== 'pending' || controllers.current.has(barcode)) continue;
      if (!started && !lookup.recheckHousehold && !queue.requestId && !requestedLookups.current.has(barcode)) continue;
      requestedLookups.current.delete(barcode);
      const controller = new AbortController();
      controllers.current.set(barcode, controller);
      dispatch({ type: 'start', barcode });
      void lookupProduct(barcode, { householdId, signal: controller.signal })
        .then((result) => {
          if (controller.signal.aborted) return;
          if (started && result.status === 'hit') playScanSound('hit');
          if (started && result.status === 'unknown') playScanSound('unknown');
          dispatch({ type: 'resolve', barcode, result });
        })
        .catch((reason: unknown) => {
          if (controller.signal.aborted) return;
          const message = reason instanceof Error ? reason.message : 'Uppslaget misslyckades.';
          dispatch({ type: 'fail', barcode, error: message });
        })
        .finally(() => {
          if (controllers.current.get(barcode) === controller) controllers.current.delete(barcode);
          if (!controller.signal.aborted) setSlotTick((tick) => tick + 1);
        });
    }
  }, [blockedAttempt, dispatch, householdId, hydratedHousehold, queue, started, slotTick]);

  useEffect(() => () => {
    for (const controller of controllers.current.values()) controller.abort();
    controllers.current.clear();
    queueOwner.current = null;
  }, []);

  const receiveScan = useCallback((barcode: string) => {
    if (isEditableTarget(document.activeElement)) return;
    // Säg till i stället för att tyst svälja skanningen
    if (!started) {
      setScannedEarly(true);
      return;
    }
    if (!householdId || hydratedHousehold !== householdId || blockedAttempt) return;
    const current = queueRef.current;
    if (current.requestId || requestInFlightRef.current || current.waitingScans?.length) {
      // Nya koder ställer sig sist även om väntelistan precis ska föras över.
      if ((current.waitingScans?.length ?? 0) >= MAX_BATCH_SCANS) {
        setWaitingScansFull(true);
      } else {
        dispatchUserChange({ type: 'waitForSave', barcode });
      }
      return;
    }
    dispatchUserChange({ type: 'scan', barcode });
  }, [blockedAttempt, dispatchUserChange, householdId, hydratedHousehold, started]);

  useEffect(() => register(receiveScan), [receiveScan, register]);

  useEffect(() => {
    if (!householdId || hydratedHousehold !== householdId || queue.requestId || requestInFlightRef.current
      || !queue.waitingScans?.length) return;
    dispatchUserChange({ type: 'queueWaitingScans' });
  }, [dispatchUserChange, householdId, hydratedHousehold, queue]);

  const found = useMemo(
    () => queue.rows.filter((row) => queue.lookups[row.barcode]?.status === 'found'
      && queue.lookups[row.barcode]?.product),
    [queue.lookups, queue.rows],
  );
  const foundCount = totalBatchScans(found);
  const hasFoundProducts = foundCount > 0;
  useEffect(() => {
    if (!householdId || !hasFoundProducts || saving) return;
    let active = true;
    void fetchItems(householdId)
      .then((items) => {
        if (active) setInventory({ householdId, items });
      })
      .catch(() => {
        if (active) setInventory(null);
      });
    return () => { active = false; };
  }, [hasFoundProducts, householdId, saving]);
  const now = new Date();
  const today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());

  // Skicka aldrig en vara till en godtycklig plats.
  function saveDetails(row: BatchRow, product: Product): (BatchEntryDetails & { placeId: string }) | null {
    const base = effectiveDetails(row, product, places, memory);
    const placeId = places.some((place) => place.id === base.placeId) ? base.placeId : null;
    if (!placeId) return null;
    const weightOk = base.qtyType !== 'weight'
      || (base.amount !== null && base.amount > 0 && base.amount <= 100_000 && base.unit !== null);
    const expiryOk = base.expiresOn !== null && isValidExpiry(base.expiresOn, today);
    const details: BatchEntryDetails = {
      ...base,
      placeId,
      ...(weightOk ? {} : { qtyType: 'count' as const, amount: null, unit: null }),
      ...(expiryOk ? {} : { expiresOn: null, dateKind: undefined }),
    };
    return isBatchEntryDetails(details) ? { ...details, placeId } : null;
  }

  // Fullt ifylld rad (styr snabbifyllningspanelen och "klar"-märkningen).
  function isReady(row: BatchRow) {
    const product = queue.lookups[row.barcode]?.product;
    if (!product || row.quick !== 'done' || !hasSelectedQuantity(row)
      || !product.name.trim() || product.barcode !== row.barcode || !/^\d{8,14}$/.test(product.barcode)
      || !Number.isSafeInteger(row.count) || row.count < 1 || row.count > MAX_BATCH_SCANS) return false;
    const details = effectiveDetails(row, product, places, memory);
    return isBatchEntryDetails(details)
      && places.some((place) => place.id === details.placeId)
      && (details.category !== 'other' || !(row.quickCategoryMissing ?? !row.details?.category))
      && (details.qtyType !== 'weight' || (details.amount !== null && details.amount <= 100_000))
      && isValidExpiry(details.expiresOn, today);
  }

  // Går att skicka även om inte allt är ifyllt.
  function isSendable(row: BatchRow) {
    const product = queue.lookups[row.barcode]?.product;
    if (!product || !product.name.trim() || product.barcode !== row.barcode || !/^\d{8,14}$/.test(product.barcode)
      || !Number.isSafeInteger(row.count) || row.count < 1 || row.count > MAX_BATCH_SCANS) return false;
    return saveDetails(row, product) !== null;
  }

  const readyRows = found.filter(isReady);
  const readyRowIds = new Set(readyRows.map((row) => row.id));
  // Skicka de klara raderna i köordning. Resten ligger kvar till nästa batch.
  const rowsToSave: BatchRow[] = [];
  let readyCount = 0;
  const sendableRows = found.filter(isSendable);
  for (const row of sendableRows) {
    if (rowsToSave.length === MAX_BATCH_ROWS || readyCount + row.count > MAX_BATCH_SCANS) break;
    rowsToSave.push(row);
    readyCount += row.count;
  }
  const waitingScanCount = queue.waitingScans?.length ?? 0;
  const locked = Boolean(queue.requestId) || saving || blockedAttempt;
  const legacyLock = Boolean(queue.requestId && !queue.attempt && !blockedAttempt);

  function canOpenQuickRow(row: BatchRow) {
    const status = queue.lookups[row.barcode]?.status;
    return status !== 'unknown' && status !== 'error';
  }

  const quickCandidates = queue.rows.filter((row) => !readyRowIds.has(row.id) && !row.quickDeferred && canOpenQuickRow(row));
  const activeQuickRow = queue.rows.find((row) => row.id === stickyQuickId && canOpenQuickRow(row))
    ?? quickCandidates[0];
  const activeQuickId = activeQuickRow?.id ?? null;
  useEffect(() => {
    setStickyQuickId(activeQuickId);
  }, [activeQuickId]);

  const activeQuickProduct = activeQuickRow ? queue.lookups[activeQuickRow.barcode]?.product : undefined;
  const quickDetails = activeQuickRow && activeQuickProduct
    ? effectiveDetails(activeQuickRow, activeQuickProduct, places, memory)
    : undefined;
  const quickWaiting = queue.rows.filter((row) => !readyRowIds.has(row.id) && row.id !== activeQuickId
    && canOpenQuickRow(row)).length;
  const queueScans = totalBatchScans(queue.rows);
  const activeCount = Object.values(queue.lookups).filter(
    (lookup) => lookup.status === 'pending' || lookup.status === 'loading',
  ).length;
  const detailsEntry = detailsRowId
    ? queue.rows.find((row) => row.id === detailsRowId && queue.lookups[row.barcode]?.status === 'found')
    : undefined;
  const detailsProduct = detailsEntry ? queue.lookups[detailsEntry.barcode]?.product : undefined;
  const productEditorRow = productEditor?.owner === queueOwner.current
    ? queue.rows.find((row) => row.id === productEditor?.rowId)
    : undefined;
  const editedProduct = productEditorRow && queue.lookups[productEditorRow.barcode]?.product;
  const inlineRow = queue.rows.find((row) => row.id === openRowId && !canOpenQuickRow(row));
  const quickPanelRow = inlineRow || productEditorRow || detailsEntry ? undefined : activeQuickRow;
  const quickPanelRowId = quickPanelRow?.id ?? null;
  const quickPanelHasProduct = Boolean(quickPanelRow && activeQuickProduct);

  useLayoutEffect(() => {
    const footer = footerRef.current;
    const main = mainRef.current;
    if (!footer || !main) return;
    // Reservera plats för sidfoten innan den aktiva raden rullas fram.
    const updateFooterHeight = () => {
      main.style.setProperty('--scan-footer-height', `${footer.offsetHeight}px`);
    };
    updateFooterHeight();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(updateFooterHeight);
    observer.observe(footer);
    return () => observer.disconnect();
  }, [quickPanelRowId, quickPanelHasProduct]);

  const canSend = Boolean(householdId && hydratedHousehold === householdId && !saving && !blockedAttempt
    && !productEditorRow && !productSaving && !detailsEntry && (queue.attempt || (!placesLoading && rowsToSave.length)));

  function retryLookup(barcode: string) {
    const current = queueRef.current;
    const status = current.lookups[barcode]?.status;
    if (locked || productWrite.current || requestInFlightRef.current
      || (status !== 'unknown' && status !== 'error')) return;
    requestedLookups.current.add(barcode);
    dispatchUserChange({
      type: 'restore',
      state: { ...current, lookups: { ...current.lookups, [barcode]: { status: 'pending' } } },
    });
  }

  function openProductEditor(row: BatchRow, mode: ProductEditor['mode']) {
    const owner = queueOwner.current;
    if (!owner || locked || productWrite.current || requestInFlightRef.current) return;
    setOpenRowId(null);
    setProductEditor({ rowId: row.id, mode, owner });
  }

  function advanceQuickRow(id: string) {
    const remaining = quickCandidates.filter((row) => row.id !== id);
    const currentIndex = queue.rows.findIndex((row) => row.id === id);
    const laterIds = new Set(queue.rows.slice(currentIndex + 1).map((row) => row.id));
    const next = remaining.find((row) => laterIds.has(row.id)) ?? remaining[0];
    setStickyQuickId(next?.id ?? null);
  }

  function completeQuickRow(id: string, details: BatchEntryDetails) {
    if (!isValidExpiry(details.expiresOn, today)) {
      setSaveError('Datumet är för långt bak eller fram. Ändra datumet på raden.');
      return;
    }
    if (details.qtyType === 'weight' && details.amount !== null && details.amount > 100_000) {
      setSaveError('Mängden får vara högst 100 000 g eller ml.');
      return;
    }
    setSaveError(null);
    const previous = queueRef.current;
    dispatchUserChange({ type: 'quickComplete', id, details });
    if (queueRef.current !== previous) advanceQuickRow(id);
  }

  function deferQuickRow(id: string) {
    dispatchUserChange({ type: 'quickDefer', id });
    advanceQuickRow(id);
  }

  function openQueueRow(id: string | null) {
    const row = queue.rows.find((candidate) => candidate.id === id);
    if (row && canOpenQuickRow(row)) {
      setStickyQuickId(row.id);
      setOpenRowId(null);
    } else {
      setOpenRowId(id);
    }
  }

  function changeAdditionalDetails(id: string, details: BatchEntryDetails, inline = false) {
    const row = queue.rows.find((candidate) => candidate.id === id);
    if (!row) return;
    if (row.quick === 'done' && hasSelectedQuantity(row) && !row.quickCategoryMissing) {
      dispatchUserChange({ type: 'setDetails', id, details });
      return;
    }

    const product = queue.lookups[row.barcode]?.product;
    const previous = product ? effectiveDetails(row, product, places, memory) : row.details ?? defaultRowDetails(row);
    const quantityChanged = (inline && previous.qtyType !== details.qtyType)
      || (details.qtyType === 'count' && previous.count !== details.count)
      || (details.qtyType === 'level' && previous.level !== details.level)
      || (details.qtyType === 'weight' && previous.amount !== details.amount);
    dispatchUserChange({
      type: 'quickEditDetails',
      id,
      details,
      quantitySelected: (inline || previous.qtyType === details.qtyType)
        && (quantityChanged || hasSelectedQuantity(row)),
      categoryMissing: previous.category === details.category && details.category === 'other'
        && (row.quickCategoryMissing ?? !row.details?.category),
    });
  }

  async function startScanning() {
    setSaveError(null);
    try {
      await unlockScanAudio();
    } catch (reason) {
      setSaveError(reason instanceof Error ? reason.message : 'Ljudet kunde inte aktiveras.');
    }
    setStarted(true);
  }

  function clearAttempt(id: string, ids: string[] = []) {
    const current = queueRef.current;
    const unlocked = reduceBatchQueue(current, { type: 'setRequestId', requestId: null });
    const remaining = ids.length ? reduceBatchQueue(unlocked, { type: 'removeMany', ids }) : unlocked;
    // Behåll låset om det inte går att spara att försöket har avslutats.
    if (persistQueue(id, remaining)) dispatch({ type: 'restore', state: remaining });
  }

  function removeLegacyLock() {
    if (!householdId || hydratedHousehold !== householdId || !legacyLock
      || requestInFlightRef.current || queue !== queueRef.current) return;
    if (!window.confirm('Ta bort låset och behåll alla skanningar i kön? Kontrollera lagret före nästa sändning.')) return;
    setSaveError(null);
    clearAttempt(householdId);
  }

  async function addAll() {
    if (!householdId || !canSend || requestInFlightRef.current || productWrite.current || queue !== queueRef.current) return;
    if (legacyLock && !window.confirm(
      'Skicka de klara raderna med ett nytt id? Om varorna redan sparades kan de läggas till dubbelt.',
    )) return;
    requestInFlightRef.current = true;
    setSaving(true);
    setSaveError(null);
    const owner = queueOwner.current;
    let attempt = queue.attempt;

    try {
      const requestId = queue.attempt && queue.requestId ? queue.requestId : crypto.randomUUID();
      if (!attempt) {
        const items = rowsToSave.map((row) => {
          const product = queue.lookups[row.barcode].product!;
          const details = saveDetails(row, product);
          if (!details || !product.name.trim()) {
            throw new Error('En rad saknar uppgifter som behövs för att kunna skickas.');
          }
          return toScannedItem(row, product, details, householdId);
        });
        attempt = { rpcVersion: 2, rowIds: rowsToSave.map((row) => row.id), items };
      }
      const pendingQueue = reduceBatchQueue(queue, {
        type: 'setRequestId', requestId, attempt, readyOnly: queue.attempt ? queue.requestReadyOnly : true,
      });
      if (!persistQueue(householdId, pendingQueue)) return;
      dispatch({ type: 'restore', state: pendingQueue });

      const result = await sendAttempt(attempt, requestId);
      if (queueOwner.current !== owner) return;
      if (!queue.attempt && isMissingScanRpc(result.error?.code)) {
        clearAttempt(householdId);
        throw new Error(SCAN_RPC_UPDATE_MESSAGE);
      }

      if (result.error) {
        const rejected = result.status >= 400 && result.status < 500
          && result.status !== 408 && result.status !== 499;
        if (rejected) clearAttempt(householdId);
        throw new Error(rejected
          ? result.error.message || 'Databasen avvisade tilläggsförsöket.'
          : UNCLEAR_SAVE_ERROR);
      }

      track('item_added', 'scan', { rows: attempt.rowIds.length });
      clearAttempt(householdId, attempt.rowIds);
      void queryClient.invalidateQueries({ queryKey: keys.items(householdId) });
      void queryClient.invalidateQueries({ queryKey: keys.itemMemory(householdId) });
    } catch (reason) {
      if (queueOwner.current === owner) {
        setSaveError(reason instanceof Error ? reason.message : 'Varorna kunde inte läggas till.');
      }
    } finally {
      if (queueOwner.current === owner) {
        requestInFlightRef.current = false;
        setSaving(false);
      }
    }
  }

  function completeProductEdit(editor: ProductEditor, product: Product) {
    if (queueOwner.current !== editor.owner || product.householdId !== householdId
      || queueRef.current.requestId || requestInFlightRef.current) return;
    // Alla olåsta rader med samma kod delar träffen. Avbryt ett eventuellt sent uppslag.
    controllers.current.get(product.barcode)?.abort();
    controllers.current.delete(product.barcode);
    requestedLookups.current.delete(product.barcode);
    dispatchUserChange({ type: 'rescue', barcode: product.barcode, product });
    setProductEditor((current) => current === editor ? null : current);
  }

  return (
    <main
      ref={mainRef}
      id="main-content"
      tabIndex={-1}
      className="mx-auto min-h-screen max-w-5xl px-6 pb-[var(--scan-footer-height,var(--space-6))] pt-8 outline-none md:px-8"
    >
      <header className="mb-6 flex flex-wrap items-start justify-between gap-2 md:flex-nowrap md:gap-4">
        <div className="min-w-0 flex-1 basis-56">
          <Link className="sk-text-link" to="/lager">Till lagret</Link>
          <h1 className="sk-title-1 mt-2">Batchskanning</h1>
          <p className="sk-small">Skanna flera varor och lägg till dem samtidigt.</p>
          <p className="sk-small mt-1">
            När skannern är ansluten visas inte skärmtangentbordet. Tryck på tangentbordsknappen i nedre hörnet för att få fram det.
          </p>
        </div>
        <Button className="min-h-14 min-w-12 shrink-0 whitespace-nowrap" onClick={() => void startScanning()} disabled={started || householdLoading || !householdId}>
          {started ? 'Skanning startad' : 'Starta skanning'}
        </Button>
      </header>

      {!started && scannedEarly && (
        <p className="mb-4 rounded-lg bg-status-expired-bg p-4 text-status-expired" role="status">
          Tryck på Starta skanning först och skanna sedan varan igen.
        </p>
      )}

      {(householdError || placesError || settingsError || loadError) && (
        <p className="mb-4 rounded-lg bg-status-expired-bg p-4 text-status-expired" role="alert">
          {householdError || placesError || settingsError || loadError}
        </p>
      )}
      {storageError && (
        <div className="mb-4 rounded-lg bg-status-expired-bg p-4 text-status-expired">
          <p role="alert">{storageError} Skanningskön är inte säkrad på den här enheten.</p>
          <Button
            variant="secondary"
            className="min-h-14"
            disabled={saving || blockedAttempt || !householdId || hydratedHousehold !== householdId}
            onClick={() => householdId && persistQueue(householdId, queueRef.current)}
          >
            Försök spara kön igen
          </Button>
        </div>
      )}
      {saveError && (
        <p className="mb-4 rounded-lg bg-status-expired-bg p-4 text-status-expired" role="alert">
          {saveError}
        </p>
      )}
      {(started || queue.requestId) && (
        <p className="mb-4 sk-small" role="status">
          {queue.requestId
            ? 'Kön är låst tills tilläggsförsöket slutförts.'
            : wakeLock.active ? 'Skärmen hålls vaken.' : 'Skanningen är igång.'}
          {(!queue.requestId || legacyLock) && activeCount > 0 ? ` Slår upp ${activeCount} streckkoder.` : ''}
        </p>
      )}
      {legacyLock && (
        <p className="mb-4 sk-small" role="status">
          Det äldre tilläggsförsökets innehåll saknas. Kontrollera lagret innan du skickar klara rader med ett nytt id.
          Ta bort låset om du vill redigera kön först. Alla skanningar ligger kvar när låset tas bort.
        </p>
      )}
      {waitingScanCount > 0 && (
        <p className="mb-4 sk-small" role="status">
          {queue.requestId
            ? `${waitingScanCount} skanningar väntar medan kön sparas`
            : `${waitingScanCount} skanningar väntar på plats i kön`}
        </p>
      )}
      {waitingScansFull && waitingScanCount >= MAX_BATCH_SCANS && (
        <p className="mb-4 rounded-lg bg-status-expired-bg p-4 text-status-expired" role="alert">
          Väntelistan är full. Den senaste skanningen kunde inte köas.
        </p>
      )}
      {queueScans >= MAX_BATCH_SCANS && (
        <p className="mb-4 rounded-lg bg-status-expired-bg p-4 text-status-expired" role="alert">
          Kön är full ({MAX_BATCH_SCANS} skanningar). Spara innan du skannar fler.
        </p>
      )}
      {queueScans < MAX_BATCH_SCANS && queue.rows.length >= 180 && (
        <p className="mb-4 rounded-lg bg-status-expired-bg p-4 text-status-expired" role="alert">
          {queue.rows.length >= MAX_BATCH_ROWS
            ? 'Kön är full (200 rader). Spara innan du skannar fler.'
            : `${queue.rows.length} av ${MAX_BATCH_ROWS} rader. Spara kön innan du skannar fler.`}
        </p>
      )}

      <ScanQueueList
        rows={queue.rows}
        lookups={queue.lookups}
        places={places}
        memory={memory}
        preferences={settings}
        settingsReady={settingsReady}
        settingsError={settingsError}
        openRowId={inlineRow?.id ?? null}
        quickPanelRowId={quickPanelRowId}
        readyRowIds={readyRowIds}
        disabled={locked}
        saving={saving}
        canRescue={Boolean(householdId)}
        inventoryItems={inventory && inventory.householdId === householdId ? inventory.items : undefined}
        onOpenRow={openQueueRow}
        onRemove={(id) => dispatchUserChange({ type: 'remove', id })}
        onChangeDetails={(id, details) => changeAdditionalDetails(id, details, true)}
        onRetryLookup={retryLookup}
        onManual={(row) => openProductEditor(row, 'manual')}
        onRename={(row) => openProductEditor(row, 'rename')}
        onMore={(row, status) => {
          setOpenRowId(null);
          if (status === 'found') setDetailsRowId(row.id);
          if (status === 'unknown' || status === 'error') openProductEditor(row, 'photo');
        }}
      />

      {!locked && productEditor && productEditorRow && householdId && (
        <BottomSheet
          key={productEditorRow.id}
          label={productEditor.mode === 'rename' ? 'Ändra namn' : 'Rädda okänd vara'}
          onClose={() => setProductEditor((current) => current === productEditor ? null : current)}
        >
          {(close) => (
            <ProductRescueForm
              barcode={productEditorRow.barcode}
              householdId={householdId}
              mode={productEditor.mode}
              product={productEditor.mode === 'rename' ? editedProduct : undefined}
              initialCategory={productEditorRow.details?.category}
              onSaved={(product) => completeProductEdit(productEditor, product)}
              onCancel={close}
              onSavingChange={(pending) => {
                if (queueOwner.current !== productEditor.owner) return;
                productWrite.current = pending ? productEditor : null;
                setProductSaving(pending);
              }}
            />
          )}
        </BottomSheet>
      )}
      {!locked && detailsEntry && detailsProduct && (
        <ScanEntrySheet
          key={detailsEntry.id}
          product={detailsProduct}
          details={effectiveDetails(detailsEntry, detailsProduct, places, memory)}
          places={places}
          onSave={(details) => changeAdditionalDetails(detailsEntry.id, details)}
          onClose={() => setDetailsRowId(null)}
        />
      )}

      <div ref={footerRef} className="fixed inset-x-0 bottom-0 z-20 border-t border-border bg-bg px-6 py-2 md:px-8">
        <div className="mx-auto flex max-w-5xl flex-col gap-1">
          {quickPanelRow && (
            <div className="max-h-[45dvh] overflow-y-auto">
              <QuickEntryPanel
                row={quickPanelRow}
                product={activeQuickProduct}
                details={quickDetails}
                places={places}
                waiting={quickWaiting}
                disabled={locked}
                quantitySelected={hasSelectedQuantity(quickPanelRow)}
                missingPlace={!places.some((place) => place.id === quickDetails?.placeId)}
                missingCategory={quickDetails?.category === 'other'
                  && (quickPanelRow.quickCategoryMissing ?? !quickPanelRow.details?.category)}
                onMore={activeQuickProduct ? () => setDetailsRowId(quickPanelRow.id) : undefined}
                onChange={(id, details, quantitySelected, categoryMissing) => dispatchUserChange({
                  type: 'quickEditDetails',
                  id,
                  details,
                  quantitySelected,
                  categoryMissing,
                })}
                onComplete={completeQuickRow}
                onLater={deferQuickRow}
              />
            </div>
          )}
          {!queue.attempt && rowsToSave.length < sendableRows.length && (
            <p className="m-0 sk-small" role="status">
              Högst {MAX_BATCH_ROWS} rader och {MAX_BATCH_SCANS} skanningar per batch. Övriga rader blir kvar i kön.
            </p>
          )}
          <div className="flex items-center justify-between gap-4">
            <span className="font-medium">Hittade varor: {foundCount}</span>
            <div className="flex flex-wrap justify-end gap-2">
              {legacyLock && (
                <Button
                  variant="secondary"
                  className="min-h-14"
                  disabled={saving || hydratedHousehold !== householdId}
                  onClick={removeLegacyLock}
                >
                  Ta bort låset
                </Button>
              )}
              <Button className="min-h-14 min-w-12" disabled={!canSend} onClick={() => void addAll()}>
                {saving
                  ? 'Lägger till…'
                  : legacyLock
                    ? 'Skicka igen med nytt id'
                    : queue.requestId
                      ? 'Försök lägga till igen'
                      : rowsToSave.length > 0 && rowsToSave.length === queue.rows.length
                        ? 'Lägg till alla'
                        : `Lägg till ${readyCount} ${readyCount === 1 ? 'klar' : 'klara'}`}
              </Button>
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}
