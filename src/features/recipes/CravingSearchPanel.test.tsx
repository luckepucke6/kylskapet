// @vitest-environment jsdom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { PantryItem } from '../shopping/match';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

vi.mock('react-router-dom', () => ({ useNavigate: () => vi.fn() }));
vi.mock('@tanstack/react-query', () => ({ useQueryClient: () => ({ invalidateQueries: vi.fn() }) }));
// Ingen AI/nätverk: receptfunktionen får aldrig anropas
const fetchRecipes = vi.hoisted(() => vi.fn());
vi.mock('./api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('./api')>()),
  fetchRecipes,
}));

import { CravingSearch } from './CravingSearchPanel';
import type { CandidateRecipe, Pantry, Profile } from './libraryMatch';

const noProfile: Profile = { allergies: [], diets: [], dislikes: [] };
const makeItem = (name: string): PantryItem => ({
  id: `item-${name}`, household_id: 'home', place_id: 'fridge', name, category: 'other',
  qty_type: 'level', level: 2, count: null, amount: null, unit: null, expires_on: null,
  barcode: null, image_url: null, nutrition: null, created_at: '', updated_at: '',
});
const makeRecipe = (id: string, title: string, ingredients: string[], o: Partial<CandidateRecipe> = {}): CandidateRecipe => ({
  id, source: 'library', title, category: 'dinner', portions: 2, minutes: 20, diets: [], tags: [],
  ingredients_parsed: ingredients.map((name) => ({ name, amount: 1, unit: 'dl', raw: `1 dl ${name}` })),
  ...o,
});

let container: HTMLDivElement;
let root: Root;

function render(props: Partial<React.ComponentProps<typeof CravingSearch>> = {}) {
  const pantry: Pantry = { items: [], staples: [] };
  act(() => {
    root.render(
      <CravingSearch candidates={[]} pantry={pantry} profile={noProfile} maxMissing={3} householdId="home" {...props} />,
    );
  });
}

// Skriver i sökfältet så att Reacts onChange triggas
function type(value: string) {
  const input = container.querySelector('input[type="search"]') as HTMLInputElement;
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!;
  act(() => {
    setter.call(input, value);
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });
}

function button(text: string): HTMLButtonElement {
  const found = Array.from(container.querySelectorAll('button')).find((b) => b.textContent?.includes(text)
    || b.getAttribute('aria-label') === text);
  if (!found) throw new Error(`Hittar ingen knapp: ${text}`);
  return found as HTMLButtonElement;
}

const text = () => container.textContent ?? '';

beforeEach(() => {
  fetchRecipes.mockReset();
  container = document.createElement('div');
  document.body.append(container);
  root = createRoot(container);
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
});

describe('CravingSearch', () => {
  it('visar inga träffar eller meddelanden före sökning och efter rensning', () => {
    render({ candidates: [makeRecipe('a', 'Pasta pesto', ['Pasta'])] });
    expect(container.querySelector('article')).toBeNull();
    type('pasta');
    expect(container.querySelectorAll('article')).toHaveLength(1);
    act(() => { button('Rensa sökning').click(); });
    expect(container.querySelector('article')).toBeNull();
    expect(text()).not.toContain('Inga recept hittades');
  });

  it('visar "Inga recept hittades" när inget matchar, utan AI-anrop', () => {
    render({ candidates: [makeRecipe('a', 'Gröt', ['Havre'])] });
    type('pasta');
    expect(text()).toContain('Inga recept hittades');
    expect(fetchRecipes).not.toHaveBeenCalled();
  });

  it('visar Har hemma och Saknas per rätt', () => {
    render({
      candidates: [makeRecipe('a', 'Pasta pesto', ['Pasta', 'Pesto'])],
      pantry: { items: [makeItem('Pasta')], staples: [] },
    });
    type('pasta');
    const card = container.querySelector('article')!;
    expect(card.textContent).toContain('Har hemma: Pasta');
    expect(card.textContent).toContain('Saknas: Pesto');
  });

  it('visar saknad pasta under Saknas', () => {
    render({ candidates: [makeRecipe('a', 'Pasta pesto', ['Pasta'])] });
    type('pasta');
    expect(container.querySelector('article')!.textContent).toContain('Saknas: Pasta');
  });

  it('visar byten separat från verkliga träffar', () => {
    render({
      candidates: [makeRecipe('a', 'Pasta med grädde', ['Pasta', 'Grädde'])],
      pantry: { items: [makeItem('Pasta'), makeItem('Matlagningsgrädde')], staples: [] },
    });
    type('pasta');
    const t = container.querySelector('article')!.textContent!;
    expect(t).toContain('Har hemma: Pasta');
    expect(t).not.toMatch(/Har hemma:[^]*Grädde[^]*Saknas/);
    expect(t).toContain('Kan bytas: Grädde mot Matlagningsgrädde');
  });

  it('visar felmeddelande när träffar döljs av maxMissing och Visa fler visar dem', () => {
    render({ candidates: [makeRecipe('a', 'Pasta', ['Pasta', 'A1', 'B2', 'C3'])], maxMissing: 1 });
    type('pasta');
    expect(text()).toContain('Fler ingredienser saknas än du valt');
    expect(container.querySelector('article')).toBeNull();
    act(() => { button('Visa fler').click(); });
    expect(container.querySelectorAll('article')).toHaveLength(1);
  });

  it('bevarar kostkrav efter Visa fler', () => {
    render({
      candidates: [
        makeRecipe('a', 'Gryta linser', ['Linser', 'A1', 'B2', 'C3']),
        makeRecipe('b', 'Gryta vete', ['Potatis', 'Vetemjöl', 'D4', 'E5']),
      ],
      profile: { ...noProfile, allergies: ['Gluten'] },
      maxMissing: 1,
    });
    type('gryta');
    act(() => { button('Visa fler').click(); });
    const t = text();
    expect(t).toContain('Gryta linser');
    expect(t).not.toContain('Gryta vete');
  });

  it('inkluderar sparade recept', () => {
    render({
      candidates: [makeRecipe('s', 'Min pasta', ['Pasta'], { source: 'saved' })],
      pantry: { items: [makeItem('Pasta')], staples: [] },
    });
    type('pasta');
    expect(text()).toContain('Mina recept');
    expect(text()).toContain('Öppna recept');
  });
});

describe('CravingSearch makron', () => {
  it('visar makron i träffraden när data finns och inget annars', () => {
    const macros = { kcal: 500, protein: 30, carbs: 50, fat: 15, approx: true };
    render({
      candidates: [makeRecipe('a', 'Pasta pesto', ['Pasta']), makeRecipe('b', 'Pasta sås', ['Pasta'])],
      macrosById: new Map([['a', macros]]),
    });
    type('pasta');
    const articles = [...container.querySelectorAll('article')];
    expect(articles).toHaveLength(2);
    expect(articles.filter((a) => a.textContent?.includes('ca 500 kcal'))).toHaveLength(1);
  });
});
