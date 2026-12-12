// @vitest-environment jsdom
import { act, useState, type ComponentProps } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Product } from '../products/types';
import type { BatchLookup, BatchRow } from './batchQueue';
import { ScanQueueList } from './ScanQueueList';

function makeRows(count: number): BatchRow[] {
  return Array.from({ length: count }, (_, index) => {
    const number = index + 1;
    return { id: `row-${number}`, barcode: String(number).padStart(8, '0'), count: 1, quick: 'level' };
  });
}

function foundLookup(barcode: string, name: string, overrides: Partial<Product> = {}): BatchLookup {
  const product: Product = {
    householdId: 'hh-1',
    barcode,
    name,
    brand: null,
    searchTerms: [],
    baseNutrition: { kcal: null, protein: null, carbs: null, fat: null, sugar: null, salt: null, fiber: null },
    nutriscore: null,
    nova: null,
    packageWeightG: null,
    defaultPlaceId: null,
    defaultLocation: 'pantry',
    category: 'bread',
    imageUrl: null,
    allergens: [],
    traces: [],
    ingredientsText: null,
    ingredientsKnown: false,
    source: 'off',
    nutritionStatus: 'incomplete',
    ...overrides,
  };
  return { status: 'found', product };
}

// Batchsidan håller reda på vilken rad som är öppen. Gör likadant här.
function TestQueue(props: Omit<ComponentProps<typeof ScanQueueList>, 'openRowId'>) {
  const [openRowId, setOpenRowId] = useState<string | null>(null);
  return (
    <ScanQueueList
      {...props}
      openRowId={openRowId}
      onOpenRow={(id) => {
        props.onOpenRow(id);
        setOpenRowId(id);
      }}
    />
  );
}

