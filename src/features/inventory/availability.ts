import type { Item } from './types';

export function isAvailable(item: Item): boolean {
  if (item.qty_type === 'level') return (item.level ?? 0) > 0;
  if (item.qty_type === 'count') return (item.count ?? 0) > 0;
  return (item.amount ?? 0) > 0;
}
