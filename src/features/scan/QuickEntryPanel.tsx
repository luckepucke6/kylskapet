import { useEffect, useRef } from 'react';
import type { Place } from '../inventory/types';
import type { Product } from '../products/types';
import type { BatchEntryDetails, BatchRow } from './batchQueue';
import { RowInlineEditor } from './RowInlineEditor';

interface QuickEntryPanelProps {
  row: BatchRow;
  product?: Product;
  details?: BatchEntryDetails;
  places: Place[];
  waiting: number;
  disabled: boolean;
  quantitySelected: boolean;
  missingPlace: boolean;
  missingCategory: boolean;
  onChange: (id: string, details: BatchEntryDetails, quantitySelected: boolean, categoryMissing: boolean) => void;
  onComplete: (id: string, details: BatchEntryDetails) => void;
  onLater: (id: string) => void;
  onMore?: () => void;
}

export function QuickEntryPanel({
  row,
  product,
  details,
  places,
  waiting,
  disabled,
  quantitySelected,
  missingPlace,
  missingCategory,
  onChange,
  onComplete,
  onLater,
  onMore,
}: QuickEntryPanelProps) {
  const headingRef = useRef<HTMLHeadingElement>(null);
  const focusNextRow = useRef(false);

  useEffect(() => {
    if (!focusNextRow.current) return;
    focusNextRow.current = false;
    headingRef.current?.focus();
  }, [row.id]);

  function complete() {
    if (!details) return;
    focusNextRow.current = true;
    onComplete(row.id, details);
  }

  return (
    <section className="sk-scan-quick-panel flex min-w-0 flex-col gap-1" aria-label="Snabbifyllning">
      <div className="flex min-w-0 items-center justify-between gap-2 px-1">
        <div className="flex min-w-0 items-center gap-2">
          {product?.imageUrl && <img src={product.imageUrl} alt="" className="h-8 w-8 shrink-0 rounded-md object-cover" />}
          <div className="min-w-0">
            <h2 ref={headingRef} tabIndex={-1} className="sk-title-3 m-0 truncate">
              <span className="sk-small">Redigeras · </span>{product?.name ?? row.barcode}
            </h2>
          </div>
        </div>
        <span className="sk-small max-w-1/3 shrink-0 text-right">{waiting} {waiting === 1 ? 'rad väntar' : 'rader väntar'}</span>
      </div>
      {product && details ? <RowInlineEditor
        key={row.id}
        details={details}
        disabled={disabled}
        onChange={(updated, selected, categoryChosen) =>
          onChange(row.id, updated, selected ?? quantitySelected, missingCategory && !categoryChosen)}
        onMore={onMore}
        quickPanel={{
          name: product.name,
          places,
          quantitySelected,
          missingPlace,
          missingCategory,
          onComplete: complete,
          onLater: () => onLater(row.id),
        }}
      /> : <p className="m-0 sk-small" role="status">Söker produkt</p>}
    </section>
  );
}
