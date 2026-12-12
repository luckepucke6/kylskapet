import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { Button } from '../../components/Button';
import { BottomSheet } from '../../components/Motion/BottomSheet';
import { useBarcodeReceiver } from '../../components/BarcodeInput/BarcodeInputProvider';
import { useHousehold } from '../auth/useHousehold';
import { usePlaces } from '../inventory/hooks';
import { keys } from '../../lib/queryKeys';
import { lookupProduct } from '../products/lookup';
import type { Product } from '../products/types';
import { useSettings } from '../settings/hooks';
import { addScannedItems, isScannedItemsNetworkError } from './api';
import { ProductRescueForm } from './ProductRescueForm';
import {
  EMPTY_BATCH_QUEUE,
  MAX_BATCH_ROWS,
  loadBatchQueue,
  reduceBatchQueue,
  saveBatchQueue,
} from './batchQueue';
import { effectiveDetails } from './scanDetails';
import { ScanEntrySheet } from './ScanEntrySheet';
import { QuickEntryPanel } from './QuickEntryPanel';
import { ScanQueueList } from './ScanQueueList';
import { playScanSound, unlockScanAudio } from './scanSound';
import { useWakeLock } from '../../lib/useWakeLock';

export function ScanBatchPage() {
  const queryClient = useQueryClient();
  const { householdId, loading: householdLoading, error: householdError } = useHousehold();
  const { places, loading: placesLoading, error: placesError } = usePlaces(householdId);
  const { settings, ready: settingsReady, error: settingsError } = useSettings(householdId);
  const { register } = useBarcodeReceiver();
  const [queue, dispatch] = useReducer(reduceBatchQueue, EMPTY_BATCH_QUEUE);
  const [started, setStarted] = useState(false);
  const [saving, setSaving] = useState(false);
  const [storageError, setStorageError] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [hydratedHousehold, setHydratedHousehold] = useState<string | null>(null);
  const [scanPausedMessage, setScanPausedMessage] = useState(false);
  const [rescueBarcode, setRescueBarcode] = useState<string | null>(null);
  const [detailsRowId, setDetailsRowId] = useState<string | null>(null);
  const [openRowId, setOpenRowId] = useState<string | null>(null);
  const controllers = useRef(new Map<string, AbortController>());
  const scanMessageTimer = useRef<number | null>(null);
  const protectedRawQueue = useRef<{ householdId: string; state: typeof queue } | null>(null);
  const userChangePending = useRef(false);
  const [slotTick, setSlotTick] = useState(0);
  const wakeLock = useWakeLock(started);

  useEffect(() => {
    if (!householdId || hydratedHousehold === householdId) return;
    const loaded = loadBatchQueue(householdId);
    dispatch({ type: 'restore', state: loaded.state });
    protectedRawQueue.current = loaded.protectRaw
      ? { householdId, state: loaded.state }
      : null;
    setLoadError(loaded.error);
    setHydratedHousehold(householdId);
  }, [householdId, hydratedHousehold]);

  useEffect(() => {
    if (!householdId || hydratedHousehold !== householdId) return;
    const protectedQueue = protectedRawQueue.current;
    if (protectedQueue?.householdId === householdId) {
      if (queue === protectedQueue.state) return;
      // Lookup progress must not release protection for an unbacked raw value.
      if (!userChangePending.current) return;
      protectedRawQueue.current = null;
    }
    userChangePending.current = false;
    setStorageError(saveBatchQueue(householdId, queue));
  }, [householdId, hydratedHousehold, queue]);

  function dispatchUserChange(action: Parameters<typeof dispatch>[0]) {
    if (reduceBatchQueue(queue, action) !== queue) userChangePending.current = true;
    dispatch(action);
  }

  useEffect(() => {
    if (!started || !householdId || hydratedHousehold !== householdId || queue.requestId) return;
    for (const [barcode, controller] of controllers.current) {
      if (!(barcode in queue.lookups)) {
        controller.abort();
        controllers.current.delete(barcode);
      }
    }
    for (const [barcode, lookup] of Object.entries(queue.lookups)) {
      if (controllers.current.size >= 3) break;
      if (lookup.status !== 'pending' || controllers.current.has(barcode)) continue;
      const controller = new AbortController();
      controllers.current.set(barcode, controller);
      dispatch({ type: 'start', barcode });
      void lookupProduct(barcode, { householdId, signal: controller.signal })
        .then((result) => {
          if (controller.signal.aborted) return;
          if (result.status === 'hit') playScanSound('hit');
          if (result.status === 'unknown') playScanSound('unknown');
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
  }, [householdId, hydratedHousehold, queue, started, slotTick]);

  useEffect(() => () => {
    for (const controller of controllers.current.values()) controller.abort();
    controllers.current.clear();
    if (scanMessageTimer.current !== null) window.clearTimeout(scanMessageTimer.current);
  }, []);

  const receiveScan = useCallback((barcode: string) => {
    if (!started) return;
    if (queue.requestId) {
      setScanPausedMessage(true);
      if (scanMessageTimer.current !== null) window.clearTimeout(scanMessageTimer.current);
      scanMessageTimer.current = window.setTimeout(() => {
        setScanPausedMessage(false);
        scanMessageTimer.current = null;
      }, 2500);
      return;
    }
    dispatchUserChange({ type: 'scan', barcode });
  }, [queue.requestId, started]);

  useEffect(() => register(receiveScan), [receiveScan, register]);

  const found = useMemo(
    () => queue.rows.filter((row) => queue.lookups[row.barcode]?.status === 'found'
      && queue.lookups[row.barcode]?.product),
    [queue.lookups, queue.rows],
  );
  const foundCount = found.reduce((sum, row) => sum + row.count, 0);
  const [stickyQuickId, setStickyQuickId] = useState<string | null>(null);
  const activeQuickRow = found.find((row) => row.id === stickyQuickId && row.quick !== 'done')
    ?? found.find((row) => row.quick !== 'done');
  useEffect(() => {
    setStickyQuickId(activeQuickRow?.id ?? null);
  }, [activeQuickRow?.id]);
  const activeQuickProduct = activeQuickRow
    ? queue.lookups[activeQuickRow.barcode]?.product
    : undefined;
  const quickWaiting = found.filter((row) => row.quick !== 'done').length - (activeQuickRow ? 1 : 0);
  const activeCount = Object.values(queue.lookups).filter(
    (lookup) => lookup.status === 'pending' || lookup.status === 'loading',
  ).length;
  const detailsEntry = detailsRowId
    ? queue.rows.find((row) => row.id === detailsRowId && queue.lookups[row.barcode]?.status === 'found')
    : undefined;
  const detailsProduct = detailsEntry ? queue.lookups[detailsEntry.barcode]?.product : undefined;
  async function startScanning() {
    setSaveError(null);
    try {
      await unlockScanAudio();
    } catch (reason) {
      setSaveError(reason instanceof Error ? reason.message : 'Ljudet kunde inte aktiveras.');
    }
    setStarted(true);
  }

  async function addAll() {
    if (!householdId || saving || !found.length) return;
    setSaving(true);
    setSaveError(null);
    let requestId: string | null = null;
    try {
      const items = found.map((row) => {
        const product = queue.lookups[row.barcode]?.product;
        if (!product) throw new Error('Produkten saknas i uppslaget.');
        const details = effectiveDetails(row, product, places);
        const place = places.find((candidate) => candidate.id === details.placeId);
        if (!place) throw new Error('Skafferiplatsen saknas. Skapa en plats innan du lägger till varor.');
        const name = Array.from(product.name.trim()).slice(0, 100).join('');
        if (!name) throw new Error('Produktnamnet saknas.');
        if (!/^\d{8,14}$/.test(product.barcode)) throw new Error('Produktens streckkod är ogiltig.');
        if (details.expiresOn) {
          const day = new Date(`${details.expiresOn}T00:00:00`).getTime();
          const today = new Date().setHours(0, 0, 0, 0);
          const dayMs = 86_400_000;
          if (Number.isNaN(day) || day < today - 3650 * dayMs || day > today + 3650 * dayMs) {
            throw new Error(`Bäst före för ${name} (${details.expiresOn}) är för långt bak eller fram. Ändra datumet på raden.`);
          }
        }
        if (details.qtyType === 'weight' && (!details.amount || !details.unit)) {
          throw new Error(`Mängd saknas för ${name}. Fyll i mängden på raden.`);
        }
        return {
          householdId,
          barcode: product.barcode,
          placeId: place.id,
          name,
          category: details.category,
          imageUrl: product.imageUrl,
          scans: row.count,
          qtyType: details.qtyType,
          count: details.count,
          level: details.level,
          amount: details.amount,
          unit: details.unit,
          expiresOn: details.expiresOn,
        };
      });
      const totalScans = items.reduce((sum, item) => sum + item.scans, 0);
      if (items.length > MAX_BATCH_ROWS) throw new Error('En batch kan innehålla högst 200 rader.');
      if (totalScans > 1000) throw new Error('En batch kan innehålla högst 1000 varor.');

      requestId = queue.requestId ?? crypto.randomUUID();
      const pendingQueue = { ...queue, requestId };
      setStorageError(saveBatchQueue(householdId, pendingQueue));
      dispatch({ type: 'setRequestId', requestId });
      try {
        await addScannedItems(items, requestId);
      } catch (reason) {
        if (!isScannedItemsNetworkError(reason)) {
          dispatch({ type: 'setRequestId', requestId: null });
          setStorageError(saveBatchQueue(householdId, { rows: queue.rows, lookups: queue.lookups }));
        }
        throw reason;
      }
      await queryClient.invalidateQueries({ queryKey: keys.items(householdId) });
      dispatch({ type: 'setRequestId', requestId: null });
      userChangePending.current = true;
      dispatch({ type: 'removeMany', ids: found.map((row) => row.id) });
    } catch (reason) {
      if (requestId === null && queue.requestId) {
        dispatch({ type: 'setRequestId', requestId: null });
        setStorageError(saveBatchQueue(householdId, { rows: queue.rows, lookups: queue.lookups }));
      }
      setSaveError(reason instanceof Error ? reason.message : 'Varorna kunde inte läggas till.');
    } finally {
      setSaving(false);
    }
  }

  function completeRescue(product: Product) {
    dispatchUserChange({ type: 'rescue', barcode: product.barcode, product });
    setRescueBarcode(null);
  }

  return (
    <main
      id="main-content"
      tabIndex={-1}
      className="mx-auto min-h-screen max-w-5xl px-5 pb-64 pt-8 outline-none md:px-8"
    >
      <header className="mb-6 flex items-start justify-between gap-4">
        <div>
          <Link className="sk-text-link" to="/lager">Till lagret</Link>
          <h1 className="sk-title-1 mt-2">Batchskanning</h1>
          <p className="sk-small">Skanna flera varor och lägg till dem samtidigt.</p>
          <p className="sk-small mt-1">
            När skannern är ansluten visas inte skärmtangentbordet. Tryck på tangentbordsknappen i nedre hörnet för att få fram det.
          </p>
        </div>
        <Button onClick={() => void startScanning()} disabled={started || householdLoading || !householdId}>
          {started ? 'Skanning startad' : 'Starta skanning'}
        </Button>
      </header>

      {(householdError || placesError || settingsError || loadError || storageError || saveError) && (
        <p className="mb-4 rounded-lg bg-status-expired-bg p-4 text-status-expired" role="alert">
          {householdError || placesError || settingsError || loadError || storageError || saveError}
        </p>
      )}
      {started && (
        <p className="mb-4 sk-small" role="status">
          {queue.requestId
            ? 'Skanningen är pausad tills tilläggsförsöket slutförts.'
            : wakeLock.active ? 'Skärmen hålls vaken.' : 'Skanningen är igång.'}
          {!queue.requestId && activeCount > 0 ? ` Slår upp ${activeCount} streckkoder.` : ''}
        </p>
      )}
      {scanPausedMessage && (
        <p className="mb-4 sk-small" role="status">Sparar – skanna igen om en stund.</p>
      )}
      {queue.rows.length >= 180 && (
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
        preferences={settings}
        settingsReady={settingsReady}
        settingsError={settingsError}
        openRowId={openRowId}
        disabled={Boolean(queue.requestId)}
        saving={saving}
        canRescue={Boolean(householdId)}
        onOpenRow={setOpenRowId}
        onRemove={(id) => dispatchUserChange({ type: 'remove', id })}
        onChangeDetails={(id, details) => dispatchUserChange({ type: 'setDetails', id, details })}
        onMore={(row, status) => {
          setOpenRowId(null);
          if (status === 'found') setDetailsRowId(row.id);
          if (status === 'unknown' || status === 'error') setRescueBarcode(row.barcode);
        }}
      />

      {rescueBarcode && householdId && (
        <BottomSheet label="Rädda okänd vara" onClose={() => setRescueBarcode(null)}>
          {(close) => (
            <ProductRescueForm
              barcode={rescueBarcode}
              householdId={householdId}
              places={places}
              onSaved={completeRescue}
              onCancel={close}
            />
          )}
        </BottomSheet>
      )}
      {detailsEntry && detailsProduct && (
        <ScanEntrySheet
          key={detailsEntry.id}
          product={detailsProduct}
          details={effectiveDetails(detailsEntry, detailsProduct, places)}
          places={places}
          onSave={(details) => dispatch({ type: 'setDetails', id: detailsEntry.id, details })}
          onClose={() => setDetailsRowId(null)}
        />
      )}

      <div className="fixed inset-x-0 bottom-0 z-20 border-t border-border bg-bg px-5 py-3">
        <div className="mx-auto flex max-w-5xl flex-col gap-2 md:px-3">
          {activeQuickRow && activeQuickProduct && (
            <QuickEntryPanel
              row={activeQuickRow}
              product={activeQuickProduct}
              waiting={quickWaiting}
              disabled={Boolean(queue.requestId) || saving}
              onLevel={(id, choice) => dispatchUserChange({ type: 'quickLevel', id, choice })}
              onExpiry={(id, date) => dispatchUserChange({ type: 'quickExpiry', id, date })}
              onSkipExpiry={(id) => dispatchUserChange({ type: 'quickSkipExpiry', id })}
            />
          )}
          <div className="flex items-center justify-between gap-4">
            <span className="font-bold">Hittade varor: {foundCount}</span>
            <Button disabled={!found.length || saving || placesLoading || activeCount > 0} onClick={() => void addAll()}>
              {saving ? 'Lägger till…' : activeCount ? 'Väntar på uppslag…' : `Lägg till alla (${foundCount})`}
            </Button>
          </div>
        </div>
      </div>
    </main>
  );
}
