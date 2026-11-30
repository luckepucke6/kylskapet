import {
  Bread,
  Carrot,
  Cheese,
  Coffee,
  DotsThreeCircle,
  Fish,
  Grains,
  Pepper,
  Snowflake,
} from '@phosphor-icons/react';
import type { CSSProperties } from 'react';
import type { Level } from '../../lib/levels';
import { getLevelOpacityToken } from '../../lib/levels';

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
  imageUrl?: string;
  className?: string;
}

const categories: Record<string, { icon: typeof Cheese; color: string }> = {
  mejeri: { icon: Cheese, color: 'var(--color-cat-dairy)' },
  'kött & fisk': { icon: Fish, color: 'var(--color-cat-meat)' },
  'frukt & grönt': { icon: Carrot, color: 'var(--color-cat-produce)' },
  torrvaror: { icon: Grains, color: 'var(--color-cat-dry)' },
  'kryddor & såser': { icon: Pepper, color: 'var(--color-cat-spice)' },
  fryst: { icon: Snowflake, color: 'var(--color-cat-frozen)' },
  'bröd & bakat': { icon: Bread, color: 'var(--color-cat-bread)' },
  dryck: { icon: Coffee, color: 'var(--color-cat-drink)' },
  övrigt: { icon: DotsThreeCircle, color: 'var(--color-cat-other)' },
};

export function CategoryIcon({
  category,
  level = 4,
  small = false,
  imageUrl,
  className = '',
}: CategoryIconProps) {
  const selected = categories[category.toLocaleLowerCase('sv')] ?? categories.övrigt;
  const Icon = selected.icon;
  const style = {
    '--cat': level === 0 ? 'var(--color-cat-other)' : selected.color,
    '--lvl': getLevelOpacityToken(level),
  } as CSSProperties;

  return (
    <span
      className={`sk-icon${small ? ' sk-icon--sm' : ''} ${className}`.trim()}
      style={style}
      aria-hidden="true"
    >
      {imageUrl ? <img src={imageUrl} alt="" /> : <Icon weight="bold" />}
    </span>
  );
}
