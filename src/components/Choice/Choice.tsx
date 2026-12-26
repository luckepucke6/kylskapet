import { useEffect, useId, useState, type KeyboardEvent, type ReactNode } from 'react';
import { Icon } from '../../icons';
import { displayLevel, getLevelLabel, levelChoices, type Level, type LevelChoice } from '../../lib/levels';

function handleRadioGroupKeyDown(
  event: KeyboardEvent<HTMLButtonElement>,
  currentIndex: number,
  count: number,
  onSelectIndex: (nextIndex: number) => void,
) {
  if (count <= 0) return;
  let nextIndex: number | null = null;
  if (event.key === 'ArrowRight') {
    nextIndex = (currentIndex + 1) % count;
  } else if (event.key === 'ArrowLeft') {
    nextIndex = (currentIndex - 1 + count) % count;
  } else if (event.key === 'Home') {
    nextIndex = 0;
  } else if (event.key === 'End') {
    nextIndex = count - 1;
  }
  if (nextIndex === null) return;
  event.preventDefault();
  event.stopPropagation();
  onSelectIndex(nextIndex);
  const group = event.currentTarget.closest('[role="radiogroup"]');
  const radios = group?.querySelectorAll<HTMLButtonElement>('[role="radio"]');
  radios?.[nextIndex]?.focus();
}

function radioTabIndex(index: number, selectedIndex: number): 0 | -1 {
  const activeIndex = selectedIndex >= 0 ? selectedIndex : 0;
  return index === activeIndex ? 0 : -1;
}

export interface Option<T extends string> {
  value: T;
  label: string;
  icon?: ReactNode;
  /** Färg på ikonbubblan i chips. */
  color?: string;
}

interface GroupProps<T extends string> {
  options: Option<T>[];
  value: T;
  onChange: (value: T) => void;
  label: string;
}

export function ChoiceTiles<T extends string>({ options, value, onChange, label, stack }: GroupProps<T> & { stack?: boolean }) {
  const selectedIndex = options.findIndex((option) => option.value === value);
  return (
    <div className={`sk-tiles${stack ? ' sk-tiles--3' : ''}`} role="radiogroup" aria-label={label}>
      {options.map((option, index) => (
        <button
          key={option.value}
          type="button"
          role="radio"
          aria-checked={option.value === value}
          tabIndex={radioTabIndex(index, selectedIndex)}
          className={`sk-tile${stack ? ' sk-tile--stack' : ''}${option.value === value ? ' on' : ''}`}
          onClick={() => onChange(option.value)}
          onKeyDown={(event) => handleRadioGroupKeyDown(event, index, options.length, (next) => onChange(options[next].value))}
        >
          {option.icon && (
            <span className="sk-tile__icon" style={{ backgroundColor: option.color }}>{option.icon}</span>
          )}
          <span className="sk-tile__label">{option.label}</span>
          <span className="tick" aria-hidden="true"><Icon name="check" size={16} /></span>
        </button>
      ))}
    </div>
  );
}

export function Chips<T extends string>({ options, value, onChange, label, scroll }: GroupProps<T> & { scroll?: boolean }) {
  const selectedIndex = options.findIndex((option) => option.value === value);
  return (
    <div className={`sk-chips${scroll ? ' sk-chips--scroll' : ''}`} role="radiogroup" aria-label={label}>
      {options.map((option, index) => (
        <button
          key={option.value}
          type="button"
          role="radio"
          aria-checked={option.value === value}
          tabIndex={radioTabIndex(index, selectedIndex)}
          className={`sk-chip${option.icon ? '' : ' sk-chip--plain'}${option.value === value ? ' on' : ''}`}
          onClick={() => onChange(option.value)}
          onKeyDown={(event) => handleRadioGroupKeyDown(event, index, options.length, (next) => onChange(options[next].value))}
        >
          {option.icon && <span className="dot">{option.icon}</span>}
          {option.label}
        </button>
      ))}
    </div>
  );
}

