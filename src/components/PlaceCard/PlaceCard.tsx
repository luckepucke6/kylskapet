import type {
  ReactNode,
  MouseEventHandler,
  PointerEventHandler,
  TouchEventHandler,
} from 'react';
import { motion } from 'motion/react';
import { PlaceSymbol } from '../PlaceSymbol/PlaceSymbol';
import { getPlaceLook } from '../../lib/placeLook';
import { duration, ease, useReducedMotion } from '../../motion';
import { useCountUp } from '../Motion/useCountUp';

export type PantryPlace = 'Kyl' | 'Frys' | 'Skafferi' | 'Fruktskål' | 'Egen plats';

export interface PlaceCardProps {
  plats: PantryPlace | string;
  antalVaror: number;
  antalSnart?: number;
  antalPasserat?: number;
  children?: ReactNode;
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
  children,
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
      onClick={onClick}
      onPointerDown={onPointerDown}
      onTouchStart={onTouchStart}
      onMouseEnter={onMouseEnter}
    >
      <motion.span
        className="sk-place__background"
        aria-hidden="true"
        style={{ background: place.color, color: place.color }}
        layoutId={transitionId && !reduced ? `place-${transitionId}` : undefined}
        transition={transition}
      >
        <PlaceSymbol icon={place.icon} />
      </motion.span>
      <span className="sk-place__text">
        <motion.span
          className="sk-place__name"
          layoutId={transitionId && !reduced ? `place-${transitionId}-title` : undefined}
          transition={transition}
        >
          {plats}
        </motion.span>
        <span className="sk-small">
          {count} {antalVaror === 1 ? 'vara' : 'varor'}
          {antalSnart > 0 ? (
            <> · <span className="sk-pill sk-pill--soon">{antalSnart} går ut snart</span></>
          ) : !hasExpiryStatus && !children ? (
            <> · <span className="sk-pill sk-pill--ok">Allt ok</span></>
          ) : null}
        </span>
        {antalPasserat > 0 && (
          <span className="sk-pill sk-pill--expired">{antalPasserat} datum passerat</span>
        )}
        {children}
      </span>
    </motion.button>
  );
}
