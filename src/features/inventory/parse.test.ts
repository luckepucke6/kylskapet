import { describe, expect, it } from 'vitest';
import { parseQuickAdd } from './parse';

describe('parseQuickAdd', () => {
  it('tolkar separata varor och antal', () => {
    expect(parseQuickAdd('mjölk, 6 ägg, pasta')).toEqual([
      { name: 'mjölk', qty_type: 'level', level: 4, count: null, amount: null, unit: null },
      { name: 'ägg', qty_type: 'count', level: null, count: 6, amount: null, unit: null },
      { name: 'pasta', qty_type: 'level', level: 4, count: null, amount: null, unit: null },
    ]);
  });

  it('rensar tomma delar och blanksteg', () => {
    expect(parseQuickAdd('  ris, , 2 burkar bönor  ')).toEqual([
      { name: 'ris', qty_type: 'level', level: 4, count: null, amount: null, unit: null },
      { name: 'burkar bönor', qty_type: 'count', level: null, count: 2, amount: null, unit: null },
    ]);
  });

  it('returnerar en tom lista för tom inmatning', () => {
    expect(parseQuickAdd(' ,  ')).toEqual([]);
  });

  it('tolkar vikt och räknade varor med enhet', () => {
    expect(parseQuickAdd('500 g köttfärs, 6 st ägg')).toEqual([
      { name: 'köttfärs', qty_type: 'weight', level: null, count: null, amount: 500, unit: 'g' },
      { name: 'ägg', qty_type: 'count', level: null, count: 6, amount: null, unit: null },
    ]);
  });

  it('behåller decimalkomma och konverterar viktprefix', () => {
    expect(parseQuickAdd('1,5 l mjölk, 0,5 kg mjöl')).toEqual([
      { name: 'mjölk', qty_type: 'weight', level: null, count: null, amount: 1500, unit: 'ml' },
      { name: 'mjöl', qty_type: 'weight', level: null, count: null, amount: 500, unit: 'g' },
    ]);
  });

  it('tolkar noll som vanlig lagervara, inte som slutkörd mängd', () => {
    expect(parseQuickAdd('0 ägg')).toEqual([
      { name: 'ägg', qty_type: 'level', level: 4, count: null, amount: null, unit: null },
    ]);
  });
});
