import type { CSSProperties, KeyboardEvent, ReactNode } from 'react';
import { Icon } from '../../icons';
import type { Level } from '../../lib/levels';

function handleRadioGroupKeyDown(
  event: KeyboardEvent<HTMLButtonElement>,
  currentIndex: number,
  count: number,
  onSelectIndex: (nextIndex: number) => void,
) {
  if (count <= 0) return;
  let nextIndex: number | null = null;
  if (event.key === 'ArrowRight' || event.key === 'ArrowDown') {
    nextIndex = (currentIndex + 1) % count;
  } else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
    nextIndex = (currentIndex - 1 + count) % count;
  } else if (event.key === 'Home') {
    nextIndex = 0;
  } else if (event.key === 'End') {
    nextIndex = count - 1;
  }
  if (nextIndex === null) return;
  event.preventDefault();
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
  /** Färg på ikonbubblan (chips) eller bakgrund när vald (rutor). */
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
          style={{ '--tile-soft': option.color } as CSSProperties}
          onClick={() => onChange(option.value)}
          onKeyDown={(event) => handleRadioGroupKeyDown(event, index, options.length, (next) => onChange(options[next].value))}
        >
          {option.icon}
          <span>{option.label}</span>
          <span className="tick" aria-hidden="true"><Icon name="check" /></span>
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
          style={{ '--cat': option.color } as CSSProperties}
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
  unit?: string;
  label: string;
}

export function Stepper({ value, onChange, min = 0, max, step = 1, unit, label }: StepperProps) {
  return (
    <div className="sk-stepper" role="group" aria-label={label}>
      <button type="button" aria-label="Minska" disabled={value <= min} onClick={() => onChange(Math.max(min, value - step))}>
        <Icon name="minus" />
      </button>
      <output aria-live="polite">{value}{unit && <small> {unit}</small>}</output>
      <button type="button" aria-label="Öka" disabled={max !== undefined && value >= max} onClick={() => onChange(max === undefined ? value + step : Math.min(max, value + step))}>
        <Icon name="plus" />
      </button>
    </div>
  );
}

const levelLabels = ['Slut', '¼', '½', '¾', 'Full'];

export function LevelPicker({ level, onChange }: { level: Level; onChange: (level: Level) => void }) {
  return (
    <div className="sk-lvlpick" role="radiogroup" aria-label="Nivå">
      {levelLabels.map((text, index) => (
        <button
          key={text}
          type="button"
          role="radio"
          aria-checked={level === index}
          tabIndex={radioTabIndex(index, level)}
          className={level === index ? 'on' : ''}
          onClick={() => onChange(index as Level)}
          onKeyDown={(event) => handleRadioGroupKeyDown(event, index, levelLabels.length, (next) => onChange(next as Level))}
        >
          <span className="bar"><i style={{ height: `${index * 25}%` }} /></span>
          {text}
        </button>
      ))}
    </div>
  );
}
