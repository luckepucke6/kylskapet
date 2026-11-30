import { Check } from '@phosphor-icons/react';
import type { Level } from '../../lib/levels';
import { getLevelLabel } from '../../lib/levels';
import { CategoryIcon, type FoodCategory } from '../CategoryIcon';

export interface ShoppingListRowProps {
  namn: string;
  kategori?: FoodCategory | string;
  hemmaNivå?: Level;
  hemmaText?: string;
  målplats?: string;
  checked?: boolean;
  storeMode?: boolean;
  onToggle?: () => void;
}

export function ShoppingListRow({
  namn,
  kategori,
  hemmaNivå,
  hemmaText,
  checked = false,
  storeMode = false,
  onToggle,
}: ShoppingListRowProps) {
  const atHome = hemmaText ?? (hemmaNivå === undefined ? 'inte hemma' : getLevelLabel(hemmaNivå).toLocaleLowerCase('sv'));
  const description = checked ? 'Avbockad' : `Hemma: ${atHome}`;

  return (
    <div className={`sk-shopping-row${checked ? ' is-done' : ''}${storeMode ? ' sk-shopping-row--store' : ''}`}>
      <button
        type="button"
        className="sk-shopping-row__check"
        aria-label={checked ? `Ångra avbockning av ${namn}` : `Bocka av ${namn}`}
        aria-pressed={checked}
        onClick={onToggle}
      >
        {checked && <Check weight="bold" aria-hidden="true" />}
      </button>
      <div className="sk-shopping-row__text">
        <p className="sk-title-3">{namn}</p>
        <p className="sk-small">{description}</p>
      </div>
      {checked ? (
        <span className="sk-pill sk-pill--ok"><Check weight="bold" aria-hidden="true" />Köpt</span>
      ) : (
        kategori && <CategoryIcon category={kategori} small level={hemmaNivå ?? 4} />
      )}
    </div>
  );
}
