import { useState } from 'react';
import type { Level } from '../../lib/levels';
import { Button } from '../../components/Button';
import { BottomSheet } from '../../components/Motion/BottomSheet';
import type { Place } from '../inventory/types';
import type { Product } from '../products/types';
import { AddFields, type AddOptions } from '../inventory/AddSheet';
import type { BatchEntryDetails } from './batchQueue';

interface ScanEntrySheetProps {
  product: Product;
  details: BatchEntryDetails;
  places: Place[];
  onSave: (details: BatchEntryDetails) => void;
  onClose: () => void;
}

export function ScanEntrySheet({
  product,
  details: initialDetails,
  places,
  onSave,
  onClose,
}: ScanEntrySheetProps) {
  const [details, setDetails] = useState(initialDetails);
  const options: AddOptions = {
    placeId: details.placeId ?? '',
    category: details.category,
    qtyType: details.qtyType,
    count: details.count,
    level: details.level as Level,
    unit: details.unit ?? undefined,
    amount: details.amount ?? undefined,
    expiresOn: details.expiresOn ?? '',
    // Äldre körader saknar fältet och visas med okänd märkning.
    dateKind: details.dateKind ?? null,
  };

  const invalidWeight = details.qtyType === 'weight' && !((details.amount ?? 0) > 0);

  function updateOptions(change: Partial<AddOptions>) {
    setDetails((current) => ({
      ...current,
      ...change,
      ...(change.qtyType === 'weight' && current.qtyType !== 'weight'
        ? { amount: current.amount ?? 500, unit: current.unit ?? 'g' }
        : {}),
      ...(change.placeId !== undefined ? { placeId: change.placeId || null } : {}),
      ...(change.expiresOn !== undefined ? { expiresOn: change.expiresOn || null } : {}),
    }));
  }

  return (
    <BottomSheet label={`Fyll i ${product.name}`} onClose={onClose}>
      {(requestClose) => (
        <div className="sk-item-form wrap-anywhere">
          <h2 className="sk-title-2">{product.name}</h2>
          <p className="m-0 sk-small">Skanningen är pausad medan du fyller i.</p>
          <AddFields
            name={product.name}
            options={options}
            places={places}
            disabled={false}
            existing={false}
            onChange={updateOptions}
          />
          <div className="flex flex-wrap gap-2">
            <Button disabled={invalidWeight || !places.some((place) => place.id === details.placeId)} onClick={() => {
              onSave(details);
              requestClose();
            }}>Spara</Button>
            <Button variant="secondary" onClick={requestClose}>Avbryt</Button>
          </div>
        </div>
      )}
    </BottomSheet>
  );
}
