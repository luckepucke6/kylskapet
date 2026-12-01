import type { CSSProperties } from 'react';
import { Icon, type IconName } from '../../icons';
import { Illustration, type IllustrationName } from '../../illustrations';

export type PantryPlace = 'Kyl' | 'Frys' | 'Skafferi' | 'Kryddhylla' | 'Fruktskål' | 'Egen plats';

export interface PlaceCardProps {
  plats: PantryPlace | string;
  antalVaror: number;
  antalSnart?: number;
  onClick?: () => void;
}

const placeStyles: Record<string, { color: string; icon: IconName; ill: IllustrationName }> = {
  kyl: { color: 'var(--color-place-fridge)', icon: 'fridge', ill: 'fridge' },
  frys: { color: 'var(--color-place-freezer)', icon: 'freezer', ill: 'freezer' },
  skafferi: { color: 'var(--color-place-pantry)', icon: 'pantry', ill: 'pantry' },
  kryddor: { color: 'var(--color-place-spice)', icon: 'spice', ill: 'spice' },
  kryddhylla: { color: 'var(--color-place-spice)', icon: 'spice', ill: 'spice' },
  fruktskål: { color: 'var(--color-place-fruit)', icon: 'fruitbowl', ill: 'fruit' },
  'egen plats': { color: 'var(--color-place-custom-1)', icon: 'cabinet', ill: 'empty-pantry' },
};

export function PlaceCard({ plats, antalVaror, antalSnart = 0, onClick }: PlaceCardProps) {
  const place = placeStyles[plats.toLocaleLowerCase('sv')] ?? placeStyles['egen plats'];
  const status = antalSnart > 0 ? `${antalSnart} går ut snart` : 'Allt ok';

  return (
    <button
      type="button"
      className="sk-place"
      style={{ '--place': place.color } as CSSProperties}
      onClick={onClick}
    >
      <span className="sk-place__top">
        <span className="sk-icon sk-icon--sm sk-icon--white" aria-hidden="true">
          <Icon name={place.icon} size={20} />
        </span>
      </span>
      <Illustration name={place.ill} />
      <span className="sk-place__text">
        <span className="sk-display">{antalVaror}</span>
        <span className="sk-place__name">{plats}</span>
        <span className="sk-place__sub">{status}</span>
      </span>
    </button>
  );
}
