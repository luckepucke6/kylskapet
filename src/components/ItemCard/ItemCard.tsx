import { useContext, useId } from 'react';
import { QueryClientContext } from '@tanstack/react-query';
import { useHousehold } from '../../features/auth/useHousehold';
import { useItemStaple } from '../../features/shopping/useItemStaple';
import { Icon } from '../../icons';
import { Button } from '../Button';
import { CategoryIcon, type FoodCategory } from '../CategoryIcon';
import { DateStatusPill } from '../DateStatusPill';
import { LevelIndicator } from '../LevelIndicator';
import { getLevelLabel, type Level, type LevelChoice } from '../../lib/levels';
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
  onLevelChange?: (level: LevelChoice) => void;
  onDeplete?: () => void;
  onAddToList?: () => void;
  onClick?: () => void;
}

function ItemStapleButton({ householdId, name }: { householdId: string; name: string }) {
  const { isStaple, disabled, error, setStaple } = useItemStaple(householdId, name);
  return (
    <>
      <Button
        variant={isStaple ? 'soft' : 'secondary'}
        aria-label={`Basvara för ${name}`}
        aria-pressed={isStaple}
        disabled={disabled}
        onClick={() => setStaple(!isStaple)}
      >
        Basvara
      </Button>
      {error && <span role="alert" className="sk-small">{error}</span>}
    </>
  );
}

function HouseholdStapleButton({ name }: { name: string }) {
  const { householdId } = useHousehold();
  return householdId ? <ItemStapleButton key={householdId} householdId={householdId} name={name} /> : null;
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
  onDeplete,
  onAddToList,
  onClick,
}: ItemCardProps) {
  const queryClient = useContext(QueryClientContext);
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
        <>
          <LevelIndicator level={nivå} onLevelChange={onLevelChange} />
          {onDeplete && <Button variant="secondary" onClick={onDeplete}>Slut</Button>}
        </>
      ) : null}
      {/* Lagerkort kan öppna en sparad vara. Demokorten har bara en liståtgärd. */}
      {onAddToList && onClick && queryClient && <HouseholdStapleButton key={namn} name={namn} />}
    </article>
  );
}
