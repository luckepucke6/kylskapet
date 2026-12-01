import { Icon, iconFor } from '../../icons';
import type { CSSProperties } from 'react';
import type { Level } from '../../lib/levels';
import { getLevelOpacityToken } from '../../lib/levels';
import { FadeImg } from '../Skeleton/FadeImg';

export type FoodCategory =
  | 'Mejeri'
  | 'Kött & fisk'
  | 'Frukt & grönt'
  | 'Torrvaror'
  | 'Kryddor & såser'
  | 'Fryst'
  | 'Bröd & bakat'
  | 'Dryck'
  | 'Övrigt';

export interface CategoryIconProps {
  category: FoodCategory | string;
  level?: Level;
  small?: boolean;
  /** Varunamn – ger en egen ikon (ägg, mjölk …) före kategorins ikon. */
  name?: string;
  imageUrl?: string;
  className?: string;
}

const categoryColors: Record<string, string> = {
  mejeri: 'var(--color-cat-dairy)',
  'kött & fisk': 'var(--color-cat-meat)',
  'frukt & grönt': 'var(--color-cat-produce)',
  torrvaror: 'var(--color-cat-dry)',
  'kryddor & såser': 'var(--color-cat-spice)',
  fryst: 'var(--color-cat-frozen)',
  'bröd & bakat': 'var(--color-cat-bread)',
  dryck: 'var(--color-cat-drink)',
  övrigt: 'var(--color-cat-other)',
};

export function CategoryIcon({
  category,
  name,
  level = 4,
  small = false,
  imageUrl,
  className = '',
}: CategoryIconProps) {
  const color = categoryColors[category.toLocaleLowerCase('sv')] ?? categoryColors.övrigt;
  const style = {
    '--cat': level === 0 ? 'var(--color-cat-other)' : color,
    '--lvl': getLevelOpacityToken(level),
  } as CSSProperties;

  return (
    <span
      className={`sk-icon${small ? ' sk-icon--sm' : ''} ${className}`.trim()}
      style={style}
      aria-hidden="true"
    >
      {imageUrl ? <FadeImg src={imageUrl} alt="" /> : <Icon name={iconFor(name, category)} size={small ? 20 : 24} />}
    </span>
  );
}
