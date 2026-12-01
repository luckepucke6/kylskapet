import type {
  CSSProperties,
  MouseEventHandler,
  PointerEventHandler,
  TouchEventHandler,
} from 'react';
import { motion } from 'motion/react';
import { Icon, type IconName } from '../../icons';
import { Illustration, type IllustrationName } from '../../illustrations';
import { duration, ease, useReducedMotion } from '../../motion';
import { useCountUp } from '../Motion/useCountUp';

export type PantryPlace = 'Kyl' | 'Frys' | 'Skafferi' | 'Kryddhylla' | 'Fruktskål' | 'Egen plats';

export interface PlaceCardProps {
  plats: PantryPlace | string;
  antalVaror: number;
  antalSnart?: number;
  transitionId?: string;
  transitionBack?: boolean;
  onClick?: () => void;
  onPointerDown?: PointerEventHandler<HTMLButtonElement>;
  onTouchStart?: TouchEventHandler<HTMLButtonElement>;
  onMouseEnter?: MouseEventHandler<HTMLButtonElement>;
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

export function PlaceCard({
  plats,
  antalVaror,
  antalSnart = 0,
  transitionId,
  transitionBack = false,
  onClick,
  onPointerDown,
  onTouchStart,
  onMouseEnter,
}: PlaceCardProps) {
  const place = placeStyles[plats.toLocaleLowerCase('sv')] ?? placeStyles['egen plats'];
  const status = antalSnart > 0 ? `${antalSnart} går ut snart` : 'Allt ok';
  const count = useCountUp(antalVaror);
  const reduced = useReducedMotion();
  const transition = {
    layout: {
      duration: transitionBack ? duration.back : duration.slow,
      ease: transitionBack ? ease.in : ease.out,
    },
  };

  return (
    <motion.button
      type="button"
      className="sk-place"
      style={{ '--place': place.color, background: 'transparent' } as CSSProperties}
      onClick={onClick}
      onPointerDown={onPointerDown}
      onTouchStart={onTouchStart}
      onMouseEnter={onMouseEnter}
    >
      <motion.span
        className="sk-place__background"
        aria-hidden="true"
        style={{ background: place.color }}
        layoutId={transitionId && !reduced ? `place-${transitionId}` : undefined}
        transition={transition}
      />
      <span className="sk-place__top">
        <span className="sk-icon sk-icon--sm sk-icon--white" aria-hidden="true">
          <Icon name={place.icon} size={20} />
        </span>
      </span>
      <Illustration name={place.ill} />
      <span className="sk-place__text">
        <span className="sk-display">{count}</span>
        <motion.span
          className="sk-place__name"
          layoutId={transitionId && !reduced ? `place-${transitionId}-title` : undefined}
          transition={transition}
        >
          {plats}
        </motion.span>
        <span className="sk-place__sub">{status}</span>
      </span>
    </motion.button>
  );
}
