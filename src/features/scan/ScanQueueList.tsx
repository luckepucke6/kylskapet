import { useEffect, useRef, useState } from 'react';
import { Button } from '../../components/Button';
import type { Place } from '../inventory/types';
import { checkProduct } from '../shopping/preferences';
import { PreferenceFeedback } from '../shopping/PreferenceFeedback';
import { getLevelLabel, type Level } from '../../lib/levels';
import {
  defaultRowDetails,
  type BatchEntryDetails,
  type BatchLookup,
  type BatchRow,
} from './batchQueue';
import { effectiveDetails } from './scanDetails';
import { RowInlineEditor } from './RowInlineEditor';

interface ScanQueueListProps {
  rows: BatchRow[];
  lookups: Record<string, BatchLookup>;
  places: Place[];
  preferences: { allergies: string[]; diets: string[]; dislikes: string[] };
  settingsReady: boolean;
  settingsError: string | null;
  openRowId: string | null;
  disabled: boolean;
  saving: boolean;
  canRescue: boolean;
  onOpenRow: (id: string | null) => void;
  onRemove: (id: string) => void;
  onChangeDetails: (id: string, details: BatchEntryDetails) => void;
  onMore: (row: BatchRow, status: BatchLookup['status']) => void;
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
  disabled,
  saving,
  canRescue,
  onOpenRow,
  onRemove,
  onChangeDetails,
  onMore,
}: ScanQueueListProps) {
  // Keep the user's expanded view open when new scans arrive.
  const [expanded, setExpanded] = useState(false);
  const [scrollTargetId, setScrollTargetId] = useState<string | null>(null);
  const rowElements = useRef(new Map<string, HTMLLIElement>());
  // Lookup results affect row content, never the order established by scans.
  const newestFirst = [...rows].reverse();
  const visibleRows = expanded ? newestFirst : newestFirst.slice(0, 3);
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
  const hiddenRows = newestFirst.slice(3);
  const hiddenWarnings = !expanded
    ? checkedRows.filter(({ row, check }) => hiddenRows.some((hidden) => hidden.id === row.id)
      && check.status !== 'ok'
      && (check.status !== 'unknown' || hasPreferences))
    : [];
  const rowsNeedingDetails = newestFirst.filter((row) => {
    const status = lookups[row.barcode]?.status;
    return (status === 'found' && row.quick !== 'done')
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
      {hiddenWarnings.length > 0 && (
        <p className="m-0 sk-small">
          Allergivarning på {hiddenWarnings.length} {hiddenWarnings.length === 1 ? 'dold rad' : 'dolda rader'}
        </p>
      )}
      {rowsNeedingDetails.length > 0 && (
        <Button
          variant="secondary"
          className="min-h-14 self-start"
          disabled={disabled}
          onClick={showFirstIncompleteRow}
        >
          {rowsNeedingDetails.length} behöver fyllas i
        </Button>
      )}
      {rows.length > 3 && (
        <Button
          variant="secondary"
          className="min-h-14 self-start"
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
            const isUnknown = lookup?.status === 'unknown' || lookup?.status === 'error';

            return (
              <li
                key={row.id}
                ref={(element) => {
                  if (element) rowElements.current.set(row.id, element);
                  else rowElements.current.delete(row.id);
                }}
                className="flex flex-col gap-2 border-b border-border pb-3 last:border-0"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-3">
                    {product?.imageUrl && (
                      <img src={product.imageUrl} alt="" className="h-12 w-12 rounded-lg object-cover" />
                    )}
                    <div className="min-w-0">
                      <p className="m-0 font-bold">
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
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    {index === 0 && <span className="sk-small">Senast</span>}
                    {isUnknown && (
                      <Button
                        variant="secondary"
                        className="min-h-14"
                        disabled={disabled || !canRescue}
                        onClick={() => onMore(row, lookup.status)}
                      >
                        Rädda
                      </Button>
                    )}
                  </div>
                </div>
                <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2">
                  <Button
                    variant="secondary"
                    className="min-h-14 w-full justify-start text-left"
                    disabled={disabled}
                    onClick={() => onOpenRow(openRowId === row.id ? null : row.id)}
                  >
                    {detailsSummary(details)}
                  </Button>
                  <Button
                    variant="secondary"
                    className="min-h-14"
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
                    onMore={() => onMore(row, lookup?.status ?? 'pending')}
                  />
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