describe('ScanQueueList', () => {
  let container: HTMLDivElement;
  let root: ReturnType<typeof createRoot>;
  const onOpenRow = vi.fn();
  const onRemove = vi.fn();
  const onChangeDetails = vi.fn();
  const onMore = vi.fn();

  beforeEach(() => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    vi.clearAllMocks();
    container = document.createElement('div');
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => root.unmount());
    vi.unstubAllGlobals();
  });

  function render(
    rows: BatchRow[],
    lookups: Record<string, BatchLookup> = {},
    options: {
      preferences?: { allergies: string[]; diets: string[]; dislikes: string[] };
      settingsReady?: boolean;
      settingsError?: string | null;
      handlers?: Partial<ComponentProps<typeof ScanQueueList>>;
    } = {},
  ) {
    act(() => root.render(
      <TestQueue
        rows={rows}
        lookups={lookups}
        places={[]}
        preferences={options.preferences ?? { allergies: [], diets: [], dislikes: [] }}
        settingsReady={options.settingsReady ?? true}
        settingsError={options.settingsError ?? null}
        disabled={false}
        saving={false}
        canRescue
        onOpenRow={onOpenRow}
        onRemove={onRemove}
        onChangeDetails={onChangeDetails}
        onMore={onMore}
        {...options.handlers}
      />,
    ));
  }

  function visibleRows() {
    return [...container.querySelectorAll('ul > li')];
  }

  function expectVisibleRows(expected: BatchRow[]) {
    expect(visibleRows().map((row) => row.textContent)).toEqual(
      expected.map(({ barcode }) => expect.stringContaining(barcode)),
    );
  }

  function clickButton(label: string, scope: ParentNode = container) {
    const button = [...scope.querySelectorAll('button')].find((candidate) => candidate.textContent?.trim() === label);
    expect(button).toBeDefined();
    act(() => button!.click());
  }

  it.each([0, 1, 3, 4, 10, 11])('visar de senaste raderna av %i skannade', (count) => {
    const rows = makeRows(count);
    render(rows);

    expect(container.textContent).toContain(count === 1 ? '1 rad' : `${count} rader`);
    expectVisibleRows(rows.slice(-3).reverse());
    const latest = [...container.querySelectorAll('span')].filter((label) => label.textContent === 'Senast');
    expect(latest).toHaveLength(count === 0 ? 0 : 1);
    if (count === 0) {
      expect(container.textContent).toContain('Inga skanningar ännu.');
    } else {
      expect(latest[0].closest('li')).toBe(visibleRows()[0]);
    }

    const toggles = [...container.querySelectorAll('button')]
      .map((button) => button.textContent?.trim())
      .filter((label) => label?.startsWith('Visa alla'));
    expect(toggles).toEqual(count > 3 ? [`Visa alla (${count})`] : []);
  });

  it('visar hela kön utfälld och återgår till de tre senaste', () => {
    const rows = makeRows(4);
    render(rows);

    clickButton('Visa alla (4)');
    expectVisibleRows([...rows].reverse());

    clickButton('Visa tre senaste');
    expectVisibleRows(rows.slice(-3).reverse());
  });

  it('ligger kvar utfälld efter elfte skanningen och visar 11, 10, 9 överst', () => {
    const rows = makeRows(11);
    render(rows.slice(0, 10));
    clickButton('Visa alla (10)');

    // Lägg till den elfte skanningen i samma monterade lista.
    render(rows);
    expectVisibleRows([...rows].reverse());

    clickButton('Visa tre senaste');
    expectVisibleRows([rows[10], rows[9], rows[8]]);
  });

  it('visar okänd och väntande kod på varsin rad', () => {
    const [unknown, pending] = makeRows(2);
    render([unknown, pending], {
      [unknown.barcode]: { status: 'unknown' },
      [pending.barcode]: { status: 'pending' },
    });

    expectVisibleRows([pending, unknown]);
    expect(visibleRows()[0].textContent).toContain('Söker produkt');
    expect(visibleRows()[1].textContent).toContain('Okänd streckkod');
  });

  it('behåller skanningsordningen när ett äldre uppslag blir klart sist', () => {
    const [older, newer] = makeRows(2);
    const lookups: Record<string, BatchLookup> = {
      [older.barcode]: { status: 'loading' },
      [newer.barcode]: foundLookup(newer.barcode, 'Nyare produkt'),
    };
    render([older, newer], lookups);
    expectVisibleRows([newer, older]);
    expect(visibleRows()[1].textContent).toContain('Söker produkt');

    render([older, newer], { ...lookups, [older.barcode]: foundLookup(older.barcode, 'Äldre produkt') });

    expectVisibleRows([newer, older]);
    expect(visibleRows()[1].textContent).toContain('Äldre produkt');
  });

  it('skickar rätt rad-id när en tidigare dold rad tas bort', () => {
    const rows = makeRows(4);
    const [oldest] = rows;
    render(rows);
    expect(container.textContent).not.toContain(oldest.barcode);

    clickButton('Visa alla (4)');
    expectVisibleRows([...rows].reverse());
    clickButton('Ta bort', visibleRows()[3]);

    expect(onRemove).toHaveBeenCalledExactlyOnceWith(oldest.id);
  });

  it('räknar rader som behöver fyllas i och öppnar den första berörda raden', () => {
    const rows = makeRows(5);
    const [unknown, incomplete, pending, , newest] = rows;
    newest.quick = 'done';
    render(rows, {
      [unknown.barcode]: { status: 'unknown' },
      [incomplete.barcode]: foundLookup(incomplete.barcode, 'Saknar detaljer'),
      [pending.barcode]: { status: 'pending' },
      [newest.barcode]: foundLookup(newest.barcode, 'Klar produkt'),
    });

    // Båda berörda raderna är dolda. Den nyare av dem står först i kön.
    expectVisibleRows(rows.slice(-3).reverse());
    clickButton('2 behöver fyllas i');

    expect(onOpenRow).toHaveBeenCalledExactlyOnceWith(incomplete.id);
    expectVisibleRows([...rows].reverse());
    const editor = '[role="group"][aria-label="Antal"]';
    expect(container.querySelectorAll(editor)).toHaveLength(1);
    expect(visibleRows()[3].querySelector(editor)).not.toBeNull();
  });

  it('visar allergivarning för en dold rad', () => {
    const rows = makeRows(4);
    const hidden = rows[0];
    render(rows, {
      [hidden.barcode]: foundLookup(hidden.barcode, 'Mjölkprodukt', { allergens: ['en:milk'] }),
    }, {
      preferences: { allergies: ['mjölk'], diets: [], dislikes: [] },
    });

    expect(container.textContent).toContain('Allergivarning på 1 dold rad');
  });

  it('märker ogillad ingrediens som annan varning, inte allergivarning', () => {
    const rows = makeRows(4);
    const hidden = rows[0];
    render(rows, {
      [hidden.barcode]: foundLookup(hidden.barcode, 'Selleriprodukt', {
        ingredientsText: 'selleri, salt',
        ingredientsKnown: true,
      }),
    }, {
      preferences: { allergies: [], diets: [], dislikes: ['selleri'] },
    });

    expect(container.textContent).toContain('Varning (kost eller ogillad ingrediens) på 1 dold rad');
    expect(container.textContent).not.toContain('Allergivarning');
  });

  it('visar osäker kontroll för dolda rader när inställningarna inte kunde läsas', () => {
    const rows = makeRows(5);
    const lookups = Object.fromEntries(rows.map((row) => [
      row.barcode,
      foundLookup(row.barcode, `Produkt ${row.barcode}`),
    ]));
    render(rows, lookups, { settingsError: 'Inställningarna kunde inte läsas.' });

    expect(container.textContent).toContain('Osäker kontroll på 2 dolda rader');
  });

  it('visar "Välj mängd" när mängden inte är bekräftad', () => {
    const [row] = makeRows(1);
    const lookups = { [row.barcode]: foundLookup(row.barcode, 'Pasta') };
    render([{ ...row, quick: 'done', quickQuantitySelected: false }], lookups);
    expect(container.textContent).toContain('Välj mängd');

    render([{ ...row, quick: 'done', quickQuantitySelected: true }], lookups);
    expect(container.textContent).not.toContain('Välj mängd');
  });

  describe('okänd vara och namnändring', () => {
    it('visar "Fyll i själv" bredvid "Försök igen" för okända och misslyckade rader', () => {
      const onRetryLookup = vi.fn();
      const onManual = vi.fn();
      const [first, second] = makeRows(2);
      render([first, second], {
        [first.barcode]: { status: 'unknown' },
        [second.barcode]: { status: 'error', error: 'Nätverksfel' },
      }, { handlers: { onRetryLookup, onManual } });

      const labels = (row: Element) => [...row.querySelectorAll('button')].map((node) => node.textContent?.trim());
      for (const row of visibleRows()) expect(labels(row)).toEqual(expect.arrayContaining(['Försök igen', 'Fyll i själv']));

      const [latest] = visibleRows();
      clickButton('Försök igen', latest);
      expect(onRetryLookup).toHaveBeenCalledWith(second.barcode);
      clickButton('Fyll i själv', latest);
      expect(onManual).toHaveBeenCalledWith(second);
    });

    it('visar "Ändra namn" på kända rader men inte på okända', () => {
      const onRename = vi.fn();
      const [known, unknown] = makeRows(2);
      render([known, unknown], {
        [known.barcode]: foundLookup(known.barcode, 'Pasta'),
        [unknown.barcode]: { status: 'unknown' },
      }, { handlers: { onRename } });

      const [unknownRow, knownRow] = visibleRows();
      expect([...unknownRow.querySelectorAll('button')].map((node) => node.textContent?.trim())).not.toContain('Ändra namn');
      clickButton('Ändra namn', knownRow);
      expect(onRename).toHaveBeenCalledWith(known);
    });

    it('visar "Ändra namn" på klara rader', () => {
      const [row] = makeRows(1);
      render([{ ...row, quick: 'done', quickQuantitySelected: true }], {
        [row.barcode]: foundLookup(row.barcode, 'Pasta'),
      }, { handlers: { onRename: vi.fn() } });

      expect(container.textContent).toContain('Ändra namn');
    });
  });
});
