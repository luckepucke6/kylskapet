import {
  ArrowUpRight,
  Cube,
  OrangeSlice,
  Package,
  Pepper,
  Snowflake,
  ThermometerCold,
} from '@phosphor-icons/react';
import type { CSSProperties, ReactNode } from 'react';

export type PantryPlace = 'Kyl' | 'Frys' | 'Skafferi' | 'Kryddhylla' | 'Fruktskål' | 'Egen plats';

export interface PlaceCardProps {
  plats: PantryPlace | string;
  antalVaror: number;
  antalSnart?: number;
  onClick?: () => void;
}

const placeStyles: Record<string, { color: string; icon: ReactNode }> = {
  kyl: { color: 'var(--color-place-fridge)', icon: <ThermometerCold weight="bold" /> },
  frys: { color: 'var(--color-place-freezer)', icon: <Snowflake weight="bold" /> },
  skafferi: { color: 'var(--color-place-pantry)', icon: <Package weight="bold" /> },
  kryddhylla: { color: 'var(--color-place-spice)', icon: <Pepper weight="bold" /> },
  fruktskål: { color: 'var(--color-place-fruit)', icon: <OrangeSlice weight="bold" /> },
  'egen plats': { color: 'var(--color-place-custom-1)', icon: <Cube weight="bold" /> },
};

export function PlaceCard({ plats, antalVaror, antalSnart = 0, onClick }: PlaceCardProps) {
  const place = placeStyles[plats.toLocaleLowerCase('sv')] ?? placeStyles['egen plats'];
  const status = antalSnart > 0 ? `${antalSnart} går ut snart` : 'Allt ok';

  return (
    <button
      type="button"
      className="sk-place-card"
      style={{ '--place': place.color } as CSSProperties}
      onClick={onClick}
    >
      <span className="sk-place-card__top">
        <span className="sk-icon sk-icon--sm sk-icon--white" aria-hidden="true">{place.icon}</span>
        <span className="sk-place-card__arrow" aria-hidden="true">
          <ArrowUpRight weight="bold" />
        </span>
      </span>
      <span className="sk-place-card__bottom">
        <span className="sk-display">{antalVaror}</span>
        <span className="sk-place-card__name">{plats}</span>
        <span className="sk-place-card__sub">{status}</span>
      </span>
    </button>
  );
}
