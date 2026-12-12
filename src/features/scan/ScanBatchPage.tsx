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
import {
  EMPTY_BATCH_QUEUE,
  defaultRowDetails,
  loadBatchQueue,
  reduceBatchQueue,
  saveBatchQueue,
  type BatchEntryDetails,
} from './batchQueue';
import { effectiveDetails } from './scanDetails';
import { ScanEntrySheet } from './ScanEntrySheet';
import { QuickEntryPanel } from './QuickEntryPanel';
import { RowInlineEditor } from './RowInlineEditor';
import { playScanSound, unlockScanAudio } from './scanSound';
import { useWakeLock } from '../../lib/useWakeLock';
import { getLevelLabel, type Level } from '../../lib/levels';

function detailsSummary(details: BatchEntryDetails): string {
  const quantity = details.qtyType === 'count'
    ? `Oöppnad · ${details.count} st`
    : details.qtyType === 'level'
      ? getLevelLabel(details.level as Level)
      : `${details.amount ?? 0} ${details.unit ?? 'g'}`;
  const expiry = details.expiresOn
    ? ` · bäst före ${new Date(`${details.expiresOn}T00:00:00`).toLocaleDateString('sv-SE', {
      day: 'numeric',
      month: 'short',
    })}`
    : '';
  return `${quantity}${expiry}`;
}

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
  const [detailsRowId, setDetailsRowId] = useState<string | null>(null);
  const [openRowId, setOpenRowId] = useState<string | null>(null);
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
    dispatch({ type: 'scan', barcode });
  }, [queue.requestId, started]);

  useEffect(() => register(receiveScan), [receiveScan, register]);

  const found = useMemo(
    () => queue.rows.filter((row) => queue.lookups[row.barcode]?.status === 'found'
      && queue.lookups[row.barcode]?.product),
    [queue.lookups, queue.rows],
  );
  const unknown = useMemo(
    () => queue.rows.filter((row) => ['unknown', 'error'].includes(queue.lookups[row.barcode]?.status ?? '')),
    [queue.lookups, queue.rows],
  );
  const foundGroups = useMemo(() => {
    const groups = new Map<string, { barcode: string; rows: typeof found; product: Product }>();
    for (const row of found) {
      const product = queue.lookups[row.barcode]?.product;
      if (!product) continue;
      const group = groups.get(row.barcode);
      if (group) group.rows.push(row);
      else groups.set(row.barcode, { barcode: row.barcode, rows: [row], product });
    }
    return [...groups.values()];
  }, [found, queue.lookups]);
  const unknownGroups = useMemo(() => {
    const groups = new Map<string, typeof unknown>();
    for (const row of unknown) {
      const group = groups.get(row.barcode);
      if (group) group.push(row);
      else groups.set(row.barcode, [row]);
    }
    return [...groups.entries()];
  }, [unknown]);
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
          setStorageError(saveBatchQueue(householdId, { rows: queue.rows, lookups: queue.lookups }));
        }
        throw reason;
      }
      await queryClient.invalidateQueries({ queryKey: keys.items(householdId) });
      dispatch({ type: 'setRequestId', requestId: null });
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
    dispatch({ type: 'rescue', barcode: product.barcode, product });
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
              {foundGroups.map(({ barcode, rows, product }) => {
                return (
                  <li key={barcode} className="flex flex-col gap-2 border-b border-border pb-3 last:border-0">
                    <div className="flex items-center gap-3">
                      {product.imageUrl && (
                        <img src={product.imageUrl} alt="" className="h-12 w-12 rounded-lg object-cover" />
                      )}
                      <div>
                        <p className="m-0 font-bold">{product.name}</p>
                        <p className="m-0 sk-small">{barcode}</p>
                      </div>
                    </div>
                    <ul className="flex flex-col gap-2">
                      {rows.map((entry) => {
                        const details = effectiveDetails(entry, product, places);
                        return (
                          <li key={entry.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 border-t border-border pt-2">
                            <p className="m-0 min-w-0">
                              <Button
                                variant="secondary"
                                className="min-h-14 w-full justify-start text-left"
                                disabled={Boolean(queue.requestId)}
                                onClick={() => setOpenRowId(openRowId === entry.id ? null : entry.id)}
                              >
                                {detailsSummary(details)}
                              </Button>
                            </p>
                            <Button
                              variant="secondary"
                              className="min-h-14"
                              disabled={Boolean(queue.requestId)}
                              onClick={() => dispatch({ type: 'remove', id: entry.id })}
                            >
                              Ta bort
                            </Button>
                            {openRowId === entry.id && (
                              <div className="col-span-2">
                                <RowInlineEditor
                                  details={details}
                                  disabled={Boolean(queue.requestId) || saving}
                                  onChange={(updated) => dispatch({ type: 'setDetails', id: entry.id, details: updated })}
                                  onMore={() => {
                                    setOpenRowId(null);
                                    setDetailsRowId(entry.id);
                                  }}
                                />
                              </div>
                            )}
                          </li>
                        );
                      })}
                    </ul>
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
              {unknownGroups.map(([barcode, rows]) => {
                const lookup = queue.lookups[barcode];
                return (
                  <li key={barcode} className="flex flex-col gap-2 border-b border-border pb-3 last:border-0">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="m-0 font-bold">{lookup?.status === 'unknown' ? 'Okänd streckkod' : 'Uppslaget misslyckades'}</p>
                        <p className="m-0 sk-small">{barcode}</p>
                        {lookup?.error && <p className="m-0 sk-small" role="alert">{lookup.error}</p>}
                      </div>
                      <Button variant="secondary" disabled={Boolean(queue.requestId) || !householdId} onClick={() => setRescueBarcode(barcode)}>Rädda</Button>
                    </div>
                    <ul className="flex flex-col gap-2">
                      {rows.map((row) => {
                        const details = row.details ?? defaultRowDetails(row, undefined);
                        return (
                          <li key={row.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 border-t border-border pt-2">
                            <p className="m-0 min-w-0">
                              <Button
                                variant="secondary"
                                className="min-h-14 w-full justify-start text-left"
                                disabled={Boolean(queue.requestId)}
                                onClick={() => setOpenRowId(openRowId === row.id ? null : row.id)}
                              >
                                {detailsSummary(details)}
                              </Button>
                            </p>
                            <Button variant="secondary" className="min-h-14" disabled={Boolean(queue.requestId)} onClick={() => dispatch({ type: 'remove', id: row.id })}>Ta bort</Button>
                            {openRowId === row.id && (
                              <div className="col-span-2">
                                <RowInlineEditor
                                  details={details}
                                  disabled={Boolean(queue.requestId) || saving}
                                  onChange={(updated) => dispatch({ type: 'setDetails', id: row.id, details: updated })}
                                  onMore={() => {
                                    setOpenRowId(null);
                                    setDetailsRowId(row.id);
                                    setRescueBarcode(row.barcode);
                                  }}
                                />
                              </div>
                            )}
                          </li>
                        );
                      })}
                    </ul>
                  </li>
                );
              })}
            </ul>
          ) : <p className="sk-small">Inga okända varor.</p>}
          {Object.entries(queue.lookups).filter(([, lookup]) => lookup.status === 'pending' || lookup.status === 'loading').map(([barcode, lookup]) => (
            <p className="m-0 sk-small" key={barcode}>
              {lookup.status === 'loading' ? 'Slår upp' : 'Väntar på uppslag'}: {barcode}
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
              onLevel={(id, choice) => dispatch({ type: 'quickLevel', id, choice })}
              onExpiry={(id, date) => dispatch({ type: 'quickExpiry', id, date })}
              onSkipExpiry={(id) => dispatch({ type: 'quickSkipExpiry', id })}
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
