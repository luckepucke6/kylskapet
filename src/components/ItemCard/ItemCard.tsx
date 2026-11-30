import { ShoppingCart } from '@phosphor-icons/react';
import { Button } from '../Button';
import { CategoryIcon, type FoodCategory } from '../CategoryIcon';
import { DateStatusPill } from '../DateStatusPill';
import { LevelIndicator } from '../LevelIndicator';
import { getLevelLabel, type Level } from '../../lib/levels';

export interface ItemCardProps {
  namn: string;
  kategori: FoodCategory | string;
  plats: string;
  nivå?: Level;
  mängd?: string;
  utgångsdatum?: string | Date | null;
  bildUrl?: string;
  onLevelChange?: (level: Level) => void;
  onAddToList?: () => void;
  onClick?: () => void;
}

export function ItemCard({
  namn,
  kategori,
  plats,
  nivå,
  mängd,
  utgångsdatum,
  bildUrl,
  onLevelChange,
  onAddToList,
  onClick,
}: ItemCardProps) {
  const displayLevel = nivå ?? 4;
  return (
    <article
      className={`sk-item${nivå === 0 ? ' sk-item--out' : ''}`}
      onClick={(event) => {
        if (event.target instanceof Element && event.target.closest('button')) return;
        onClick?.();
      }}
    >
      <CategoryIcon category={kategori} level={displayLevel} imageUrl={bildUrl} />
      <button
        type="button"
        className="sk-item__text min-w-0 border-0 bg-transparent p-0 text-left font-[inherit]"
        onClick={onClick}
        aria-label={`Redigera ${namn}`}
      >
        <span className="sk-title-3">{namn}</span>
        <span className="sk-item__meta">
          <span className="sk-small">
            {plats} · {nivå !== undefined ? getLevelLabel(nivå) : mängd}
          </span>
          {utgångsdatum != null && <DateStatusPill date={utgångsdatum} />}
        </span>
      </button>
      {nivå === 0 && onAddToList ? (
        <Button variant="soft" className="sk-item__list-button" onClick={onAddToList}>
          <ShoppingCart weight="bold" aria-hidden="true" />
          Lista
        </Button>
      ) : nivå !== undefined && onLevelChange ? (
        <LevelIndicator level={nivå} onLevelChange={onLevelChange} />
      ) : null}
    </article>
  );
}
