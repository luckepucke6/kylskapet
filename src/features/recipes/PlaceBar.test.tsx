// @vitest-environment jsdom
import { act, type ReactElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, describe, expect, it } from 'vitest';
import { getPlaceLook } from '../../lib/placeLook';
import type { Place, PlaceKind } from '../inventory/types';
import type { RecipeScore } from './libraryMatch';
import { PlaceBar, placeSegments } from './PlaceBar';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root | null = null;
let host: HTMLElement | null = null;

// Renderar (eller renderar om) en komponent i en isolerad behållare.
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

const makePlace = (
  id: string,
  name: string,
  kind: PlaceKind = 'custom',
  sort_order = 0,
): Place => ({
  id,
  household_id: 'home',
  name,
  kind,
  sort_order,
});

const makeScore = (overrides: Partial<RecipeScore> = {}): RecipeScore => ({
  haveCount: 0,
  placeCounts: {},
  unplacedCount: 0,
  substitutedCount: 0,
  missing: [],
  substitutions: [],
  coverage: 0,
  blocked: false,
  ...overrides,
});

describe('placeSegments', () => {
  it('sorterar platser enligt places-listans ordning, sedan Alltid hemma och sist saknade', () => {
    // places-ordningen skiljer sig från både sort_order, antal och nyckelordningen i placeCounts.
    const frys = makePlace('p-frys', 'Frys', 'freezer', 2);
    const kyl = makePlace('p-kyl', 'Kyl', 'fridge', 1);
    const skafferi = makePlace('p-skafferi', 'Skafferi', 'pantry', 3);

    const score = makeScore({
      haveCount: 10,
      placeCounts: {
        [skafferi.id]: 1,
        [kyl.id]: 4,
        [frys.id]: 2,
      },
      unplacedCount: 3,
      missing: ['Mjölk', 'Ägg'],
    });

    const segments = placeSegments(score, [frys, kyl, skafferi]);

    expect(segments.map((s) => ({ key: s.key, label: s.label, count: s.count, missing: s.missing }))).toEqual([
      { key: frys.id, label: 'Frys 2', count: 2, missing: undefined },
      { key: kyl.id, label: 'Kyl 4', count: 4, missing: undefined },
      { key: skafferi.id, label: 'Skafferi 1', count: 1, missing: undefined },
      { key: 'always', label: 'Alltid hemma 3', count: 3, missing: undefined },
      { key: 'missing', label: '2', count: 2, missing: true },
    ]);
  });

  it('utelämnar segment med 0 och returnerar [] när allt är tomt', () => {
    const kyl = makePlace('p-kyl', 'Kyl', 'fridge', 1);
    const frys = makePlace('p-frys', 'Frys', 'freezer', 2);

    const partial = placeSegments(
      makeScore({
        haveCount: 2,
        placeCounts: { [kyl.id]: 0, [frys.id]: 2 },
        unplacedCount: 0,
        missing: [],
      }),
      [kyl, frys],
    );
    expect(partial.map((s) => s.label)).toEqual(['Frys 2']);

    expect(placeSegments(makeScore(), [kyl, frys])).toEqual([]);
    expect(
      placeSegments(
        makeScore({ placeCounts: { [kyl.id]: 0, [frys.id]: 0 } }),
        [kyl, frys],
      ),
    ).toEqual([]);
  });

  it('hämtar plats- och textfärg från getPlaceLook och lämnar Alltid hemma och saknade utan färg', () => {
    const kyl = makePlace('p-kyl', 'Kyl', 'fridge', 1);
    const custom = makePlace('p-egen', 'Balkonglåda', 'custom', 2);

    const segments = placeSegments(
      makeScore({
        haveCount: 3,
        placeCounts: { [kyl.id]: 1, [custom.id]: 1 },
        unplacedCount: 1,
        missing: ['Smör'],
      }),
      [kyl, custom],
    );

    const kylLook = getPlaceLook('Kyl');
    const customLook = getPlaceLook('Balkonglåda');

    expect(segments[0]).toMatchObject({ color: kylLook.color, onColor: kylLook.onColor });
    expect(segments[1]).toMatchObject({ color: customLook.color, onColor: customLook.onColor });

    // Neutrala segment ska inte ha någon färg satt.
    const always = segments[2];
    const missing = segments[3];
    expect(always.key).toBe('always');
    expect(always.color).toBeUndefined();
    expect(always.onColor).toBeUndefined();
    expect(missing.key).toBe('missing');
    expect(missing.color).toBeUndefined();
    expect(missing.onColor).toBeUndefined();
  });

  it('returnerar [] om något place_id i placeCounts saknas i places', () => {
    const kyl = makePlace('p-kyl', 'Kyl', 'fridge', 1);

    expect(
      placeSegments(
        makeScore({
          haveCount: 4,
          placeCounts: { [kyl.id]: 2, okand: 1 },
          unplacedCount: 1,
          missing: ['Ost'],
        }),
        [kyl],
      ),
    ).toEqual([]);

    // Även innan places hunnit laddas ska okänt place_id ge tom lista.
    expect(
      placeSegments(
        makeScore({
          haveCount: 1,
          placeCounts: { [kyl.id]: 1 },
        }),
        [],
      ),
    ).toEqual([]);
  });

  it('skapar inget eget segment för substitutedCount eller substitutions', () => {
    const kyl = makePlace('p-kyl', 'Kyl', 'fridge', 1);
    const substitutions = [
      { from: 'Grädde', to: 'Matlagningsgrädde' },
      { from: 'Smör', to: 'Margarin' },
    ];

    expect(
      placeSegments(
        makeScore({
          substitutedCount: 2,
          substitutions,
        }),
        [kyl],
      ),
    ).toEqual([]);

    const withPlace = placeSegments(
      makeScore({
        haveCount: 1,
        placeCounts: { [kyl.id]: 1 },
        substitutedCount: 2,
        substitutions,
      }),
      [kyl],
    );
    expect(withPlace.map((s) => s.label)).toEqual(['Kyl 1']);
  });
});

