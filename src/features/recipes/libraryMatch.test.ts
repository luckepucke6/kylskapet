import { describe, expect, it } from 'vitest';
import type { Staple } from '../inventory/types';
import { matchPantry, type PantryItem } from '../shopping/match';
import type { ParsedIngredient } from './saved';
import {
  ALWAYS_HOME,
  DEFAULT_LIMIT,
  DEFAULT_MAX_MISSING,
  DEFAULT_MIN_HITS,
  GOOD_COVERAGE,
  SUBSTITUTE_WEIGHT,
  rankRecipes,
  scoreRecipe,
  shouldFallbackToAI,
  type CandidateRecipe,
  type Pantry,
  type Profile,
  type RankedRecipe,
} from './libraryMatch';

const emptyProfile: Profile = {
  allergies: [],
  diets: [],
  dislikes: [],
};

// Hjälpare som följer lagrets datamodell (PantryItem, Staple, ParsedIngredient, CandidateRecipe).
const makeItem = (name: string, overrides: Partial<PantryItem> = {}): PantryItem => ({
  id: `item-${name}`,
  household_id: 'home',
  place_id: 'fridge',
  name,
  category: 'other',
  qty_type: 'level',
  level: 2,
  count: null,
  amount: null,
  unit: null,
  expires_on: null,
  barcode: null,
  image_url: null,
  nutrition: null,
  created_at: '',
  updated_at: '',
  ...overrides,
});

const makeStaple = (name: string): Staple => ({
  id: `staple-${name}`,
  household_id: 'home',
  name,
});

const makeIngredient = (name: string): ParsedIngredient => ({
  name,
  amount: 1,
  unit: 'dl',
  raw: `1 dl ${name}`,
});

const makeRecipe = (
  id: string,
  ingredientNames: string[],
  overrides: Partial<CandidateRecipe> = {},
): CandidateRecipe => ({
  id,
  source: 'library',
  title: `Recept ${id}`,
  category: 'dinner',
  portions: 2,
  minutes: 25,
  diets: [],
  tags: [],
  ingredients_parsed: ingredientNames.map(makeIngredient),
  ...overrides,
});

const makeRanked = (coverage: number, missingCount: number, id = 'r'): RankedRecipe => ({
  recipe: makeRecipe(id, ['Salt']),
  score: {
    haveCount: 1,
    placeCounts: {},
    unplacedCount: 1,
    substitutedCount: 0,
    missing: Array.from({ length: missingCount }, (_, idx) => `Saknad ${idx + 1}`),
    substitutions: [],
    coverage,
    blocked: false,
  },
});

describe('konstanter i libraryMatch', () => {
  it('exponerar förväntade vikter, trösklar och basvaror', () => {
    expect(SUBSTITUTE_WEIGHT).toBe(0.5);
    expect(GOOD_COVERAGE).toBe(0.75);
    expect(DEFAULT_MIN_HITS).toBe(3);
    expect(DEFAULT_MAX_MISSING).toBe(3);
    expect(DEFAULT_LIMIT).toBe(10);
    expect(ALWAYS_HOME).toEqual(['salt', 'peppar', 'svartpeppar', 'vatten', 'kranvatten']);
  });
});

