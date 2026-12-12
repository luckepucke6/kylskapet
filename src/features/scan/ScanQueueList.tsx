import { useEffect, useRef, useState } from 'react';
import { Button } from '../../components/Button';
import type { Item, Place } from '../inventory/types';
import { checkProduct } from '../shopping/preferences';
import { PreferenceFeedback } from '../shopping/PreferenceFeedback';
import { getLevelLabel, type Level } from '../../lib/levels';
import { isSuggestedPlace } from './scanDetails';
import {
  defaultRowDetails,
  type BatchEntryDetails,
  type BatchLookup,
  type BatchRow,
} from './batchQueue';
import { effectiveDetails } from './scanDetails';
import { RowInlineEditor } from './RowInlineEditor';
import { ScanMergeNotice } from './ScanMergeNotice';

interface ScanQueueListProps {
  rows: BatchRow[];
  lookups: Record<string, BatchLookup>;
  places: Place[];
  preferences: { allergies: string[]; diets: string[]; dislikes: string[] };
  settingsReady: boolean;
  settingsError: string | null;
  openRowId: string | null;
  quickPanelRowId?: string | null;
  readyRowIds?: ReadonlySet<string>;
  disabled: boolean;
  saving: boolean;
  canRescue: boolean;
  inventoryItems?: Item[];
  onOpenRow: (id: string | null) => void;
  onRemove: (id: string) => void;
  onChangeDetails: (id: string, details: BatchEntryDetails) => void;
  onMore: (row: BatchRow, status: BatchLookup['status']) => void;
  onManual?: (row: BatchRow) => void;
  onRetryLookup?: (barcode: string) => void;
  onRename?: (row: BatchRow) => void;
}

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

