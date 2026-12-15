import { useCallback, useEffect, useRef, useState } from 'react';
import { getLevelLabel, levelChoices, type LevelChoice } from '../../lib/levels';

interface QuickLevelPickerProps {
  disabled: boolean;
  onChoose: (choice: LevelChoice) => void;
  selected?: LevelChoice | null;
}

const choices = levelChoices.map((value) => ({ value, label: getLevelLabel(value), fill: value * 25 }));

export function QuickLevelPicker({
  disabled,
  onChoose,
  selected = null,
}: QuickLevelPickerProps) {
  const focusIndex = Math.max(0, choices.findIndex((choice) => choice.value === selected));
  const [dragging, setDragging] = useState(false);
  const [preview, setPreview] = useState<LevelChoice | null>(null);
  const pointerId = useRef<number | null>(null);
  const previewRef = useRef<LevelChoice | null>(null);

  const choiceAtPoint = useCallback((x: number, y: number): LevelChoice | null => {
    const target = document.elementFromPoint(x, y)?.closest<HTMLButtonElement>('[data-quick-level]');
    if (!target) return null;
    const value = target.dataset.quickLevel;
    return choices.find((level) => String(level.value) === value)?.value ?? null;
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
      if (choice && !disabled) onChoose(choice);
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
  }, [choiceAtPoint, disabled, dragging, onChoose]);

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
      ? (index + 1) % choices.length
      : event.key === 'ArrowLeft'
        ? (index - 1 + choices.length) % choices.length
        : event.key === 'Home'
          ? 0
          : event.key === 'End'
            ? choices.length - 1
            : null;
    if (next === null) return;
    event.preventDefault();
    event.stopPropagation();
    event.currentTarget.closest('[role="radiogroup"]')
      ?.querySelectorAll<HTMLButtonElement>('[role="radio"]')[next]?.focus();
  }

  return (
    <div
      className="sk-lvlpick sk-lvlpick--quick"
      role="radiogroup"
      aria-label="Nivå"
      onPointerDown={startDrag}
    >
      {choices.map((level, index) => (
        <button
          key={level.label}
          type="button"
          role="radio"
          data-quick-level={String(level.value)}
          aria-checked={(preview ?? selected) === level.value}
          aria-label={level.label}
          tabIndex={index === focusIndex ? 0 : -1}
          className={(preview ?? selected) === level.value ? 'on' : ''}
          disabled={disabled}
          onClick={(event) => {
            if (event.detail === 0) onChoose(level.value);
          }}
          onKeyDown={(event) => chooseFromKeyboard(event, index)}
        >
          <span className="bar"><i style={{ height: `${level.fill}%` }} /></span>
          {level.label}
        </button>
      ))}
    </div>
  );
}
