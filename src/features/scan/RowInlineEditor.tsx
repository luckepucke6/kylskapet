import { useState } from 'react';
import { Button } from '../../components/Button';
import { Chips, SegmentedControl, Stepper } from '../../components/Choice';
import { isEditableTarget } from '../../lib/keyboardShortcuts';
import { nextDateKind, type Place } from '../inventory/types';
import { AddSheet, categories } from '../inventory/AddSheet';
import type { BatchEntryDetails } from './batchQueue';
import { QuickLevelPicker, type QuickLevelChoice } from './QuickLevelPicker';

interface QuickPanelOptions {
  name: string;
  places: Place[];
  quantitySelected: boolean;
  missingPlace: boolean;
  missingCategory: boolean;
  onComplete: () => void;
  onLater: () => void;
}

interface RowInlineEditorProps {
  details: BatchEntryDetails;
  disabled: boolean;
  onChange: (details: BatchEntryDetails, quantitySelected?: boolean, categoryChosen?: boolean) => void;
  onMore?: () => void;
  /** True while the barcode lookup is pending or running; there is nothing to open yet. */
  moreUnavailable?: boolean;
  quickPanel?: QuickPanelOptions;
}

function blurActiveElement() {
  if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
}

export function RowInlineEditor({
  details,
  disabled,
  onChange,
  onMore,
  moreUnavailable = false,
  quickPanel,
}: RowInlineEditorProps) {
  const [expiryReset, setExpiryReset] = useState(0);
  const [typing, setTyping] = useState(false);
  const isCount = details.qtyType === 'count';
  const isWeight = details.qtyType === 'weight';
  const amount = details.amount ?? (quickPanel ? 1 : 500);
  const unit = details.unit ?? 'g';

  function update(next: BatchEntryDetails, quantitySelected?: boolean, categoryChosen?: boolean) {
    if (quickPanel) onChange(next, quantitySelected ?? quickPanel.quantitySelected, categoryChosen);
    else onChange(next);
  }

  function chooseLevel(choice: QuickLevelChoice) {
    if (isEditableTarget(document.activeElement)) blurActiveElement();
    update(choice === 'unopened'
      ? { ...details, qtyType: 'count' }
      : { ...details, qtyType: 'level', count: 1, level: choice }, true);
  }

  function changeCount(count: number) {
    if (!(document.activeElement instanceof HTMLInputElement)
      || document.activeElement.dataset.stepperInput !== 'true') {
      blurActiveElement();
    }
    update({ ...details, count }, true);
  }

  function changeWeight(amount: number) {
    if (!(document.activeElement instanceof HTMLInputElement)
      || document.activeElement.dataset.stepperInput !== 'true') {
      blurActiveElement();
    }
    update({ ...details, amount, unit: details.unit ?? 'g' }, true);
  }

  function changeExpiry(expiresOn: string) {
    update({
      ...details,
      expiresOn: expiresOn || null,
      dateKind: nextDateKind(expiresOn, details.expiresOn, details.dateKind),
    });
  }

  function changeQuantityType(qtyType: BatchEntryDetails['qtyType']) {
    if (qtyType === details.qtyType) return;
    update({
      ...details,
      qtyType,
      ...(qtyType === 'weight'
        ? { amount, unit }
        : {}),
    }, false);
  }

  return (
    <div
      className={`sk-quick-entry flex flex-col gap-3 [&_.sk-segctl_button]:min-h-14 [&_.sk-segctl_button]:min-w-12 [&_input]:min-h-14 [&_input]:min-w-12 [&_select]:min-h-14 [&_select]:min-w-12${quickPanel ? '' : ' border-t border-border pt-3'}`}
      onFocusCapture={(event) => setTyping(isEditableTarget(event.target))}
      onBlurCapture={(event) => setTyping(
        event.currentTarget.contains(event.relatedTarget) && isEditableTarget(event.relatedTarget),
      )}
    >
      {typing && <p className="m-0 sk-small" role="status">Skanner pausad medan du skriver</p>}
      <AddSheet
        key={expiryReset}
        expiresOn={details.expiresOn ?? ''}
        dateKind={details.dateKind}
        disabled={disabled}
        onExpiry={changeExpiry}
        allowNone={!quickPanel}
        onDateKind={(dateKind) => update({ ...details, dateKind })}
        quantity={<>
          {quickPanel && (
            <fieldset className="m-0 border-0 p-0" disabled={disabled} aria-invalid={!quickPanel.quantitySelected}>
              <legend className="sk-field-label">Mängd</legend>
              <SegmentedControl
                label={`Mängdtyp för ${quickPanel.name}`}
                options={[
                  { value: 'level', label: 'Nivå' },
                  { value: 'count', label: 'Antal' },
                  { value: 'weight', label: 'g/ml' },
                ]}
                value={details.qtyType}
                onChange={changeQuantityType}
              />
            </fieldset>
          )}
          {(!isWeight && (!quickPanel || !isCount)) && (
            <QuickLevelPicker
              disabled={disabled}
              includeCountChoice={!quickPanel}
              onChoose={chooseLevel}
              selected={quickPanel && !quickPanel.quantitySelected
                ? null
                : isCount ? 'unopened' : details.level as QuickLevelChoice}
            />
          )}
          {(isCount || isWeight) && (
            <fieldset className="m-0 flex min-w-0 flex-col gap-2 border-0 p-0" disabled={disabled}>
              <legend className="sk-field-label">{isCount ? 'Antal' : 'Mängd'}</legend>
              {quickPanel && isWeight && (
                <SegmentedControl
                  label={`Enhet för ${quickPanel.name}`}
                  options={[
                    { value: 'g', label: 'g' },
                    { value: 'ml', label: 'ml' },
                  ]}
                  value={unit}
                  onChange={(nextUnit) => update({ ...details, unit: nextUnit })}
                />
              )}
              <Stepper
                label={isCount ? (quickPanel ? `Antal för ${quickPanel.name}` : 'Antal') : 'Mängd'}
                value={isCount ? details.count : amount}
                min={1}
                max={isCount ? 1000 : undefined}
                step={isCount ? 1 : 50}
                onChange={isCount ? changeCount : changeWeight}
                unit={isCount ? 'st' : unit}
              />
              {quickPanel && !quickPanel.quantitySelected && (
                <Button
                  variant="secondary"
                  className="min-h-14 min-w-12 self-start"
                  disabled={disabled}
                  onClick={() => isCount ? changeCount(details.count) : changeWeight(amount)}
                >
                  Använd {isCount ? `${details.count} st` : `${amount} ${unit}`}
                </Button>
              )}
            </fieldset>
          )}
          {quickPanel && !quickPanel.quantitySelected && (
            <p className="m-0 sk-small text-status-expired" role="alert">Välj mängd</p>
          )}
        </>}
        placement={quickPanel && (
          <>
            <fieldset className="m-0 min-w-0 border-0 p-0" disabled={disabled} aria-invalid={quickPanel.missingPlace}>
              <legend className="sk-field-label">Plats</legend>
              <Chips
                scroll
                label={`Plats för ${quickPanel.name}`}
                options={quickPanel.places.map((place) => ({ value: place.id, label: place.name }))}
                value={details.placeId ?? ''}
                onChange={(placeId) => update({ ...details, placeId: placeId || null })}
              />
              {quickPanel.missingPlace && <p className="m-0 sk-small text-status-expired" role="alert">Välj plats</p>}
            </fieldset>
            <fieldset className="m-0 min-w-0 border-0 p-0" disabled={disabled} aria-invalid={quickPanel.missingCategory}>
              <legend className="sk-field-label">Kategori</legend>
              <Chips
                scroll
                label={`Kategori för ${quickPanel.name}`}
                options={categories}
                value={quickPanel.missingCategory ? '' : details.category}
                onChange={(category) => {
                  if (category) update({ ...details, category }, undefined, true);
                }}
              />
              {quickPanel.missingCategory && <p className="m-0 sk-small text-status-expired" role="alert">Välj kategori</p>}
            </fieldset>
          </>
        )}
      >
        {quickPanel && (
          <Button
            variant="secondary"
            className="mt-2 min-h-14 min-w-12"
            disabled={disabled}
            onClick={() => {
              setExpiryReset((reset) => reset + 1);
              changeExpiry('');
            }}
          >
            Rensa
          </Button>
        )}
      </AddSheet>
      {quickPanel ? (
        <div className="grid grid-cols-2 gap-2">
          <Button
            className="min-h-14 min-w-12"
            disabled={disabled || !quickPanel.quantitySelected || quickPanel.missingPlace || quickPanel.missingCategory}
            onClick={quickPanel.onComplete}
          >
            Klar
          </Button>
          <Button variant="secondary" className="min-h-14 min-w-12" disabled={disabled} onClick={quickPanel.onLater}>
            Fyll i senare
          </Button>
        </div>
      ) : null}
      {(onMore || !quickPanel) && (
        <Button variant="secondary" className="min-h-14 min-w-12" disabled={disabled || moreUnavailable} onClick={() => {
          blurActiveElement();
          onMore?.();
        }}>{moreUnavailable ? 'Fler val när uppslaget är klart' : 'Fler val'}</Button>
      )}
    </div>
  );
}
