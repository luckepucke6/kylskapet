import { Button } from '../../components/Button';
import { ExpiryPicker, Stepper } from '../../components/Choice';
import type { BatchEntryDetails } from './batchQueue';
import { QuickLevelPicker, type QuickLevelChoice } from './QuickLevelPicker';

interface RowInlineEditorProps {
  details: BatchEntryDetails;
  disabled: boolean;
  onChange: (details: BatchEntryDetails) => void;
  onMore: () => void;
}

function blurActiveElement() {
  if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
}

export function RowInlineEditor({ details, disabled, onChange, onMore }: RowInlineEditorProps) {
  function chooseLevel(choice: QuickLevelChoice) {
    blurActiveElement();
    onChange(choice === 'unopened'
      ? { ...details, qtyType: 'count' }
      : { ...details, qtyType: 'level', count: 1, level: choice });
  }

  function changeCount(count: number) {
    if (!(document.activeElement instanceof HTMLInputElement)
      || document.activeElement.dataset.stepperInput !== 'true') {
      blurActiveElement();
    }
    onChange({ ...details, count });
  }

  function changeWeight(amount: number) {
    if (!(document.activeElement instanceof HTMLInputElement)
      || document.activeElement.dataset.stepperInput !== 'true') {
      blurActiveElement();
    }
    onChange({ ...details, amount, unit: details.unit ?? 'g' });
  }

  function changeExpiry(expiresOn: string) {
    blurActiveElement();
    onChange({ ...details, expiresOn: expiresOn || null });
  }

  return (
    <div className="sk-quick-entry flex flex-col gap-3 border-t border-border pt-3">
      {details.qtyType === 'count' || details.qtyType === 'level' ? (
        <QuickLevelPicker
          disabled={disabled}
          onChoose={chooseLevel}
          selected={details.qtyType === 'level' ? (details.level as 1 | 2 | 3 | 4) : 'unopened'}
        />
      ) : (
        <fieldset className="m-0 border-0 p-0" disabled={disabled}>
          <legend className="sk-field-label">Mängd</legend>
          <Stepper
            label="Mängd"
            value={details.amount ?? 500}
            min={1}
            step={50}
            onChange={changeWeight}
            unit={details.unit ?? 'g'}
          />
        </fieldset>
      )}
      {details.qtyType === 'count' && (
        <fieldset className="m-0 border-0 p-0" disabled={disabled}>
          <legend className="sk-field-label">Antal</legend>
          <Stepper
            label="Antal"
            value={details.count}
            min={1}
            max={1000}
            onChange={changeCount}
            unit="st"
          />
        </fieldset>
      )}
      <fieldset className="m-0 min-w-0 border-0 p-0" disabled={disabled}>
        <legend className="sk-field-label">Bäst före</legend>
        <ExpiryPicker value={details.expiresOn ?? ''} onChange={changeExpiry} allowNone />
      </fieldset>
      <Button variant="secondary" className="min-h-14" disabled={disabled} onClick={() => {
        blurActiveElement();
        onMore();
      }}>Fler val</Button>
    </div>
  );
}
