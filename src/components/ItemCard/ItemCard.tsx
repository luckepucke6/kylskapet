import { useId } from 'react';
import { Icon } from '../../icons';
import { Button } from '../Button';
import { CategoryIcon, type FoodCategory } from '../CategoryIcon';
import { DateStatusPill } from '../DateStatusPill';
import { LevelIndicator } from '../LevelIndicator';
import { getLevelLabel, type Level } from '../../lib/levels';
import type { DateKind, PlaceKind } from '../../features/inventory/types';

export interface ItemCardProps {
  namn: string;
  kategori: FoodCategory | string;
  plats: string;
  nivå?: Level;
  mängd?: string;
  utgångsdatum?: string | Date | null;
  dateKind?: DateKind | null;
  placeKind?: PlaceKind;
  dateCategory?: string;
  now?: Date;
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
  dateKind,
  placeKind,
  dateCategory,
  now,
  bildUrl,
  onLevelChange,
  onAddToList,
  onClick,
}: ItemCardProps) {
  const displayLevel = nivå ?? 4;
  const dateStatusId = useId();
  const dateContext = dateCategory !== undefined || placeKind !== undefined || dateKind !== undefined
    ? { name: namn, category: dateCategory ?? kategori, placeKind, dateKind }
    : undefined;
  return (
    <article
      className={`sk-item${nivå === 0 ? ' sk-item--out' : ''}`}
      onClick={(event) => {
        if (event.target instanceof Element && event.target.closest('button')) return;
        onClick?.();
      }}
    >
      <CategoryIcon category={kategori} name={namn} level={displayLevel} imageUrl={bildUrl} />
      <button
        type="button"
        className="sk-item__text min-h-14 min-w-12! border-0 bg-transparent p-0 text-left font-[inherit]"
        onClick={onClick}
        aria-label={`Redigera ${namn}`}
        aria-describedby={dateStatusId}
      >
        <span className="sk-title-3">{namn}</span>
        <span className="sk-item__meta">
          <span className="sk-small">
            {plats} · {nivå !== undefined ? getLevelLabel(nivå) : mängd}
          </span>
          <DateStatusPill
            id={dateStatusId}
            date={utgångsdatum}
            now={now}
            item={dateContext}
          />
        </span>
      </button>
      {nivå === 0 && onAddToList ? (
        <Button variant="soft" className="sk-item__list-button" onClick={onAddToList}>
          <Icon name="cart" />
          Lista
        </Button>
      ) : nivå !== undefined && onLevelChange ? (
        <LevelIndicator level={nivå} onLevelChange={onLevelChange} />
      ) : null}
    </article>
  );
}
