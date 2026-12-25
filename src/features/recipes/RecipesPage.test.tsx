// @vitest-environment jsdom
import { act, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { CandidateRecipe } from './libraryMatch';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const fetchRecipes = vi.hoisted(() => vi.fn());
const pantryErrors = vi.hoisted(() => ({ items: null as string | null, places: null as string | null }));
// Profilens filter kan ändras per test
const profile = vi.hoisted(() => ({ allergies: [] as string[], diets: [] as string[] }));
const library = vi.hoisted(() => ({
  candidates: [] as CandidateRecipe[],
  healthById: new Map<string, string | null>(),
  libraryFailed: true,
  loading: false,
  error: null,
}));

vi.mock('react-router-dom', () => ({ useNavigate: () => vi.fn() }));
vi.mock('@tanstack/react-query', () => ({ useQueryClient: () => ({ invalidateQueries: vi.fn() }) }));
vi.mock('../auth/AuthProvider', () => ({ useAuth: () => ({ session: null }) }));
vi.mock('../auth/useHousehold', () => ({
  useHousehold: () => ({ householdId: 'home', loading: false, error: null }),
}));
vi.mock('../inventory/hooks', () => ({
  useItems: () => ({ items: [], loading: false, error: pantryErrors.items }),
  usePlaces: () => ({ places: [], loading: false, error: pantryErrors.places }),
  useStaples: () => ({ staples: [], loading: false, error: null }),
}));
vi.mock('../settings/hooks', () => ({
  useSettings: () => ({
    settings: { allergies: profile.allergies, diets: profile.diets, dislikes: [], tools: [] },
    ready: true,
    loading: false,
    error: null,
  }),
}));
vi.mock('../shopping/hooks', () => ({ useShoppingItems: () => ({ addMissingFromRecipe: vi.fn() }) }));
vi.mock('../shopping/RestockPrompt', () => ({
  useRestockPrompt: () => ({ askRestock: vi.fn(), dialog: null }),
}));
// libraryFailed gör att sökningen går direkt till recipes-funktionen
vi.mock('./useLibraryRecipes', () => ({ useLibraryRecipes: () => library }));
vi.mock('./api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('./api')>()),
  fetchRecipes,
}));
vi.mock('./ProfileOverrideEditor', () => ({ ProfileOverrideEditor: () => null }));
vi.mock('../inventory/components/InventoryFrame', () => ({
  InventoryFrame: ({ children }: { children: ReactNode }) => <div>{children}</div>,
  ErrorMessage: ({ children }: { children: ReactNode }) => <p role="alert">{children}</p>,
  EmptyMessage: ({ children }: { children: ReactNode }) => <p>{children}</p>,
}));
// Arket utan animation: Avbryt/Använd stänger direkt
vi.mock('../../components/Motion/BottomSheet', () => ({
  BottomSheet: ({ children, onClose, label }: {
    children: ReactNode | ((close: () => void) => ReactNode);
    onClose: () => void;
    label: string;
  }) => (
    <section role="dialog" aria-label={label}>
      {typeof children === 'function' ? children(onClose) : children}
    </section>
  ),
}));

vi.mock('./promptExport', async (importOriginal) => {
  const original = await importOriginal<typeof import('./promptExport')>();
  return { ...original, buildRecipePrompt: vi.fn(original.buildRecipePrompt) };
});

import { buildRecipePrompt } from './promptExport';
import { RecipesPage } from './RecipesPage';

const STATUS = 'Allergier och kostfilter är aktiva.';
const NO_FILTER = 'Inga allergier eller kostfilter är valda.';
let container: HTMLDivElement;
let root: Root;

function button(text: string): HTMLButtonElement {
  const found = Array.from(container.querySelectorAll('button')).find((b) => b.textContent?.includes(text));
  if (!found) throw new Error(`Hittar ingen knapp: ${text}`);
  return found as HTMLButtonElement;
}

function click(el: HTMLElement) {
  act(() => { el.click(); });
}

function dialog() {
  return container.querySelector('[role="dialog"]');
}

// Stegar i arket via Öka/Minska i gruppen med givet namn
function step(label: string, name: 'Öka' | 'Minska', times: number) {
  for (let i = 0; i < times; i += 1) {
    const group = dialog()!.querySelector(`[role="group"][aria-label="${label}"]`)!;
    click(group.querySelector(`button[aria-label="${name}"]`) as HTMLElement);
  }
}

