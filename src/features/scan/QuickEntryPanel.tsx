import { useCallback, useEffect, useRef, useState } from 'react';
import { Button } from '../../components/Button';
import { ExpiryPicker } from '../../components/Choice';
import type { Product } from '../products/types';
import type { BatchRow } from './batchQueue';

type QuickLevel = 'unopened' | 4 | 3 | 2 | 1;

interface QuickEntryPanelProps {
  row: BatchRow;
  product: Product;
  waiting: number;
  disabled: boolean;
  onLevel: (id: string, choice: QuickLevel) => void;
  onExpiry: (id: string, date: string) => void;
  onSkipExpiry: (id: string) => void;
}

const levels: { value: QuickLevel; label: string; fill: number }[] = [
  { value: 'unopened', label: 'Oöppnad', fill: 100 },
  { value: 4, label: 'Full', fill: 100 },
  { value: 3, label: '¾', fill: 75 },
  { value: 2, label: '½', fill: 50 },
  { value: 1, label: '¼', fill: 25 },
];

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
  const [dragging, setDragging] = useState(false);
  const [preview, setPreview] = useState<QuickLevel | null>(null);
  const pointerId = useRef<number | null>(null);
  const previewRef = useRef<QuickLevel | null>(null);
  const expiryRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setDateChoices(false);
    setPreview(null);
  }, [row.id]);

  useEffect(() => {
    if (!dateChoices) return;
    expiryRef.current?.querySelector<HTMLButtonElement>('.sk-chips button')?.focus();
  }, [dateChoices]);

  const saveLevel = useCallback((choice: QuickLevel) => {
    onLevel(row.id, choice);
  }, [onLevel, row.id]);

  const choiceAtPoint = useCallback((x: number, y: number): QuickLevel | null => {
    const target = document.elementFromPoint(x, y)?.closest<HTMLButtonElement>('[data-quick-level]');
    if (!target) return null;
    const value = target.dataset.quickLevel;
    return levels.find((level) => String(level.value) === value)?.value ?? null;
  }, []);

  useEffect(() => {
    if (!dragging) return undefined;
    function move(event: PointerEvent) {
      if (event.pointerId !== pointerId.current) return;
      event.preventDefault();
      const choice = choiceAtPoint(event.clientX, event.clientY);
      if (choice) {
        previewRef.current = choice;
        setPreview(choice);
      }
    }
    function finish(event: PointerEvent) {
      if (event.pointerId !== pointerId.current) return;
      const choice = choiceAtPoint(event.clientX, event.clientY) ?? previewRef.current;
      pointerId.current = null;
      previewRef.current = null;
      setPreview(null);
      setDragging(false);
      if (choice) saveLevel(choice);
    }
    function cancel(event: PointerEvent) {
      if (event.pointerId !== pointerId.current) return;
      pointerId.current = null;
      previewRef.current = null;
      setPreview(null);
      setDragging(false);
    }
    document.addEventListener('pointermove', move, { passive: false });
    document.addEventListener('pointerup', finish);
    document.addEventListener('pointercancel', cancel);
    return () => {
      document.removeEventListener('pointermove', move);
      document.removeEventListener('pointerup', finish);
      document.removeEventListener('pointercancel', cancel);
    };
  }, [choiceAtPoint, dragging, saveLevel]);

  function startDrag(event: React.PointerEvent<HTMLDivElement>) {
    if (disabled || event.button !== 0) return;
    const choice = choiceAtPoint(event.clientX, event.clientY);
    if (!choice) return;
    event.preventDefault();
    pointerId.current = event.pointerId;
    previewRef.current = choice;
    setPreview(choice);
    setDragging(true);
  }

  function chooseFromKeyboard(event: React.KeyboardEvent<HTMLButtonElement>, index: number) {
    const next = event.key === 'ArrowRight'
      ? (index + 1) % levels.length
      : event.key === 'ArrowLeft'
        ? (index - 1 + levels.length) % levels.length
        : event.key === 'Home'
          ? 0
          : event.key === 'End'
            ? levels.length - 1
            : null;
    if (next === null) return;
    event.preventDefault();
    event.stopPropagation();
    event.currentTarget.closest('[role="radiogroup"]')
      ?.querySelectorAll<HTMLButtonElement>('[role="radio"]')[next]?.focus();
  }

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
        <div
          className="sk-lvlpick sk-lvlpick--quick"
          role="radiogroup"
          aria-label="Nivå"
          onPointerDown={startDrag}
        >
          {levels.map((level, index) => (
            <button
              key={level.label}
              type="button"
              role="radio"
              data-quick-level={String(level.value)}
              aria-checked={preview === level.value}
              aria-label={level.label}
              tabIndex={index === 0 ? 0 : -1}
              className={preview === level.value ? 'on' : ''}
              disabled={disabled}
              onClick={(event) => {
                if (event.detail === 0) saveLevel(level.value);
              }}
              onKeyDown={(event) => chooseFromKeyboard(event, index)}
            >
              <span className="bar"><i style={{ height: `${level.fill}%` }} /></span>
              {level.label}
            </button>
          ))}
        </div>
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
