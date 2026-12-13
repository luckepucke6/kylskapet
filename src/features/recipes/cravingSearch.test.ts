import { describe, expect, it } from 'vitest';
import type { PantryItem } from '../shopping/match';
import {
  CRAVING_SUGGESTIONS,
  expandCravingTerms,
  rankCravingHits,
  searchCandidates,
} from './cravingSearch';
import type { CandidateRecipe, Pantry, Profile } from './libraryMatch';

const noProfile: Profile = { allergies: [], diets: [], dislikes: [] };
const opts = { maxMissing: 3, showMore: false };

const makeItem = (name: string): PantryItem => ({
  id: `item-${name}`, household_id: 'home', place_id: 'fridge', name, category: 'other',
  qty_type: 'level', level: 2, count: null, amount: null, unit: null, expires_on: null,
  barcode: null, image_url: null, nutrition: null, created_at: '', updated_at: '',
});

const makeRecipe = (
  id: string,
  title: string,
  ingredients: string[],
  overrides: Partial<CandidateRecipe> = {},
): CandidateRecipe => ({
  id, source: 'library', title, category: 'dinner', portions: 2, minutes: 20, diets: [], tags: [],
  ingredients_parsed: ingredients.map((name) => ({ name, amount: 1, unit: 'dl', raw: `1 dl ${name}` })),
  ...overrides,
});

const emptyPantry: Pantry = { items: [], staples: [] };
const pantryOf = (...names: string[]): Pantry => ({ items: names.map(makeItem), staples: [] });

describe('expandCravingTerms', () => {
  it('lägger till relaterade termer för pasta', () => {
    const terms = expandCravingTerms('Pasta');
    expect(terms).toContain('pasta');
    expect(terms).toContain('spaghetti');
  });

  it('ger inga termer för tom sökning', () => {
    expect(expandCravingTerms('')).toEqual([]);
    expect(expandCravingTerms('   ')).toEqual([]);
  });

  it('har sökförslag', () => {
    expect(CRAVING_SUGGESTIONS).toContain('Pasta');
  });
});

describe('searchCandidates', () => {
  it('matchar titel, tagg och ingrediens', () => {
    const byTitle = makeRecipe('t', 'Pastasallad', ['Tomat']);
    const byTag = makeRecipe('g', 'Middag', ['Tomat'], { tags: ['pasta'] });
    const byIng = makeRecipe('i', 'Middag 2', ['Pasta']);
    const other = makeRecipe('o', 'Gröt', ['Havre']);
    const hits = searchCandidates([byTitle, byTag, byIng, other], 'Pasta').map((r) => r.id);
    expect(hits).toEqual(['t', 'g', 'i']);
  });

  it('hittar spaghetti som relaterad term till pasta', () => {
    const spag = makeRecipe('s', 'Spaghetti bolognese', ['Köttfärs']);
    expect(searchCandidates([spag], 'pasta')).toEqual([spag]);
  });
});

describe('rankCravingHits', () => {
  it('ger träff trots att pasta saknas hemma, med pasta i missing', () => {
    const r = rankCravingHits([makeRecipe('a', 'Pasta pesto', ['Pasta'])], 'pasta', emptyPantry, noProfile, opts);
    expect(r.hits).toHaveLength(1);
    expect(r.hits[0].score.missing).toEqual(['Pasta']);
  });

  it('fungerar med tomt lager', () => {
    const r = rankCravingHits([makeRecipe('a', 'Pasta', ['Pasta', 'Smör'])], 'pasta', emptyPantry, noProfile, opts);
    expect(r.matched).toBe(1);
    expect(r.hits[0].score.haveCount).toBe(0);
  });

  it('räknar grundvaror som salt som hemma', () => {
    const r = rankCravingHits([makeRecipe('a', 'Pasta', ['Pasta', 'Salt'])], 'pasta', pantryOf('Pasta'), noProfile, opts);
    expect(r.hits[0].score.haveCount).toBe(2);
    expect(r.hits[0].score.missing).toEqual([]);
  });

  it('blockerar glutenrecept vid glutenallergi', () => {
    const recipe = makeRecipe('a', 'Pasta', ['Pasta', 'Vetemjöl']);
    const r = rankCravingHits([recipe], 'pasta', pantryOf('Pasta'), { ...noProfile, allergies: ['Gluten'] }, opts);
    expect(r.matched).toBe(0);
    expect(r.hits).toEqual([]);
  });

  it('blockerar laktosrecept vid laktosfri kost', () => {
    const recipe = makeRecipe('a', 'Pasta med grädde', ['Pasta', 'Mjölk']);
    const r = rankCravingHits([recipe], 'pasta', pantryOf('Pasta'), { ...noProfile, diets: ['Laktosfri'] }, opts);
    expect(r.matched).toBe(0);
  });

  it('tar med sparade recept', () => {
    const saved = makeRecipe('s', 'Min pasta', ['Pasta'], { source: 'saved' });
    const r = rankCravingHits([saved], 'pasta', pantryOf('Pasta'), noProfile, opts);
    expect(r.hits[0].recipe.source).toBe('saved');
  });

  it('döljer träffar över maxMissing och visar dem med showMore', () => {
    const recipe = makeRecipe('a', 'Pasta', ['Pasta', 'A1', 'B2', 'C3', 'D4']);
    const hidden = rankCravingHits([recipe], 'pasta', emptyPantry, noProfile, { maxMissing: 1, showMore: false });
    expect(hidden.hits).toEqual([]);
    expect(hidden.hiddenByMissing).toBe(1);
    expect(hidden.matched).toBe(1);
    const more = rankCravingHits([recipe], 'pasta', emptyPantry, noProfile, { maxMissing: 1, showMore: true });
    expect(more.hits).toHaveLength(1);
  });

  it('bevarar kostkrav med showMore', () => {
    const bad = makeRecipe('b', 'Pasta', ['Pasta', 'Vetemjöl', 'A1', 'B2', 'C3']);
    const r = rankCravingHits([bad], 'pasta', emptyPantry, { ...noProfile, allergies: ['Gluten'] }, { maxMissing: 0, showMore: true });
    expect(r.hits).toEqual([]);
    expect(r.matched).toBe(0);
  });
});
