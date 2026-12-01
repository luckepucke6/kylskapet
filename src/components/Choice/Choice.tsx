import type { CSSProperties, ReactNode } from 'react';
import { Icon } from '../../icons';
import type { Level } from '../../lib/levels';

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
  return (
    <div className={`sk-tiles${stack ? ' sk-tiles--3' : ''}`} role="radiogroup" aria-label={label}>
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          role="radio"
          aria-checked={option.value === value}
          className={`sk-tile${stack ? ' sk-tile--stack' : ''}${option.value === value ? ' on' : ''}`}
          style={{ '--tile-soft': option.color } as CSSProperties}
          onClick={() => onChange(option.value)}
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
  return (
    <div className={`sk-chips${scroll ? ' sk-chips--scroll' : ''}`} role="radiogroup" aria-label={label}>
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          role="radio"
          aria-checked={option.value === value}
          className={`sk-chip${option.icon ? '' : ' sk-chip--plain'}${option.value === value ? ' on' : ''}`}
          style={{ '--cat': option.color } as CSSProperties}
          onClick={() => onChange(option.value)}
        >
          {option.icon && <span className="dot">{option.icon}</span>}
          {option.label}
        </button>
      ))}
    </div>
  );
}

export function SegmentedControl<T extends string>({ options, value, onChange, label }: GroupProps<T>) {
  return (
    <div className="sk-segctl" role="radiogroup" aria-label={label}>
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          role="radio"
          aria-checked={option.value === value}
          className={option.value === value ? 'on' : ''}
          onClick={() => onChange(option.value)}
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
          className={level === index ? 'on' : ''}
          onClick={() => onChange(index as Level)}
        >
          <span className="bar"><i style={{ height: `${index * 25}%` }} /></span>
          {text}
        </button>
      ))}
    </div>
  );
}