export function SegmentedControl<T extends string>({ options, value, onChange, label }: GroupProps<T>) {
  const selectedIndex = options.findIndex((option) => option.value === value);
  return (
    <div className="sk-segctl" role="radiogroup" aria-label={label}>
      {options.map((option, index) => (
        <button
          key={option.value}
          type="button"
          role="radio"
          aria-checked={option.value === value}
          tabIndex={radioTabIndex(index, selectedIndex)}
          className={option.value === value ? 'on' : ''}
          onClick={() => onChange(option.value)}
          onKeyDown={(event) => handleRadioGroupKeyDown(event, index, options.length, (next) => onChange(options[next].value))}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

interface StepperProps {
  value: number;
  onChange: (value: number) => void;
  min?: number;
  max?: number;
  step?: number;
  decimal?: boolean;
  unit?: string;
  label: string;
}

export function Stepper({ value, onChange, min = 0, max, step = 1, decimal = false, unit, label }: StepperProps) {
  const [draft, setDraft] = useState(String(value));
  const [editing, setEditing] = useState(false);
  const descriptionId = useId();

  useEffect(() => {
    if (!editing) {
      setDraft(String(value));
    }
  }, [editing, value]);

  function clamp(next: number): number {
    const low = Math.max(min, next);
    return max === undefined ? low : Math.min(max, low);
  }

  function stepValue(next: number): number {
    if (Number.isInteger(step)) return clamp(next);

    // Små decimalsteg kan skrivas med exponent, som 1e-7.
    const [digits, exponent = '0'] = String(step).split('e');
    const places = (digits.split('.')[1]?.length ?? 0) - Number(exponent);
    if (places <= 100) return clamp(Number(next.toFixed(places)));

    // Flytta decimaltecknet om precisionen överskrider gränsen för toFixed.
    const shift = places - 100;
    const scaled = next * 10 ** shift;
    if (Math.abs(scaled) >= 1e21) return clamp(next);
    return clamp(Number(`${scaled.toFixed(100)}e-${shift}`));
  }

  function decrease() {
    const next = stepValue(value - step);
    setDraft(String(next));
    onChange(next);
  }

  function increase() {
    const next = stepValue(value + step);
    setDraft(String(next));
    onChange(next);
  }

  function parseDraft(text: string): number {
    return decimal ? Number.parseFloat(text) : Number.parseInt(text, 10);
  }

  function commitDraft() {
    const parsed = parseDraft(draft.trim());
    const next = Number.isNaN(parsed) ? min : clamp(parsed);
    setDraft(String(next));
    if (next !== value) onChange(next);
  }

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === 'ArrowRight' || event.key === '+' || event.key === '=') {
      event.preventDefault();
      event.stopPropagation();
      increase();
    } else if (event.key === 'ArrowLeft' || event.key === '-') {
      event.preventDefault();
      event.stopPropagation();
      decrease();
    } else if (event.key === 'Home') {
      event.preventDefault();
      event.stopPropagation();
      const next = clamp(min);
      setDraft(String(next));
      onChange(next);
    } else if (event.key === 'End' && max !== undefined) {
      event.preventDefault();
      event.stopPropagation();
      const next = clamp(max);
      setDraft(String(next));
      onChange(next);
    } else if (event.key === 'Enter') {
      commitDraft();
    }
  }

  return (
    <div className="sk-stepper" role="group" aria-label={label}>
      <button type="button" className="min-h-14 min-w-12" tabIndex={-1} aria-label="Minska" disabled={value <= min} onClick={decrease}>
        <Icon name="minus" />
      </button>
      <div className="sk-stepper__value">
        <span
          id={descriptionId}
          style={{
            position: 'absolute',
            width: '1px',
            height: '1px',
            padding: 0,
            margin: '-1px',
            overflow: 'hidden',
            clip: 'rect(0, 0, 0, 0)',
            whiteSpace: 'nowrap',
            border: 0,
          }}
        >
          ← → ändrar värdet
        </span>
        <input
          type="text"
          className="min-h-14 min-w-12"
          inputMode={decimal ? 'decimal' : 'numeric'}
          pattern={decimal ? '[0-9]*[.,]?[0-9]*' : '[0-9]*'}
          aria-label={label}
          aria-describedby={descriptionId}
          data-stepper-input="true"
          value={editing ? draft : String(value)}
          onFocus={(event) => {
            setEditing(true);
            setDraft(String(value));
            event.currentTarget.select();
          }}
          onBlur={() => {
            setEditing(false);
            commitDraft();
          }}
          onChange={(event) => {
            const text = event.target.value;
            let nextDraft = text.replace(/[^\d]/g, '');
            if (decimal) {
              // Det första kommat eller punkten skiljer heltal från decimaler.
              const [whole, fraction, ...rest] = text.replace(/[^\d.,]/g, '').split(/[.,]/);
              nextDraft = fraction === undefined ? whole : `${whole}.${fraction}${rest.join('')}`;
            }
            setDraft(nextDraft);
            const parsed = parseDraft(nextDraft);
            if (!Number.isNaN(parsed)) {
              onChange(clamp(parsed));
            }
          }}
          onKeyDown={handleKeyDown}
        />
        {unit && <small>{unit}</small>}
      </div>
      <button type="button" className="min-h-14 min-w-12" tabIndex={-1} aria-label="Öka" disabled={max !== undefined && value >= max} onClick={increase}>
        <Icon name="plus" />
      </button>
    </div>
  );
}

export function LevelPicker({ level, onChange }: { level: Level; onChange: (level: LevelChoice) => void }) {
  const selectedIndex = levelChoices.findIndex((value) => value === displayLevel(level));
  return (
    <div className="sk-lvlpick" role="radiogroup" aria-label="Nivå">
      {levelChoices.map((value, index) => (
        <button
          key={value}
          type="button"
          role="radio"
          aria-checked={selectedIndex === index}
          tabIndex={radioTabIndex(index, selectedIndex)}
          className={selectedIndex === index ? 'on' : ''}
          onClick={() => onChange(value)}
          onKeyDown={(event) => handleRadioGroupKeyDown(event, index, levelChoices.length, (next) => onChange(levelChoices[next]))}
        >
          <span className="bar"><i style={{ height: `${value * 25}%` }} /></span>
          {getLevelLabel(value)}
        </button>
      ))}
    </div>
  );
}