function summary() {
  return container.querySelector('section[aria-label="Receptinställningar"] p')!.textContent;
}

beforeEach(() => {
  window.localStorage.setItem('iskafferi:recipe-mode:v1', 'ai');
  fetchRecipes.mockReset();
  fetchRecipes.mockResolvedValue([]);
  pantryErrors.items = null;
  pantryErrors.places = null;
  profile.allergies = [];
  profile.diets = [];
  library.candidates = [];
  library.healthById.clear();
  library.libraryFailed = true;
  container = document.createElement('div');
  document.body.append(container);
  root = createRoot(container);
  act(() => { root.render(<RecipesPage />); });
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
});

describe('Receptval', () => {
  // Ritar om sidan med ett valt filter i profilen
  function renderWithFilter() {
    profile.allergies = ['gluten'];
    act(() => { root.render(<RecipesPage />); });
  }

  it('shows default summary and no-filter status, sheet closed', () => {
    expect(summary()).toBe('2 portioner · högst 2 saknade');
    expect(container.textContent).toContain(NO_FILTER);
    expect(container.textContent).not.toContain(STATUS);
    expect(dialog()).toBeNull();
  });

  it('shows filter status as active when the profile has filters', () => {
    renderWithFilter();
    expect(container.textContent).toContain(STATUS);
    expect(container.textContent).not.toContain(NO_FILTER);
  });

  it('shows no-filter status inside the sheet', () => {
    click(button('Receptval'));
    expect(dialog()!.textContent).toContain(NO_FILTER);
    expect(dialog()!.textContent).not.toContain(STATUS);
  });

  it('shows filter status as active inside the sheet', () => {
    renderWithFilter();
    click(button('Receptval'));
    expect(dialog()!.textContent).toContain(STATUS);
  });

  it('Använd applies several changed choices to the summary', () => {
    click(button('Receptval'));
    step('Portioner', 'Öka', 2);
    step('Saknade varor, högst', 'Minska', 1);
    click(button('Använd'));
    expect(dialog()).toBeNull();
    expect(summary()).toBe('4 portioner · högst 1 saknad');
  });

  it('shows singular forms after applying', () => {
    click(button('Receptval'));
    step('Portioner', 'Minska', 1);
    step('Saknade varor, högst', 'Minska', 1);
    click(button('Använd'));
    expect(summary()).toBe('1 portion · högst 1 saknad');
  });

  it('Avbryt discards changes and keeps previous values', () => {
    click(button('Receptval'));
    step('Portioner', 'Öka', 3);
    click(button('Avbryt'));
    expect(dialog()).toBeNull();
    expect(summary()).toBe('2 portioner · högst 2 saknade');
  });

  it('reopening shows applied values, not discarded ones', () => {
    click(button('Receptval'));
    step('Portioner', 'Öka', 1);
    click(button('Använd'));
    click(button('Receptval'));
    const input = dialog()!.querySelector('input[aria-label="Portioner"]') as HTMLInputElement;
    expect(input.value).toBe('3');
    step('Portioner', 'Öka', 2);
    click(button('Avbryt'));
    click(button('Receptval'));
    expect((dialog()!.querySelector('input[aria-label="Portioner"]') as HTMLInputElement).value).toBe('3');
  });
});

it('visar recept utan hälsoklassning och filtrerar bort kända nivåer som inte matchar', async () => {
  const savedRecipe: CandidateRecipe = {
    id: 'saved',
    source: 'saved',
    title: 'Sparad soppa',
    category: 'dinner',
    portions: 2,
    minutes: 20,
    diets: [],
    tags: [],
    ingredients_parsed: [{ name: 'salt', amount: null, unit: null, raw: 'salt' }],
  };
  library.libraryFailed = false;
  library.candidates = [
    savedRecipe,
    { ...savedRecipe, source: 'library', id: 'unknown', title: 'Oklassad soppa' },
    { ...savedRecipe, source: 'library', id: 'healthy', title: 'Hälsosam soppa' },
    { ...savedRecipe, source: 'library', id: 'indulgent', title: 'Lyxig soppa' },
  ];
  library.healthById = new Map([['unknown', null], ['healthy', 'healthy'], ['indulgent', 'indulgent']]);

  click(button('Receptval'));
  click(button('Hälsosamt'));
  step('Antal receptidéer', 'Öka', 1);
  click(button('Använd'));
  await act(async () => { button('Vad kan jag laga?').click(); });

  const hits = container.querySelector('section[aria-label="Träffar från dina recept och biblioteket"]');
  expect(Array.from(hits!.querySelectorAll('h3'), (heading) => heading.textContent)).toEqual([
    'Sparad soppa', 'Oklassad soppa', 'Hälsosam soppa',
  ]);
});