describe('PlaceBar', () => {
  it('renderar lista med aria-label "Var ingredienserna finns" och skärmläsartext för saknade', () => {
    const kyl = makePlace('p-kyl', 'Kyl', 'fridge', 1);

    render(
      <PlaceBar
        score={makeScore({
          haveCount: 3,
          placeCounts: { [kyl.id]: 2 },
          unplacedCount: 1,
          missing: ['Parmesan'],
        })}
        places={[kyl]}
      />,
    );

    const list = document.querySelector('ul[aria-label="Var ingredienserna finns"]');
    expect(list).not.toBeNull();

    const items = [...list!.querySelectorAll('li')];
    expect(items).toHaveLength(3);
    expect(items[0].textContent).toBe('Kyl 2');
    expect(items[1].textContent).toBe('Alltid hemma 1');
    expect(items[2].textContent).toBe('Saknas: 1');
    expect(items[2].querySelector('.sr-only')?.textContent).toBe('Saknas: ');
    expect(items[2].classList.contains('sk-placebar__segment--missing')).toBe(true);
  });

  it('renderar ingenting när segmenten är tomma', () => {
    const kyl = makePlace('p-kyl', 'Kyl', 'fridge', 1);

    render(<PlaceBar score={makeScore()} places={[kyl]} />);
    expect(host?.innerHTML).toBe('');
    expect(document.querySelector('ul')).toBeNull();

    // Även när ett okänt place_id gör att placeSegments returnerar [].
    render(
      <PlaceBar
        score={makeScore({ haveCount: 1, placeCounts: { okand: 1 } })}
        places={[]}
      />,
    );
    expect(host?.innerHTML).toBe('');
  });
});
