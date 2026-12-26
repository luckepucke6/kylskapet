import type {
  CSSProperties,
  MouseEventHandler,
  PointerEventHandler,
  TouchEventHandler,
} from 'react';
import { motion } from 'motion/react';
import { Icon } from '../../icons';
import { Illustration } from '../../illustrations';
import { getPlaceLook } from '../../lib/placeLook';
import { duration, ease, useReducedMotion } from '../../motion';
import { useCountUp } from '../Motion/useCountUp';

export type PantryPlace = 'Kyl' | 'Frys' | 'Skafferi' | 'Fruktskål' | 'Egen plats';

export interface PlaceCardProps {
  plats: PantryPlace | string;
  antalVaror: number;
  antalSnart?: number;
  antalPasserat?: number;
  transitionId?: string;
  transitionBack?: boolean;
  onClick?: () => void;
  onPointerDown?: PointerEventHandler<HTMLButtonElement>;
  onTouchStart?: TouchEventHandler<HTMLButtonElement>;
  onMouseEnter?: MouseEventHandler<HTMLButtonElement>;
}

export function PlaceCard({
  plats,
  antalVaror,
  antalSnart = 0,
  antalPasserat = 0,
  transitionId,
  transitionBack = false,
  onClick,
  onPointerDown,
  onTouchStart,
  onMouseEnter,
}: PlaceCardProps) {
  const place = getPlaceLook(plats);
  const hasExpiryStatus = antalSnart > 0 || antalPasserat > 0;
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
      style={{ '--place': place.color, '--place-on': place.onColor, background: 'transparent' } as CSSProperties}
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
      <Illustration name={place.illustration} />
      <span className="sk-place__text">
        <span className="sk-display">{count}</span>
        <motion.span
          className="sk-place__name"
          layoutId={transitionId && !reduced ? `place-${transitionId}-title` : undefined}
          transition={transition}
        >
          {plats}
        </motion.span>
        <span className="flex flex-wrap">
          {antalPasserat > 0 && (
            <span className="sk-pill sk-pill--expired">
              <Icon name="warning" />
              {antalPasserat} datum passerat
            </span>
          )}
          {antalSnart > 0 ? (
            <span className="sk-pill sk-pill--soon">
              <Icon name="clock" />
              {antalSnart} går ut snart
            </span>
          ) : !hasExpiryStatus ? (
            <span className="sk-pill sk-pill--ok">
              <Icon name="check" />
              Allt ok
            </span>
          ) : null}
        </span>
      </span>
    </motion.button>
  );
}