describe('scoreRecipe', () => {
  it('ger full täckning vid direkt träff i lagret', () => {
    const pantry: Pantry = {
      items: [makeItem('Pasta'), makeItem('Krossade tomater')],
      staples: [],
    };
    const recipe = makeRecipe('pasta', ['Pasta', 'Krossade tomater']);

    expect(scoreRecipe(recipe, pantry, emptyProfile)).toEqual({
      haveCount: 2,
      placeCounts: { fridge: 2 },
      unplacedCount: 0,
      substitutedCount: 0,
      missing: [],
      substitutions: [],
      coverage: 1,
      blocked: false,
      blockReason: undefined,
    });
  });

  it('räknar utbyte som 0,5 och listar det i substitutions (grädde till matlagningsgrädde)', () => {
    const pantry: Pantry = {
      items: [makeItem('Pasta'), makeItem('Matlagningsgrädde')],
      staples: [],
    };
    const recipe = makeRecipe('graddpasta', ['Pasta', 'Grädde']);

    const score = scoreRecipe(recipe, pantry, emptyProfile);
    expect(score.haveCount).toBe(1);
    expect(score.substitutedCount).toBe(1);
    expect(score.missing).toEqual([]);
    expect(score.substitutions).toEqual([{ from: 'Grädde', to: 'Matlagningsgrädde' }]);
    expect(score.coverage).toBe((1 + SUBSTITUTE_WEIGHT) / 2);
    expect(score.coverage).toBe(0.75);
    expect(score.blocked).toBe(false);
  });

  it('använder inte ett utbyte som profilen (isAllowed) avvisar', () => {
    const pantry: Pantry = {
      items: [makeItem('Äggnudlar'), makeItem('Bacon')],
      staples: [],
    };
    const profile: Profile = {
      allergies: ['ägg'],
      diets: [],
      dislikes: ['bacon'],
    };
    // Varken "Nudlar" eller "Skinka" bryter direkt mot profilen, men deras ersättare gör det.
    const recipe = makeRecipe('wok', ['Nudlar', 'Skinka']);

    const score = scoreRecipe(recipe, pantry, profile);
    expect(score.blocked).toBe(false);
    expect(score.haveCount).toBe(0);
    expect(score.substitutedCount).toBe(0);
    expect(score.substitutions).toEqual([]);
    expect(score.missing).toEqual(['Nudlar', 'Skinka']);
    expect(score.coverage).toBe(0);
  });

  it('räknar salt, peppar, svartpeppar, vatten och kranvatten som alltid hemma', () => {
    const pantry: Pantry = { items: [], staples: [] };
    const recipe = makeRecipe('always', [' Salt ', 'PEPPAR', 'Svartpeppar', 'Vatten', 'Kranvatten']);

    const score = scoreRecipe(recipe, pantry, emptyProfile);
    expect(score.haveCount).toBe(5);
    expect(score.missing).toEqual([]);
    expect(score.coverage).toBe(1);
  });

  it('räknar basvaror (staples) som hemma även när lagret saknar tillgänglig vara', () => {
    const pantry: Pantry = {
      items: [makeItem('Olivolja', { level: 0 })],
      staples: [makeStaple('Olivolja'), makeStaple('Vetemjöl')],
    };
    const recipe = makeRecipe('staples', ['Olivolja', 'Vetemjöl', 'Saffran']);

    const score = scoreRecipe(recipe, pantry, emptyProfile);
    expect(score.haveCount).toBe(2);
    expect(score.missing).toEqual(['Saffran']);
    expect(score.coverage).toBeCloseTo(2 / 3);
  });

  it('blockerar recept vid allergi (laktos/mjölk) och gör inget utbyte till allergen ersättare', () => {
    const pantry: Pantry = {
      items: [makeItem('Matlagningsgrädde'), makeItem('Smör')],
      staples: [],
    };
    const lactoseProfile: Profile = {
      allergies: ['laktos'],
      diets: [],
      dislikes: [],
    };

    // Recept med Grädde blockeras direkt av laktos/mjölkallergi och byter inte till Matlagningsgrädde.
    const creamRecipe = makeRecipe('cream', ['Grädde', 'Pasta']);
    const creamScore = scoreRecipe(creamRecipe, pantry, lactoseProfile);
    expect(creamScore.blocked).toBe(true);
    expect(creamScore.blockReason).toBeTruthy();
    expect(creamScore.substitutions).toEqual([]);
    expect(creamScore.missing).toEqual(['Grädde', 'Pasta']);

    // Recept med Margarin (inte allergen) byts inte ut mot Smör (mjölkallergen).
    const margarineRecipe = makeRecipe('margarin', ['Margarin']);
    const margarineScore = scoreRecipe(margarineRecipe, pantry, lactoseProfile);
    expect(margarineScore.blocked).toBe(false);
    expect(margarineScore.substitutions).toEqual([]);
    expect(margarineScore.missing).toEqual(['Margarin']);
  });

  it('räknar inte slut- eller otillgängliga lagervaror som hemma eller ersättare', () => {
    const pantry: Pantry = {
      items: [
        makeItem('Ägg', { qty_type: 'count', count: 0, level: null }),
        makeItem('Mjöl', { qty_type: 'weight', amount: 0, unit: 'g', level: null }),
        makeItem('Matlagningsgrädde', { level: 0 }),
        makeItem('Rödlök', { qty_type: 'count', count: null, level: null }),
      ],
      staples: [],
    };
    const recipe = makeRecipe('empty-items', ['Ägg', 'Mjöl', 'Grädde', 'Gul lök']);

    const score = scoreRecipe(recipe, pantry, emptyProfile);
    expect(score.haveCount).toBe(0);
    expect(score.substitutedCount).toBe(0);
    expect(score.substitutions).toEqual([]);
    expect(score.missing).toEqual(['Ägg', 'Mjöl', 'Grädde', 'Gul lök']);
    expect(score.coverage).toBe(0);
  });

  it('hanterar å, ä och ö korrekt i direktmatchning och utbyten', () => {
    const pantry: Pantry = {
      items: [
        makeItem('Ål'),
        makeItem('Äpple'),
        makeItem('Rödlök'),
        makeItem('Nötfärs'),
        makeItem('Tunnbröd'),
      ],
      staples: [],
    };
    const recipe = makeRecipe('svenska', ['ål', 'al', 'äpple', 'apple', 'Lök', 'Färs', 'Bröd']);

    const score = scoreRecipe(recipe, pantry, emptyProfile);
    // "ål" och "äpple" är direkta träffar, "al"/"apple" utan å/ä matchar inte, tre övriga ersätts.
    expect(score.haveCount).toBe(2);
    expect(score.substitutedCount).toBe(3);
    expect(score.substitutions).toEqual([
      { from: 'Lök', to: 'Rödlök' },
      { from: 'Färs', to: 'Nötfärs' },
      { from: 'Bröd', to: 'Tunnbröd' },
    ]);
    expect(score.missing).toEqual(['al', 'apple']);
  });

  it('ger coverage 0 för recept utan ingredienser', () => {
    const pantry: Pantry = { items: [makeItem('Mjölk')], staples: [] };
    const score = scoreRecipe(makeRecipe('tom', []), pantry, emptyProfile);
    expect(score.coverage).toBe(0);
    expect(score.blocked).toBe(false);
  });
});