export function ScanQueueList({
  rows,
  lookups,
  places,
  preferences,
  settingsReady,
  settingsError,
  openRowId,
  quickPanelRowId,
  readyRowIds,
  disabled,
  saving,
  canRescue,
  inventoryItems = [],
  onOpenRow,
  onRemove,
  onChangeDetails,
  onMore,
  onManual,
  onRetryLookup,
  onRename,
}: ScanQueueListProps) {
  // Keep the user's expanded view open when new scans arrive.
  const [expanded, setExpanded] = useState(false);
  const [scrollTargetId, setScrollTargetId] = useState<string | null>(null);
  const rowElements = useRef(new Map<string, HTMLLIElement>());
  // Lookup results affect row content, never the order established by scans.
  const newestFirst = [...rows].reverse();
  const quickPanelRow = rows.find((row) => row.id === quickPanelRowId);
  const quickPanelHasProduct = Boolean(quickPanelRow && lookups[quickPanelRow.barcode]?.product);
  // Visa även raden i snabbpanelen om den ligger utanför de tre senaste.
  const visibleRows = expanded
    ? newestFirst
    : newestFirst.filter((row, index) => index < 3 || row.id === quickPanelRowId);
  const scanCount = rows.reduce((total, row) => total + row.count, 0);
  const hasPreferences = Boolean(
    preferences.allergies.length || preferences.diets.length || preferences.dislikes.length,
  ) || !settingsReady || Boolean(settingsError);

  const checkedRows = newestFirst.flatMap((row) => {
    const lookup = lookups[row.barcode];
    if (lookup?.status !== 'found' || !lookup.product) return [];
    const check = settingsReady && !settingsError
      ? checkProduct({
        allergens: lookup.product.allergens,
        traces: lookup.product.traces,
        ingredientsText: lookup.product.ingredientsText,
        ingredientsKnown: lookup.product.ingredientsKnown,
        name: lookup.product.name,
      }, preferences)
      : { status: 'unknown' as const, reasons: settingsError ? [settingsError] : [] };
    return [{ row, product: lookup.product, check }];
  });
  const hiddenRows = newestFirst.slice(3).filter((row) => row.id !== quickPanelRowId);
  const hiddenCandidates = !expanded
    ? checkedRows.filter(({ row, check }) => hiddenRows.some((hidden) => hidden.id === row.id)
      && check.status !== 'ok'
      && (check.status !== 'unknown' || hasPreferences))
    : [];
  // Only a hit from the allergy list alone counts as an allergy warning.
  const hiddenAllergies = hiddenCandidates.filter(({ product, check }) => check.status === 'warning'
    && settingsReady && !settingsError
    && checkProduct({
      allergens: product.allergens,
      traces: product.traces,
      ingredientsText: product.ingredientsText,
      ingredientsKnown: product.ingredientsKnown,
      name: product.name,
    }, { allergies: preferences.allergies, diets: [], dislikes: [] }).status === 'warning');
  const hiddenOtherWarnings = hiddenCandidates.filter(({ check }) => check.status === 'warning')
    .length - hiddenAllergies.length;
  const hiddenUnsure = hiddenCandidates.filter(({ check }) => check.status === 'unknown').length;
  const hiddenWarningParts = [
    hiddenAllergies.length > 0 ? `Allergivarning på ${hiddenAllergies.length} ${hiddenAllergies.length === 1 ? 'dold rad' : 'dolda rader'}` : '',
    hiddenOtherWarnings > 0 ? `Varning (kost eller ogillad ingrediens) på ${hiddenOtherWarnings} ${hiddenOtherWarnings === 1 ? 'dold rad' : 'dolda rader'}` : '',
    hiddenUnsure > 0 ? `Osäker kontroll på ${hiddenUnsure} ${hiddenUnsure === 1 ? 'dold rad' : 'dolda rader'}` : '',
  ].filter(Boolean);
  const rowsNeedingDetails = newestFirst.filter((row) => {
    const status = lookups[row.barcode]?.status;
    return (status === 'found' && !(readyRowIds?.has(row.id) ?? row.quick === 'done'))
      || status === 'unknown'
      || status === 'error';
  });

  useEffect(() => {
    if (!expanded || !scrollTargetId) return;
    const element = rowElements.current.get(scrollTargetId);
    if (typeof element?.scrollIntoView === 'function') {
      element.scrollIntoView({ block: 'center' });
    }
    setScrollTargetId(null);
  }, [expanded, scrollTargetId]);

  useEffect(() => {
    if (!quickPanelRowId) return;
    // Vänta tills sidfoten har mätts så att raden hamnar ovanför den.
    const frame = requestAnimationFrame(() => {
      const element = rowElements.current.get(quickPanelRowId);
      element?.scrollIntoView?.({ block: 'nearest' });
    });
    return () => cancelAnimationFrame(frame);
  }, [quickPanelRowId, quickPanelHasProduct]);

  function showFirstIncompleteRow() {
    const row = rowsNeedingDetails[0];
    if (!row) return;
    onOpenRow(row.id);
    if (!expanded) {
      setScrollTargetId(row.id);
      setExpanded(true);
      return;
    }
    const element = rowElements.current.get(row.id);
    if (typeof element?.scrollIntoView === 'function') {
      element.scrollIntoView({ block: 'center' });
    }
  }

  return (
    <section className="sk-card flex flex-col gap-3" aria-labelledby="scan-queue-title">
      <div>
        <h2 className="sk-title-2" id="scan-queue-title">Skannat</h2>
        <p className="m-0 sk-small">
          {rows.length} {rows.length === 1 ? 'rad' : 'rader'}{scanCount !== rows.length ? `, ${scanCount} ${scanCount === 1 ? 'skanning' : 'skanningar'}` : ''}
        </p>
      </div>
      {hiddenWarningParts.length > 0 && (
        <ul className="m-0 flex list-none flex-col gap-1 p-0 sk-small">
          {hiddenWarningParts.map((part) => <li key={part}>{part}</li>)}
        </ul>
      )}
      {rowsNeedingDetails.length > 0 && (
        <Button
          variant="secondary"
          className="min-h-14! self-start"
          disabled={disabled}
          onClick={showFirstIncompleteRow}
        >
          {rowsNeedingDetails.length} behöver fyllas i
        </Button>
      )}
      {rows.length > 3 && (
        <Button
          variant="secondary"
          className="min-h-14! self-start"
          onClick={() => setExpanded((value) => !value)}
        >
          {expanded ? 'Visa tre senaste' : `Visa alla (${rows.length})`}
        </Button>
      )}
      {rows.length === 0 ? (
        <p className="m-0 sk-small">Inga skanningar ännu.</p>
      ) : (
        <ul className="flex flex-col gap-3">
          {visibleRows.map((row, index) => {
            const lookup = lookups[row.barcode];
            const product = lookup?.status === 'found' ? lookup.product : undefined;
            const details = product
              ? effectiveDetails(row, product, places)
              : row.details ?? defaultRowDetails(row);
            const suggestedPlace = Boolean(
              product
              && !row.details
              && details.placeId
              && isSuggestedPlace(product, places),
            );
            const isUnknown = lookup?.status === 'unknown' || lookup?.status === 'error';

            return (
              <li
                key={row.id}
                ref={(element) => {
                  if (element) rowElements.current.set(row.id, element);
                  else rowElements.current.delete(row.id);
                }}
                className={`flex flex-col gap-2 border-b border-border pb-3 last:border-0${row.id === quickPanelRowId
                  ? ' scroll-mb-[var(--scan-footer-height,var(--space-6))]'
                  : ''}`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-3">
                    {product?.imageUrl && (
                      <img src={product.imageUrl} alt="" className="h-12 w-12 rounded-lg object-cover" />
                    )}
                    <div className="min-w-0">
                      <p className="m-0 font-medium">
                        {product?.name
                          ?? (lookup?.status === 'unknown'
                            ? 'Okänd streckkod'
                            : lookup?.status === 'error'
                              ? 'Uppslaget misslyckades'
                              : 'Söker produkt')}
                      </p>
                      <p className="m-0 sk-small">{row.barcode}</p>
                      {lookup?.status === 'error' && lookup.error && (
                        <p className="m-0 sk-small" role="alert">{lookup.error}</p>
                      )}
                      {lookup?.status === 'unknown' && (
                        <p className="m-0 sk-small">Produkten kunde inte hittas i katalogen.</p>
                      )}
                    </div>
                  </div>
                  {index === 0 && <span className="sk-small shrink-0">Senast</span>}
                </div>
                {isUnknown && (
                  <div className="flex flex-wrap gap-2">
                    {onRetryLookup && (
                      <Button variant="secondary" className="min-h-14! min-w-12" disabled={disabled} onClick={() => onRetryLookup(row.barcode)}>
                        Försök igen
                      </Button>
                    )}
                    <Button
                      variant="secondary"
                      className="min-h-14! min-w-12"
                      disabled={disabled || !canRescue}
                      onClick={() => onManual ? onManual(row) : onMore(row, lookup.status)}
                    >
                      Fyll i själv
                    </Button>
                  </div>
                )}
                {product && onRename && (
                  <Button variant="secondary" className="min-h-14! min-w-12 self-start" disabled={disabled} onClick={() => onRename(row)}>
                    Ändra namn
                  </Button>
                )}
                <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2">
                  <div className="min-w-0">
                    <p className="m-0 sk-small">
                      {places.find((place) => place.id === details.placeId)?.name ?? 'Välj plats'}
                      {suggestedPlace && <span> Föreslaget</span>}
                    </p>
                    {!(row.quickQuantitySelected ?? row.quick !== 'level') && (
                      <p className="m-0 sk-small">Välj mängd</p>
                    )}
                    <Button
                      variant="secondary"
                      className="min-h-14! w-full justify-start text-left"
                      disabled={disabled}
                      onClick={() => onOpenRow(openRowId === row.id ? null : row.id)}
                    >
                      {detailsSummary(details)}
                    </Button>
                  </div>
                  <Button
                    variant="secondary"
                    className="min-h-14!"
                    disabled={disabled}
                    onClick={() => onRemove(row.id)}
                  >
                    Ta bort
                  </Button>
                </div>
                {openRowId === row.id && (
                  <RowInlineEditor
                    details={details}
                    disabled={disabled || saving}
                    onChange={(updated) => onChangeDetails(row.id, updated)}
                    moreUnavailable={!lookup || lookup.status === 'pending' || lookup.status === 'loading'}
                    onMore={() => onMore(row, lookup?.status ?? 'pending')}
                  />
                )}
                {product && details.placeId && (
                  <ScanMergeNotice items={inventoryItems} scan={{
                    ...details,
                    placeId: details.placeId,
                    householdId: product.householdId,
                    barcode: row.barcode,
                    name: Array.from(product.name.trim()).slice(0, 100).join(''),
                  }} />
                )}
                {product && (
                  <PreferenceFeedback
                    check={settingsReady && !settingsError
                      ? checkProduct({
                        allergens: product.allergens,
                        traces: product.traces,
                        ingredientsText: product.ingredientsText,
                        ingredientsKnown: product.ingredientsKnown,
                        name: product.name,
                      }, preferences)
                      : { status: 'unknown', reasons: settingsError ? [settingsError] : [] }}
                    hasPreferences={hasPreferences}
                  />
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
