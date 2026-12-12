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
import { checkProduct } from '../shopping/preferences';
import { PreferenceFeedback } from '../shopping/PreferenceFeedback';
import { useSettings } from '../settings/hooks';
import { addScannedItems, isScannedItemsNetworkError } from './api';
import { ProductRescueForm } from './ProductRescueForm';
import { Icon } from '../../icons';
import {
  EMPTY_BATCH_QUEUE,
  loadBatchQueue,
  reduceBatchQueue,
  saveBatchQueue,
} from './batchQueue';
import { effectiveDetails, detailsSummary } from './scanDetails';
import { ScanEntrySheet } from './ScanEntrySheet';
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
  const [saveError, setSaveError] = useState<string | null>(null);
  const [hydratedHousehold, setHydratedHousehold] = useState<string | null>(null);
  const [scanPausedMessage, setScanPausedMessage] = useState(false);
  const [rescueBarcode, setRescueBarcode] = useState<string | null>(null);
  const [detailsBarcode, setDetailsBarcode] = useState<string | null>(null);
  const controllers = useRef(new Map<string, AbortController>());
  const scanMessageTimer = useRef<number | null>(null);
  const [slotTick, setSlotTick] = useState(0);
  const wakeLock = useWakeLock(started);

  useEffect(() => {
    if (!householdId || hydratedHousehold === householdId) return;
    const loaded = loadBatchQueue(householdId);
    dispatch({ type: 'restore', state: loaded.state });
    setStorageError(loaded.error);
    setHydratedHousehold(householdId);
  }, [householdId, hydratedHousehold]);

  useEffect(() => {
    if (!householdId || hydratedHousehold !== householdId) return;
    setStorageError(saveBatchQueue(householdId, queue));
  }, [householdId, hydratedHousehold, queue]);

  useEffect(() => {
    if (!started || !householdId || hydratedHousehold !== householdId || queue.requestId) return;
    for (const entry of queue.entries) {
      if (controllers.current.size >= 3) break;
      if (entry.status !== 'queued' || controllers.current.has(entry.barcode)) continue;
      const controller = new AbortController();
      controllers.current.set(entry.barcode, controller);
      dispatch({ type: 'start', barcode: entry.barcode });
      void lookupProduct(entry.barcode, { householdId, signal: controller.signal })
        .then((result) => {
          if (controller.signal.aborted) return;
          if (result.status === 'hit') playScanSound('hit');
          if (result.status === 'unknown') playScanSound('unknown');
          dispatch({ type: 'resolve', barcode: entry.barcode, result });
        })
        .catch((reason: unknown) => {
          if (controller.signal.aborted) return;
          const message = reason instanceof Error ? reason.message : 'Uppslaget misslyckades.';
          dispatch({ type: 'fail', barcode: entry.barcode, error: message });
        })
        .finally(() => {
          controllers.current.delete(entry.barcode);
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
    dispatch({ type: 'scan', barcode });
  }, [queue.requestId, started]);

  useEffect(() => register(receiveScan), [receiveScan, register]);

  const found = useMemo(() => queue.entries.filter((entry) => entry.status === 'hit' && entry.product), [queue.entries]);
  const unknown = useMemo(
    () => queue.entries.filter((entry) => entry.status === 'unknown' || entry.status === 'error'),
    [queue.entries],
  );
  const foundCount = found.reduce((sum, entry) => sum + entry.count, 0);
  const activeCount = queue.entries.filter((entry) => entry.status === 'looking' || entry.status === 'queued').length;
  const detailsEntry = detailsBarcode
    ? queue.entries.find((entry) => entry.barcode === detailsBarcode && entry.product)
    : undefined;
  const hasPreferences = Boolean(settings.allergies.length || settings.diets.length || settings.dislikes.length);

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
      const items = found.map((entry) => {
        const product = entry.product!;
        const details = effectiveDetails(entry, product, places);
        const place = places.find((candidate) => candidate.id === details.placeId);
        if (!place) throw new Error('Skafferiplatsen saknas. Skapa en plats innan du lägger till varor.');
        const name = Array.from(product.name.trim()).slice(0, 100).join('');
        if (!name) throw new Error('Produktnamnet saknas.');
        if (!/^\d{8,14}$/.test(product.barcode)) throw new Error('Produktens streckkod är ogiltig.');
        return {
          householdId,
          barcode: product.barcode,
          placeId: place.id,
          name,
          category: details.category,
          imageUrl: product.imageUrl,
          scans: entry.count,
          qtyType: details.qtyType,
          count: details.count,
          level: details.level,
          amount: details.amount,
          unit: details.unit,
          expiresOn: details.expiresOn,
        };
      });
      const totalScans = items.reduce((sum, item) => sum + item.scans, 0);
      if (items.length > 200) throw new Error('En batch kan innehålla högst 200 rader.');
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
          setStorageError(saveBatchQueue(householdId, { ...queue, requestId: null }));
        }
        throw reason;
      }
      await queryClient.invalidateQueries({ queryKey: keys.items(householdId) });
      dispatch({ type: 'removeMany', barcodes: found.map((entry) => entry.barcode) });
    } catch (reason) {
      if (requestId === null && queue.requestId) {
        dispatch({ type: 'setRequestId', requestId: null });
        setStorageError(saveBatchQueue(householdId, { ...queue, requestId: null }));
      }
      setSaveError(reason instanceof Error ? reason.message : 'Varorna kunde inte läggas till.');
    } finally {
      setSaving(false);
    }
  }

  function completeRescue(product: Product) {
    dispatch({ type: 'rescue', barcode: product.barcode, product });
    setRescueBarcode(null);
  }

  return (
    <main
      id="main-content"
      tabIndex={-1}
      className="mx-auto min-h-screen max-w-5xl px-5 pb-32 pt-8 outline-none md:px-8"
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

      {(householdError || placesError || settingsError || storageError || saveError) && (
        <p className="mb-4 rounded-lg bg-status-expired-bg p-4 text-status-expired" role="alert">
          {householdError || placesError || settingsError || storageError || saveError}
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

      <div className="grid grid-cols-1 gap-4 min-[1024px]:grid-cols-2">
        <section className="sk-card flex flex-col gap-3" aria-labelledby="scan-found-title">
          <h2 className="sk-title-2" id="scan-found-title">Hittade</h2>
          {found.length ? (
            <ul className="flex flex-col gap-3">
              {found.map((entry) => {
                const { barcode, count, product } = entry;
                if (!product) return null;
                const details = effectiveDetails(entry, product, places);
                return (
                  <li key={barcode} className="flex flex-col gap-2 border-b border-border pb-3 last:border-0">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="m-0 font-bold">{product.name} <span className="font-normal">× {count}</span></p>
                        <p className="m-0 sk-small">{detailsSummary(details, places)}</p>
                      </div>
                      <div className="flex flex-wrap justify-end gap-2">
                        <Button
                          variant="secondary"
                          disabled={Boolean(queue.requestId) || saving}
                          onClick={() => setDetailsBarcode(barcode)}
                        >
                          <Icon name="edit" /> Fyll i
                        </Button>
                        <Button variant="secondary" disabled={Boolean(queue.requestId)} onClick={() => dispatch({ type: 'remove', barcode })}>Ta bort</Button>
                      </div>
                    </div>
                    <PreferenceFeedback
                      check={settingsReady && !settingsError
                        ? checkProduct({
                          allergens: product.allergens,
                          traces: product.traces,
                          ingredientsText: product.ingredientsText,
                          ingredientsKnown: product.ingredientsKnown,
                          name: product.name,
                        }, settings)
                        : { status: 'unknown', reasons: settingsError ? [settingsError] : [] }}
                      hasPreferences={hasPreferences || !settingsReady || Boolean(settingsError)}
                    />
                  </li>
                );
              })}
            </ul>
          ) : <p className="sk-small">Inga hittade varor ännu.</p>}
        </section>

        <section className="sk-card flex flex-col gap-3" aria-labelledby="scan-unknown-title">
          <h2 className="sk-title-2" id="scan-unknown-title">Okända</h2>
          {unknown.length ? (
            <ul className="flex flex-col gap-3">
              {unknown.map(({ barcode, status, error, count }) => (
                <li key={barcode} className="flex items-start justify-between gap-3 border-b border-border pb-3 last:border-0">
                  <div>
                    <p className="m-0 font-bold">{status === 'unknown' ? 'Okänd streckkod' : 'Uppslaget misslyckades'}</p>
                    <p className="m-0 sk-small">{barcode}{count > 1 ? ` × ${count}` : ''}</p>
                    {error && <p className="m-0 sk-small" role="alert">{error}</p>}
                  </div>
                  <div className="flex flex-wrap justify-end gap-2">
                    <Button variant="secondary" disabled={Boolean(queue.requestId) || !householdId} onClick={() => setRescueBarcode(barcode)}>Rädda</Button>
                    <Button variant="secondary" disabled={Boolean(queue.requestId)} onClick={() => dispatch({ type: 'remove', barcode })}>Ta bort</Button>
                  </div>
                </li>
              ))}
            </ul>
          ) : <p className="sk-small">Inga okända varor.</p>}
          {queue.entries.filter((entry) => entry.status === 'queued' || entry.status === 'looking').map((entry) => (
            <p className="m-0 sk-small" key={entry.barcode}>
              {entry.status === 'looking' ? 'Slår upp' : 'Väntar på uppslag'}: {entry.barcode}
            </p>
          ))}
        </section>
      </div>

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
      {detailsEntry?.product && (
        <ScanEntrySheet
          key={detailsEntry.barcode}
          product={detailsEntry.product}
          details={effectiveDetails(detailsEntry, detailsEntry.product, places)}
          places={places}
          onSave={(details) => dispatch({ type: 'setDetails', barcode: detailsEntry.barcode, details })}
          onClose={() => setDetailsBarcode(null)}
        />
      )}

      <div className="fixed inset-x-0 bottom-0 z-20 border-t border-border bg-bg px-5 py-3">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 md:px-3">
          <span className="font-bold">Hittade varor: {foundCount}</span>
          <Button disabled={!found.length || saving || placesLoading || activeCount > 0} onClick={() => void addAll()}>
            {saving ? 'Lägger till…' : activeCount ? 'Väntar på uppslag…' : `Lägg till alla (${foundCount})`}
          </Button>
        </div>
      </div>
    </main>
  );
}