describe('scoreRecipe: träffar per plats', () => {
  const inPlace = (name: string, place_id: string) => makeItem(name, { place_id });
  const sum = (counts: Record<string, number>) => Object.values(counts).reduce((a, b) => a + b, 0);

  it('räknar varje träff på varans plats', () => {
    const pantry: Pantry = {
      items: [inPlace('Mjölk', 'fridge'), inPlace('Ägg', 'fridge'), inPlace('Ärtor', 'freezer'), inPlace('Pasta', 'pantry')],
      staples: [],
    };
    const score = scoreRecipe(makeRecipe('p', ['Mjölk', 'Ägg', 'Ärtor', 'Pasta', 'Saffran']), pantry, emptyProfile);

    expect(score.placeCounts).toEqual({ fridge: 2, freezer: 1, pantry: 1 });
    expect(score.unplacedCount).toBe(0);
  });

  it('räknar basvaror och alltid hemma utan plats, även om de också finns i lagret', () => {
    const pantry: Pantry = {
      items: [inPlace('Salt', 'pantry'), inPlace('Olivolja', 'pantry')],
      staples: [makeStaple('Olivolja')],
    };
    const score = scoreRecipe(makeRecipe('s', ['Salt', 'Vatten', 'Olivolja']), pantry, emptyProfile);

    expect(score.placeCounts).toEqual({});
    expect(score.unplacedCount).toBe(3);
  });

  it('räknar varken byten eller saknade som hemma', () => {
    const pantry: Pantry = { items: [inPlace('Matlagningsgrädde', 'fridge')], staples: [] };
    const score = scoreRecipe(makeRecipe('b', ['Grädde', 'Saffran']), pantry, emptyProfile);

    expect(score.substitutedCount).toBe(1);
    expect(score.placeCounts).toEqual({});
    expect(score.unplacedCount).toBe(0);
  });

  it('räknar platsen för den vara matchPantry väljer när ingrediensen finns på flera platser', () => {
    const items = [inPlace('Jasminris', 'freezer'), inPlace('Ris', 'pantry')];
    const chosen = matchPantry('Ris', items, []);
    const score = scoreRecipe(makeRecipe('r', ['Ris']), { items, staples: [] }, emptyProfile);

    expect(chosen?.type).toBe('item');
    if (chosen?.type === 'item') expect(score.placeCounts).toEqual({ [chosen.item.place_id]: 1 });
  });

  it('har alltid haveCount lika med summan av platserna plus unplacedCount', () => {
    const pantry: Pantry = {
      items: [inPlace('Mjölk', 'fridge'), inPlace('Pasta', 'pantry'), inPlace('Nötfärs', 'freezer')],
      staples: [makeStaple('Vetemjöl')],
    };
    const score = scoreRecipe(
      makeRecipe('i', ['Mjölk', 'Pasta', 'Färs', 'Vetemjöl', 'Peppar', 'Saffran']),
      pantry,
      emptyProfile,
    );

    expect(score.haveCount).toBe(4);
    expect(sum(score.placeCounts) + score.unplacedCount).toBe(score.haveCount);
  });
});

