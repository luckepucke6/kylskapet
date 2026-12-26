// @vitest-environment jsdom
import { act, type ReactElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { RecipeView } from './RecipeView';
import { fromAiRecipe, fromLibrary, fromSaved } from './adapters';
import type { RankedRecipe } from '../libraryMatch';
import type { SavedRecipe } from '../saved';
import type { Recipe } from '../usage';

vi.mock('../../../lib/useWakeLock', () => ({ useWakeLock: () => ({ active: true }) }));

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root | null = null;
let host: HTMLElement | null = null;

// Renderar (eller renderar om) ett element i en egen behållare
function render(ui: ReactElement) {
  if (!root) {
    host = document.createElement('div');
    document.body.append(host);
    root = createRoot(host);
  }
  act(() => root!.render(ui));
}

afterEach(() => {
  act(() => root?.unmount());
  host?.remove();
  root = null;
  host = null;
});

const text = () => document.body.textContent ?? '';
const button = (re: RegExp) => [...document.querySelectorAll('button')].find((b) => re.test(b.textContent ?? ''))!;

const macros = { kcal: 520, protein: 30, carbs: 50, fat: 20, approx: true };

const ai: Recipe = {
  title: 'Pasta', minutes: 20, category: 'dinner', portions: 2,
  uses: [{ item_id: 'i1', name: 'Pasta', amount_note: '200 g' }],
  missing: ['Parmesan'], steps: ['Koka pastan'], macros,
};

const saved: SavedRecipe = {
  id: 's1', household_id: 'h', title: 'Soppa', category: 'lunch', portions: 4, minutes: 30,
  ingredients: ['2 morötter', '1 lök'],
  ingredients_parsed: [
    { name: 'morötter', amount: 2, unit: null, raw: '2 morötter' },
    { name: 'lök', amount: 1, unit: null, raw: '1 lök' },
  ],
  steps: ['Koka'], source: 'manual', source_url: null, favorite: false, created_at: '', updated_at: '',
};

const ranked: RankedRecipe = {
  recipe: {
    id: 'l1', source: 'library', title: 'Gratäng', category: 'dinner', portions: 4, minutes: 45,
    diets: [], tags: [],
    ingredients_parsed: [
      { name: 'potatis', amount: 1, unit: 'kg', raw: '1 kg potatis' },
      { name: 'grädde', amount: 2, unit: 'dl', raw: '2 dl grädde' },
    ],
  },
  score: {
    haveCount: 1, substitutedCount: 0, missing: ['grädde'], substitutions: [],
    placeCounts: { pantry: 1 }, unplacedCount: 0,
    coverage: 0.5, blocked: false,
  },
};

describe('adaptrar', () => {
  it('fromAiRecipe ger AI-märke, varor och makron', () => {
    const m = fromAiRecipe(ai);
    expect(m.badge).toBe('AI-recept');
    expect(m.ingredients).toEqual([{ text: 'Pasta · 200 g', have: true }]);
    expect(m.missing).toEqual(['Parmesan']);
    expect(m.macros).toEqual(macros);
  });

  it('fromAiRecipe: have false när alla lagerförslag behöver granskas', () => {
    expect(fromAiRecipe(ai, [[{ needsReview: true }]]).ingredients[0].have).toBe(false);
    expect(fromAiRecipe(ai, [[{ needsReview: true }, { needsReview: false }]]).ingredients[0].have).toBe(true);
    // Okänd status ger samma beteende som förut
    expect(fromAiRecipe(ai, [undefined]).ingredients[0].have).toBe(true);
    expect(fromAiRecipe(ai, [[]]).ingredients[0].have).toBe(true);
  });

  it('fromSaved använder matchningen för Har hemma/Saknas', () => {
    const m = fromSaved(saved, [
      { ingredient: saved.ingredients_parsed![0], status: 'have' },
      { ingredient: saved.ingredients_parsed![1], status: 'missing' },
    ]);
    expect(m.badge).toBe('Sparat recept');
    expect(m.ingredients.map((i) => i.have)).toEqual([true, false]);
    expect(m.missing).toEqual(['lök']);
    expect(m.macros).toBeNull();
  });

  it('fromSaved och fromLibrary tar med makron', () => {
    expect(fromSaved({ ...saved, macros }).macros).toEqual(macros);
    expect(fromLibrary(ranked, [], macros).macros).toEqual(macros);
  });

  it('fromSaved utan matchning ger ingredienser utan status', () => {
    expect(fromSaved(saved).ingredients).toEqual([{ text: '2 morötter' }, { text: '1 lök' }]);
  });

  it('fromLibrary markerar saknade och tar med stegen', () => {
    const m = fromLibrary(ranked, ['Ugnen på']);
    expect(m.badge).toBe('Biblioteksrecept');
    expect(m.ingredients.map((i) => i.have)).toEqual([true, false]);
    expect(m.steps).toEqual(['Ugnen på']);
    expect(m.macros).toBeNull();
  });
});

describe('RecipeView', () => {
  it('visar makron med "ca" när de är uppskattade', () => {
    render(<RecipeView model={fromAiRecipe(ai)} />);
    expect(text()).toContain('ca 520 kcal');
  });

  it('döljer makroraden när macros är null', () => {
    render(<RecipeView model={fromSaved(saved)} />);
    expect(text()).not.toContain('kcal');
  });

  it('visar märke per källa', () => {
    render(<RecipeView model={fromAiRecipe(ai)} />);
    expect(text()).toContain('AI-recept');
    render(<RecipeView model={fromSaved(saved)} />);
    expect(text()).toContain('Sparat recept');
    render(<RecipeView model={fromLibrary(ranked, [])} />);
    expect(text()).toContain('Biblioteksrecept');
  });

  it('visar Har hemma och Saknas på ingredienserna', () => {
    render(<RecipeView model={fromLibrary(ranked, ['Ugnen på'])} />);
    expect(text()).toContain('Har hemma');
    expect(text()).toContain('Saknas');
    expect(text()).toContain('Ugnen på');
  });

  it('biblioteksrecept kan lagas utan att sparas', () => {
    render(<RecipeView model={fromLibrary(ranked, ['Ugnen på'])} />);
    expect(document.querySelector('[role="dialog"]')).toBeNull();
    act(() => button(/Matlagningsläge/).click());
    const dialog = document.querySelector('[role="dialog"]');
    expect(dialog).not.toBeNull();
    expect(dialog!.textContent).toContain('Ugnen på');
  });
});
