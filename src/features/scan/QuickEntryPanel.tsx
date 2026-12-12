import { useEffect, useRef, useState } from 'react';
import { Button } from '../../components/Button';
import { ExpiryPicker } from '../../components/Choice';
import type { Product } from '../products/types';
import type { BatchRow } from './batchQueue';
import { QuickLevelPicker, type QuickLevelChoice } from './QuickLevelPicker';

interface QuickEntryPanelProps {
  row: BatchRow;
  product: Product;
  waiting: number;
  disabled: boolean;
  onLevel: (id: string, choice: QuickLevelChoice) => void;
  onExpiry: (id: string, date: string) => void;
  onSkipExpiry: (id: string) => void;
}

export function QuickEntryPanel({
  row,
  product,
  waiting,
  disabled,
  onLevel,
  onExpiry,
  onSkipExpiry,
}: QuickEntryPanelProps) {
  const [dateChoices, setDateChoices] = useState(false);
  const expiryRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setDateChoices(false);
  }, [row.id]);

  useEffect(() => {
    if (!dateChoices) return;
    expiryRef.current?.querySelector<HTMLButtonElement>('.sk-chips button')?.focus();
  }, [dateChoices]);

  function saveExpiry(date: string) {
    if (!date) return;
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
    onExpiry(row.id, date);
  }

  return (
    <section className="sk-quick-entry flex flex-col gap-2" aria-label="Snabbifyllning">
      <div className="flex items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2">
          {product.imageUrl && <img src={product.imageUrl} alt="" className="h-10 w-10 rounded-lg object-cover" />}
          <p className="m-0 truncate font-semibold">{product.name}</p>
        </div>
        <span className="sk-small">{waiting} till väntar</span>
      </div>
      {row.quick === 'level' ? (
        <QuickLevelPicker disabled={disabled} onChoose={(choice) => onLevel(row.id, choice)} />
      ) : dateChoices ? (
        <div ref={expiryRef}>
          <ExpiryPicker value="" onChange={saveExpiry} allowNone={false} />
        </div>
      ) : (
        <div className="sk-quick-expiry grid grid-cols-2 gap-2">
          <Button variant="secondary" disabled={disabled} onClick={() => setDateChoices(true)}>Finns</Button>
          <Button variant="secondary" disabled={disabled} onClick={() => onSkipExpiry(row.id)}>Finns inte</Button>
        </div>
      )}
    </section>
  );
}
