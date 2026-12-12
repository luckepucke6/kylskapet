import { useState } from 'react';
import { Button } from '../../components/Button';
import { BottomSheet } from '../../components/Motion/BottomSheet';
import { LevelPicker, Stepper } from '../../components/Choice';
import type { Level } from '../../lib/levels';
import type { Place } from '../inventory/types';
import type { Product } from '../products/types';
import { PutAwayFields, type PutAwayOptions } from '../shopping/PutAwayFields';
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
  const options: PutAwayOptions = {
    placeId: details.placeId ?? '',
    category: details.category,
    qtyType: details.qtyType,
    amount: details.amount ?? undefined,
    expiresOn: details.expiresOn ?? '',
    // Äldre körader saknar fältet och visas med okänd märkning.
    dateKind: details.dateKind ?? null,
  };

  const invalidWeight = details.qtyType === 'weight' && !((details.amount ?? 0) > 0);

  function updateOptions(change: Partial<PutAwayOptions>) {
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
        <div className="flex flex-col gap-4">
          <h2 className="sk-title-2">{product.name}</h2>
          <p className="m-0 sk-small">Skanningen är pausad medan du fyller i.</p>
          <PutAwayFields
            name={product.name}
            options={options}
            places={places}
            disabled={false}
            existing={false}
            qtyLabels={{ count: 'Antal', level: 'Nivå' }}
            onChange={updateOptions}
          />
          {details.qtyType === 'count' && (
            <div>
              <p className="sk-field-label">Antal i lager</p>
              <Stepper
                label={`Antal för ${product.name}`}
                value={details.count}
                min={1}
                max={1000}
                onChange={(count) => setDetails((current) => ({ ...current, count }))}
                unit="st"
              />
            </div>
          )}
          {details.qtyType === 'level' && (
            <div>
              <p className="sk-field-label">Nivå</p>
              <LevelPicker
                level={details.level as Level}
                onChange={(level) => setDetails((current) => ({ ...current, level }))}
              />
            </div>
          )}
          <div className="flex flex-wrap gap-2">
            <Button disabled={invalidWeight} onClick={() => {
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
