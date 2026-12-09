import { describe, expect, it } from 'vitest';
import { SUBSTITUTE_GROUPS, findSubstitute } from './substitutes';

describe('SUBSTITUTE_GROUPS', () => {
  it('innehåller icke-tomma grupper med normaliserade namn och svenska tecken', () => {
    expect(SUBSTITUTE_GROUPS.length).toBeGreaterThan(0);
    for (const group of SUBSTITUTE_GROUPS) {
      expect(group.length).toBeGreaterThanOrEqual(2);
      for (const member of group) {
        expect(member).toBe(member.toLocaleLowerCase('sv').trim());
        expect(member.length).toBeGreaterThan(0);
      }
    }

    expect(SUBSTITUTE_GROUPS).toContainEqual([
      'grädde',
      'matlagningsgrädde',
      'vispgrädde',
      'crème fraiche',
      'creme fraiche',
    ]);
    expect(SUBSTITUTE_GROUPS).toContainEqual(['lök', 'gul lök', 'rödlök', 'schalottenlök']);
  });
});

describe('findSubstitute', () => {
  it('hittar en ersättare i samma grupp och behåller skiftläget från lagret', () => {
    const pantry = ['Mjölk', 'Matlagningsgrädde', 'Ägg'];
    expect(findSubstitute('Grädde', pantry)).toBe('Matlagningsgrädde');
  });

  it('normaliserar skiftläge, skiljetecken och extra mellanslag vid matchning', () => {
    const pantry = ['  RÖDLÖK, ', 'Mjöl'];
    expect(findSubstitute('  Gul-lök! ', pantry)).toBe('  RÖDLÖK, ');
  });

  it('returnerar inte exakt samma ingrediens utan väljer en annan i gruppen', () => {
    expect(findSubstitute('Grädde', ['Grädde'])).toBeNull();
    expect(findSubstitute('Grädde', ['Grädde', 'Vispgrädde'])).toBe('Vispgrädde');
  });

  it('returnerar null när ingrediensen saknar grupp eller inga ersättare finns i lagret', () => {
    expect(findSubstitute('Saffran', ['Gurkmeja', 'Matlagningsgrädde'])).toBeNull();
    expect(findSubstitute('Grädde', ['Mjölk', 'Smör'])).toBeNull();
    expect(findSubstitute('   ', ['Matlagningsgrädde'])).toBeNull();
    expect(findSubstitute('Grädde', ['   ', '!!!'])).toBeNull();
  });

  it('respekterar isAllowed och hoppar över avvisade ersättare', () => {
    const pantry = ['Vispgrädde', 'Crème fraiche'];

    // Avvisar första alternativet men accepterar nästa tillåtna i lagret.
    expect(
      findSubstitute('Grädde', pantry, {
        isAllowed: (name) => name !== 'Vispgrädde',
      }),
    ).toBe('Crème fraiche');

    // Returnerar null när alla matchande ersättare avvisas.
    expect(
      findSubstitute('Grädde', pantry, {
        isAllowed: () => false,
      }),
    ).toBeNull();
  });

  it('bevarar å, ä och ö vid matchning av namn', () => {
    expect(findSubstitute('Lök', ['Lok'])).toBeNull();
    expect(findSubstitute('Lök', ['Rödlök'])).toBe('Rödlök');
    expect(findSubstitute('Smör', ['Smor', 'Margarin'])).toBe('Margarin');
    expect(findSubstitute('Röd paprika', ['Grön paprika'])).toBe('Grön paprika');
  });
});
