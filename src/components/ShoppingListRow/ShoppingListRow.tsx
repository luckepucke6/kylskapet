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
        <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
          <path
            className="sk-check-path"
            d="m3 12 6 6L21 6"
            fill="none"
            stroke="var(--color-on-ink)"
            strokeWidth="3"
            strokeLinecap="butt"
            strokeLinejoin="miter"
          />
        </svg>
      </button>
      <div className="sk-shopping-row__text">
        <p className="sk-title-3"><span className="sk-strike">{namn}</span></p>
        <p className="sk-small">{description}</p>
      </div>
      {!checked && kategori && <CategoryIcon category={kategori} name={namn} small level={hemmaNivå ?? 4} />}
    </div>
  );
}