describe('rankRecipes', () => {
  it('filtrerar på maxMissing och låter useAll stänga av filtret (men behåller allergispärr)', () => {
    const pantry: Pantry = {
      items: [makeItem('Pasta')],
      staples: [],
    };
    const profile: Profile = { allergies: ['mjölk'], diets: [], dislikes: [] };
    const oneMissing = makeRecipe('m1', ['Pasta', 'Lök']);
    const fourMissing = makeRecipe('m4', ['Pasta', 'A', 'B', 'C', 'D']);
    const blocked = makeRecipe('blocked', ['Pasta', 'Grädde']);

    const defaultRanked = rankRecipes([oneMissing, fourMissing, blocked], pantry, profile);
    expect(defaultRanked.map((r) => r.recipe.id)).toEqual(['m1']);

    const strictRanked = rankRecipes([oneMissing, fourMissing], pantry, emptyProfile, {
      maxMissing: 0,
    });
    expect(strictRanked).toEqual([]);

    const withUseAll = rankRecipes([oneMissing, fourMissing, blocked], pantry, profile, {
      useAll: true,
    });
    expect(withUseAll.map((r) => r.recipe.id)).toEqual(['m1', 'm4']);
  });

  it('sorterar på coverage, sedan missing, sedan favorit, sedan saved, sedan library', () => {
    const pantry: Pantry = {
      items: [makeItem('A'), makeItem('B'), makeItem('C'), makeItem('D')],
      staples: [],
    };

    // Täckning 1.0 slår 0.75.
    const full = makeRecipe('full', ['A']);
    // Samma täckning (0.5), men 1 saknad slår 2 saknade.
    const halfOneMissing = makeRecipe('half-1', ['A', 'X']);
    const halfTwoMissing = makeRecipe('half-2', ['A', 'B', 'X', 'Y']);
    // Samma täckning (1.0? nej, låt oss använda 0.75 med 1 saknad för tie-break på källa/favorit).
    const tieLib = makeRecipe('tie-lib', ['A', 'B', 'C', 'Z'], { source: 'library' });
    const tieSaved = makeRecipe('tie-saved', ['A', 'B', 'C', 'Z'], {
      source: 'saved',
      favorite: false,
    });
    const tieFav = makeRecipe('tie-fav', ['A', 'B', 'C', 'Z'], {
      source: 'saved',
      favorite: true,
    });

    const ranked = rankRecipes(
      [halfTwoMissing, tieLib, halfOneMissing, tieSaved, full, tieFav],
      pantry,
      emptyProfile,
    );

    expect(ranked.map((r) => r.recipe.id)).toEqual([
      'full',
      'tie-fav',
      'tie-saved',
      'tie-lib',
      'half-1',
      'half-2',
    ]);
  });

  it('sållar bort recept utan ingredienser och kan filtrera på kategori', () => {
    const pantry: Pantry = { items: [makeItem('Ägg')], staples: [] };
    const emptyIngs = makeRecipe('empty', []);
    const breakfast = makeRecipe('frukost', ['Ägg'], { category: 'breakfast' });
    const dinner = makeRecipe('middag', ['Ägg'], { category: 'dinner' });

    expect(
      rankRecipes([emptyIngs, breakfast, dinner], pantry, emptyProfile).map((r) => r.recipe.id),
    ).toEqual(['frukost', 'middag']);

    expect(
      rankRecipes([emptyIngs, breakfast, dinner], pantry, emptyProfile, {
        category: 'breakfast',
      }).map((r) => r.recipe.id),
    ).toEqual(['frukost']);
  });

  it('begränsar antalet träffar med limit och DEFAULT_LIMIT', () => {
    const pantry: Pantry = { items: [makeItem('Ägg')], staples: [] };
    const many = Array.from({ length: 15 }, (_, idx) => makeRecipe(`r-${idx}`, ['Ägg']));

    expect(rankRecipes(many, pantry, emptyProfile)).toHaveLength(DEFAULT_LIMIT);
    expect(rankRecipes(many, pantry, emptyProfile, { limit: 4 })).toHaveLength(4);
  });
});

describe('shouldFallbackToAI', () => {
  it('returnerar true vid 2 bra träffar och false vid 3 bra träffar runt standardtröskeln', () => {
    const twoGood = [makeRanked(GOOD_COVERAGE, 3, '1'), makeRanked(1, 0, '2')];
    expect(shouldFallbackToAI(twoGood)).toBe(true);

    const threeGood = [...twoGood, makeRanked(0.8, 1, '3')];
    expect(shouldFallbackToAI(threeGood)).toBe(false);
  });

  it('räknar bara träffar med tillräcklig coverage och högst maxMissing saknade', () => {
    // För låg coverage (< 0.75) eller för många saknade (> 3) räknas inte som bra träffar.
    const mixed = [
      makeRanked(0.74, 0, 'low-cov'),
      makeRanked(1, 4, 'too-many-missing'),
      makeRanked(0.75, 3, 'good-1'),
      makeRanked(0.9, 1, 'good-2'),
    ];
    expect(shouldFallbackToAI(mixed)).toBe(true);

    expect(shouldFallbackToAI(mixed, { minHits: 2 })).toBe(false);
    expect(shouldFallbackToAI(mixed, { minHits: 3, maxMissing: 4 })).toBe(false);
  });
});
