import { useEffect, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { BottomSheet } from '../../components/Motion/BottomSheet';
import { Button } from '../../components/Button';
import { useHousehold } from '../auth/useHousehold';
import { deleteItem, updateItem } from '../inventory/api';
import { NutritionPanel } from '../inventory/components/NutritionPanel';
import { normalizeBarcode } from '../inventory/openfoodfacts';
import type { Item } from '../inventory/types';
import { useItems, usePlaces } from '../inventory/hooks';
import { keys } from '../../lib/queryKeys';
import { checkProduct } from '../shopping/preferences';
import { PreferenceFeedback } from '../shopping/PreferenceFeedback';
import { useSettings } from '../settings/hooks';
import { fetchProduct } from '../products/api';
import { lookupProduct, productToScanned } from '../products/lookup';
import type { LookupResult, Product } from '../products/types';
import { addScannedItems } from './api';
import { choosePlace } from './choosePlace';
import { ProductRescueForm } from './ProductRescueForm';
import { ScanMergeNotice } from './ScanMergeNotice';

export function QuickCheckSheet({ barcode, onClose }: { barcode: string; onClose: () => void }) {
  const queryClient = useQueryClient();
  const { householdId, loading: householdLoading, error: householdError } = useHousehold();
  const { items, loading: itemsLoading, error: itemsError } = useItems(householdId);
  const { places, loading: placesLoading, error: placesError } = usePlaces(householdId);
  const { settings, ready: settingsReady, error: settingsError } = useSettings(householdId);
  const [result, setResult] = useState<LookupResult | null>(null);
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [actionMessage, setActionMessage] = useState<string | null>(null);
  const [addRequestId, setAddRequestId] = useState<string | null>(null);
  const [rescuing, setRescuing] = useState(false);
  const [lookupAttempt, setLookupAttempt] = useState(0);
  const lookupController = useRef<AbortController>(null);
  const existingItem = items.find((item) => item.barcode === barcode) ?? null;

  useEffect(() => {
    if (!householdId) return;
    const controller = new AbortController();
    lookupController.current = controller;
    setResult(null);
    setLookupError(null);
    setActionMessage(null);
    setAddRequestId(null);
    setRescuing(false);
    void lookupProduct(barcode, { householdId, signal: controller.signal })
      .then((next) => {
        if (!controller.signal.aborted) setResult(next);
      })
      .catch((reason: unknown) => {
        if (!controller.signal.aborted) {
          setResult({ status: 'error', message: reason instanceof Error ? reason.message : 'Uppslaget misslyckades.' });
        }
      });
    return () => controller.abort();
  }, [barcode, householdId, lookupAttempt]);

  async function addOne(product: Product) {
    if (!householdId) return;
    const place = choosePlace(product, places);
    if (!place) throw new Error('Ingen lämplig plats hittades. Skapa en plats innan du lägger till varor.');
    const requestId = addRequestId ?? crypto.randomUUID();
    setAddRequestId(requestId);
    await addScannedItems([{
      householdId,
      barcode: product.barcode,
      placeId: place.id,
      name: Array.from(product.name.trim()).slice(0, 100).join(''),
      category: product.category ?? 'other',
      imageUrl: product.imageUrl,
      scans: 1,
      qtyType: 'count',
      count: 1,
      level: 4,
      amount: null,
      unit: null,
      expiresOn: null,
    }], requestId);
    await queryClient.invalidateQueries({ queryKey: keys.items(householdId) });
    setAddRequestId(null);
    setActionMessage(place.kind === 'pantry'
      ? 'Varan har lagts till i skafferiet.'
      : `Varan har lagts till på ${place.name}.`);
  }

  async function removeOne(item: Item) {
    if (!householdId) return;
    if (item.qty_type === 'count' && (item.count ?? 0) > 1) {
      await updateItem(item.id, { count: (item.count ?? 0) - 1 });
      setActionMessage('Antalet har minskats med ett.');
    } else if (item.qty_type === 'level' && (item.level ?? 0) > 1) {
      const levels = [0, 0, 1, 2, 3] as const;
      await updateItem(item.id, { level: levels[item.level ?? 0] });
      setActionMessage('Antalet har minskats med ett.');
    } else {
      await deleteItem(item.id);
      setActionMessage('Varan har tagits bort.');
    }
    await queryClient.invalidateQueries({ queryKey: keys.items(householdId) });
  }

  async function runAction(action: () => Promise<void>) {
    setBusy(true);
    setLookupError(null);
    setActionMessage(null);
    try {
      await action();
    } catch (reason) {
      setLookupError(reason instanceof Error ? reason.message : 'Åtgärden kunde inte genomföras.');
    } finally {
      setBusy(false);
    }
  }

  const product = result?.status === 'hit' ? result.product : null;
  const failedLookup = result?.status === 'unknown' || result?.status === 'error';
  const rescueBarcode = result?.status === 'unknown' ? result.barcode : normalizeBarcode(barcode) ?? barcode;
  const formLookup = lookupController.current;
  const addPlace = product ? choosePlace(product, places) : undefined;
  const nutrition = product ? productToScanned(product).nutrition : null;
  const hasPreferences = Boolean(settings.allergies.length || settings.diets.length || settings.dislikes.length);
  const preferenceCheck = product
    ? settingsReady && !settingsError
      ? checkProduct(productToScanned(product), settings)
      : { status: 'unknown' as const, reasons: settingsError ? [settingsError] : [] }
    : null;

  async function openManualEntry() {
    if (result?.status === 'unknown') {
      setRescuing(true);
      return;
    }
    if (!householdId || !formLookup || formLookup.signal.aborted) return;
    await runAction(async () => {
      // Ett uppslagsfel kan dölja en befintlig produkt. Kontrollera registret innan formuläret öppnas.
      try {
        const current = await fetchProduct(householdId, rescueBarcode, formLookup.signal);
        if (formLookup.signal.aborted) return;
        if (current) setResult({ status: 'hit', product: current, from: 'cache' });
        else setRescuing(true);
      } catch {
        if (!formLookup.signal.aborted) setLookupError('Hushållets produkter kunde inte hämtas. Försök igen.');
      }
    });
  }

  return (
    <BottomSheet label="Snabbkoll" onClose={onClose}>
      {(requestClose) => (
        <div className="flex flex-col gap-4">
          <h2 className="sk-title-2">Snabbkoll</h2>
          {householdLoading || !householdId ? (
            <p className="sk-small">{householdError ?? 'Hämtar hushållet…'}</p>
          ) : result === null ? (
            <p className="sk-small">Slår upp streckkoden…</p>
          ) : failedLookup ? (
            rescuing ? (
              <ProductRescueForm
                key={`${householdId}:${rescueBarcode}`}
                barcode={rescueBarcode}
                householdId={householdId}
                places={places}
                mode="manual"
                onSaved={(savedProduct) => {
                  if (formLookup?.signal.aborted) return;
                  setResult({ status: 'hit', product: savedProduct, from: 'cache' });
                  setRescuing(false);
                }}
                onCancel={() => setRescuing(false)}
              />
            ) : (
              <div className="flex flex-col gap-2 rounded-lg bg-surface p-4">
                <p className="m-0 font-medium">{result.status === 'unknown' ? 'Okänd streckkod' : 'Uppslaget misslyckades'}</p>
                <p className="m-0 sk-small">{rescueBarcode}</p>
                {result.status === 'unknown' ? (
                  <p className="m-0 sk-small">Produkten kunde inte hittas.</p>
                ) : (
                  <p className="m-0 sk-small text-status-expired" role="alert">{result.message}</p>
                )}
                <div className="flex flex-wrap gap-2">
                  <Button variant="secondary" className="min-h-14! min-w-12" disabled={busy} onClick={() => setLookupAttempt((value) => value + 1)}>
                    Försök igen
                  </Button>
                  <Button variant="secondary" className="min-h-14! min-w-12" disabled={busy} onClick={() => void openManualEntry()}>
                    Fyll i själv
                  </Button>
                </div>
              </div>
            )
          ) : product ? (
            <>
              <div>
                <h3 className="m-0 text-lg font-medium">{product.name}</h3>
                {product.brand && <p className="m-0 sk-small">{product.brand}</p>}
                <p className="m-0 sk-small">{product.barcode}</p>
              </div>
              {nutrition && <NutritionPanel nutrition={nutrition} status={product.nutritionStatus} />}
              {preferenceCheck && (
                <PreferenceFeedback
                  check={preferenceCheck}
                  hasPreferences={hasPreferences || !settingsReady || Boolean(settingsError)}
                />
              )}
              {(itemsError || placesError || settingsError) && (
                <p className="sk-small text-status-expired" role="alert">{itemsError || placesError || settingsError}</p>
              )}
              {addPlace && (
                <ScanMergeNotice items={items} onOpen={onClose} scan={{
                  householdId,
                  barcode: product.barcode,
                  name: Array.from(product.name.trim()).slice(0, 100).join(''),
                  placeId: addPlace.id,
                  qtyType: 'count',
                  expiresOn: null,
                }} />
              )}
              <div className="flex flex-wrap gap-2">
                <Button className="min-h-14! min-w-12" disabled={busy || placesLoading || !addPlace} onClick={() => void runAction(() => addOne(product))}>
                  +1 i skafferiet
                </Button>
                {existingItem && (
                  <Button variant="secondary" className="min-h-14! min-w-12" disabled={busy || itemsLoading} onClick={() => void runAction(() => removeOne(existingItem))}>
                    {existingItem.qty_type === 'weight' ? 'Ta bort' : '-1 / Ta bort'}
                  </Button>
                )}
              </div>
            </>
          ) : null}
          {lookupError && <p className="sk-small text-status-expired" role="alert">{lookupError}</p>}
          {actionMessage && <p className="sk-small" role="status">{actionMessage}</p>}
          <Button variant="secondary" className="min-h-14! min-w-12" onClick={requestClose}>Stäng</Button>
        </div>
      )}
    </BottomSheet>
  );
}