describe('Receptläge', () => {
  function rerender() {
    act(() => root.unmount());
    root = createRoot(container);
    act(() => { root.render(<RecipesPage />); });
  }

  it('shows the AI button in ai mode', () => {
    expect(() => button('Vad kan jag laga?')).not.toThrow();
    expect(() => button('Kopiera prompt')).toThrow();
    expect(() => button('Kopiera och öppna Gemini')).toThrow();
  });

  it('does not open Gemini when copying fails', async () => {
    window.localStorage.setItem('iskafferi:recipe-mode:v1', 'prompt');
    rerender();
    const open = vi.spyOn(window, 'open').mockReturnValue(null);
    // Tomt lager gör att promptbyggaren kastar fel
    await act(async () => { button('Kopiera och öppna Gemini').click(); });
    expect(open).not.toHaveBeenCalled();
    expect(container.querySelector('[role="alert"]')).not.toBeNull();
    open.mockRestore();
  });

  it('copies and opens Gemini on success', async () => {
    window.localStorage.setItem('iskafferi:recipe-mode:v1', 'prompt');
    rerender();
    vi.mocked(buildRecipePrompt).mockReturnValueOnce('PROMPT');
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
    const open = vi.spyOn(window, 'open').mockReturnValue(null);
    await act(async () => { button('Kopiera och öppna Gemini').click(); });
    expect(writeText).toHaveBeenCalledWith('PROMPT');
    expect(open).toHaveBeenCalledWith('https://gemini.google.com/app', '_blank', 'noopener,noreferrer');
    open.mockRestore();
  });

  it('shows copy button in prompt mode and reports clipboard errors', async () => {
    window.localStorage.setItem('iskafferi:recipe-mode:v1', 'prompt');
    rerender();
    expect(() => button('Vad kan jag laga?')).toThrow();
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
    // Lagret är tomt i testet, så felet från promptbyggaren visas
    await act(async () => { button('Kopiera prompt').click(); });
    expect(writeText).not.toHaveBeenCalled();
    expect(container.querySelector('[role="alert"]')!.textContent).toBe('Lägg till några varor först');
    expect(fetchRecipes).not.toHaveBeenCalled();
  });
});

describe('request to recipes function', () => {
  async function search() {
    await act(async () => { button('Vad kan jag laga?').click(); });
  }

  it('sends the default request unchanged', async () => {
    await search();
    expect(fetchRecipes).toHaveBeenCalledTimes(1);
    expect(fetchRecipes).toHaveBeenCalledWith(
      { category: 'any', portions: 2, maxMissing: 2, count: 3, healthLevel: 'any', useAll: true },
      'home',
    );
  });

  it.each(['items', 'places'] as const)('visar okänd lagerstatus vid hämtningsfel för %s', async (source) => {
    fetchRecipes.mockResolvedValue([{
      title: 'Pannkakor', minutes: 20, category: 'dinner', portions: 2,
      uses: [], missing: ['Ägg'], steps: ['Blanda och stek.'],
    }]);
    await search();
    expect(container.textContent).toContain('Saknas: Ägg');

    pantryErrors[source] = 'Lageruppgifter kunde inte hämtas.';
    act(() => { root.render(<RecipesPage />); });
    expect(container.textContent).toContain('Lagerstatus är okänd.');
    expect(container.textContent).toContain('Pannkakor');
    expect(container.textContent).not.toContain('Saknas: Ägg');
    expect(container.textContent).not.toContain('Lägg saknade på inköpslistan');
  });

  it('sends applied sheet values but not discarded ones', async () => {
    click(button('Receptval'));
    step('Portioner', 'Öka', 2);
    step('Antal receptidéer', 'Öka', 1);
    click(button('Använd'));
    click(button('Receptval'));
    step('Portioner', 'Öka', 5);
    click(button('Avbryt'));
    await search();
    expect(fetchRecipes).toHaveBeenCalledWith(
      { category: 'any', portions: 4, maxMissing: 2, count: 4, healthLevel: 'any', useAll: true },
      'home',
    );
  });
});
