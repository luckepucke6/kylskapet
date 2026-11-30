import type { Level } from '../../lib/levels';

export interface QuickAddDraft {
  name: string;
  qty_type: 'level' | 'count' | 'weight';
  level: Level | null;
  count: number | null;
  amount: number | null;
  unit: 'g' | 'ml' | null;
}

function defaultDraft(name: string): QuickAddDraft {
  return { name, qty_type: 'level', level: 4, count: null, amount: null, unit: null };
}

/** Delar varor men behåller decimaltecken som står mellan siffror. */
export function parseQuickAdd(value: string): QuickAddDraft[] {
  return value
    .split(/(?<!\d),(?!\d)/u)
    .map((part) => part.trim())
    .filter(Boolean)
    .map((part) => {
      const weighted = /^(\d+(?:[.,]\d+)?)\s*(kg|g|ml|dl|l)\s+(.+)$/i.exec(part);
      if (weighted && weighted[3].trim()) {
        const quantity = Number(weighted[1].replace(',', '.'));
        const unit = weighted[2].toLocaleLowerCase('sv');
        if (quantity > 0) {
          const convert = unit === 'kg' ? 1000 : unit === 'dl' ? 100 : unit === 'l' ? 1000 : 1;
          return {
            name: weighted[3].trim(),
            qty_type: 'weight',
            level: null,
            count: null,
            amount: quantity * convert,
            unit: unit === 'g' || unit === 'kg' ? 'g' : 'ml',
          };
        }
        return defaultDraft(weighted[3].trim());
      }

      const counted = /^(\d+(?:[.,]\d+)?)\s*(?:(?:st|styck|stycken|stk)\s+)?(.+)$/i.exec(part);
      if (counted && counted[2].trim()) {
        const count = Number(counted[1].replace(',', '.'));
        if (count > 0) {
          return {
            name: counted[2].trim(),
            qty_type: 'count',
            level: null,
            count,
            amount: null,
            unit: null,
          };
        }
        return defaultDraft(counted[2].trim());
      }
      return defaultDraft(part);
    });
}
