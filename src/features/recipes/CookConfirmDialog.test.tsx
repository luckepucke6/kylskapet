// @vitest-environment jsdom
import { act, createRef } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Item } from '../inventory/types';
import { CookConfirmDialog } from './CookConfirmDialog';
import type { ItemUsage } from './usage';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

function makeItem(overrides: Partial<Item> & Pick<Item, 'id' | 'name' | 'qty_type'>): Item {
  return {
    household_id: 'home',
    place_id: 'pantry',
    category: 'other',
    level: null,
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
  };
}

function findButtonByText(container: HTMLElement, text: string): HTMLButtonElement {
  const button = Array.from(container.querySelectorAll('button')).find(
    (candidate) => candidate.textContent?.trim() === text,
  );
  if (!button) {
    throw new Error(`Hittade ingen knapp med texten "${text}"`);
  }
  return button;
}

function findStepperGroup(container: HTMLElement, itemName: string): HTMLElement {
  const group = container.querySelector<HTMLElement>(`[role="group"][aria-label="Mängd ${itemName}"]`);
  if (!group) {
    throw new Error(`Hittade ingen Stepper för "${itemName}"`);
  }
  return group;
}

describe('CookConfirmDialog', () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => {
      root.unmount();
    });
    container.remove();
    vi.clearAllMocks();
  });

  it('visar en rad per vara i initial som finns i items och hoppar över okända item_id', () => {
    const items: Item[] = [
      makeItem({ id: 'egg', name: 'Ägg', qty_type: 'count', count: 6 }),
      makeItem({ id: 'flour', name: 'Mjöl', qty_type: 'weight', amount: 500, unit: 'g' }),
    ];
    const initial: ItemUsage[] = [
      { item_id: 'egg', count: 2 },
      { item_id: 'missing', count: 1 },
      { item_id: 'flour', amount: 150 },
    ];

    act(() => {
      root.render(
        <CookConfirmDialog
          titleId="cook-title"
          initial={initial}
          items={items}
          busy={false}
          onCancel={vi.fn()}
          onConfirm={vi.fn()}
          dialogRef={createRef<HTMLElement>()}
        />,
      );
    });

    const rows = container.querySelectorAll('ul > li');
    expect(rows).toHaveLength(2);
    expect(container.textContent).toContain('Ägg');
    expect(container.textContent).toContain('Mjöl');
    expect(container.textContent).not.toContain('missing');
  });

  it('visar startvärdet och enheten från initial i Stepper', () => {
    const items: Item[] = [
      makeItem({ id: 'egg', name: 'Ägg', qty_type: 'count', count: 6 }),
      makeItem({ id: 'flour', name: 'Mjöl', qty_type: 'weight', amount: 500, unit: 'g' }),
    ];
    const initial: ItemUsage[] = [
      { item_id: 'egg', count: 3 },
      { item_id: 'flour', amount: 200 },
    ];

    act(() => {
      root.render(
        <CookConfirmDialog
          titleId="cook-title"
          initial={initial}
          items={items}
          busy={false}
          onCancel={vi.fn()}
          onConfirm={vi.fn()}
          dialogRef={createRef<HTMLElement>()}
        />,
      );
    });

    const eggStepper = findStepperGroup(container, 'Ägg');
    const eggInput = eggStepper.querySelector<HTMLInputElement>('input[data-stepper-input="true"]');
    expect(eggInput?.value).toBe('3');
    expect(eggStepper.querySelector('small')?.textContent).toBe('st');

    const flourStepper = findStepperGroup(container, 'Mjöl');
    const flourInput = flourStepper.querySelector<HTMLInputElement>('input[data-stepper-input="true"]');
    expect(flourInput?.value).toBe('200');
    expect(flourStepper.querySelector('small')?.textContent).toBe('g');
  });

  it('skickar ändrade mängder i rätt ItemUsage-format till onConfirm', () => {
    const onConfirm = vi.fn();
    const items: Item[] = [
      makeItem({ id: 'egg', name: 'Ägg', qty_type: 'count', count: 6 }),
      makeItem({ id: 'flour', name: 'Mjöl', qty_type: 'weight', amount: 500, unit: 'g' }),
      makeItem({ id: 'milk', name: 'Mjölk', qty_type: 'level', level: 4 }),
    ];
    const initial: ItemUsage[] = [
      { item_id: 'egg', count: 2 },
      { item_id: 'flour', amount: 100 },
      { item_id: 'milk', steps: 1 },
    ];

    act(() => {
      root.render(
        <CookConfirmDialog
          titleId="cook-title"
          initial={initial}
          items={items}
          busy={false}
          onCancel={vi.fn()}
          onConfirm={onConfirm}
          dialogRef={createRef<HTMLElement>()}
        />,
      );
    });

    // Ändra count (+1 -> 3), weight (-10 -> 90) och level (+1 -> 2) via Stepper-knapparna.
    const increaseEgg = findStepperGroup(container, 'Ägg').querySelector<HTMLButtonElement>('button[aria-label="Öka"]')!;
    const decreaseFlour = findStepperGroup(container, 'Mjöl').querySelector<HTMLButtonElement>('button[aria-label="Minska"]')!;
    const increaseMilk = findStepperGroup(container, 'Mjölk').querySelector<HTMLButtonElement>('button[aria-label="Öka"]')!;

    act(() => {
      increaseEgg.click();
      decreaseFlour.click();
      increaseMilk.click();
    });

    act(() => {
      findButtonByText(container, 'Bekräfta').click();
    });

    expect(onConfirm).toHaveBeenCalledTimes(1);
    expect(onConfirm).toHaveBeenCalledWith([
      { item_id: 'egg', count: 3 },
      { item_id: 'flour', amount: 90 },
      { item_id: 'milk', steps: 2 },
    ]);
  });

  it('tar bort en vara när man klickar på dess Ta bort-knapp och exkluderar den i onConfirm', () => {
    const onConfirm = vi.fn();
    const items: Item[] = [
      makeItem({ id: 'egg', name: 'Ägg', qty_type: 'count', count: 6 }),
      makeItem({ id: 'flour', name: 'Mjöl', qty_type: 'weight', amount: 500, unit: 'g' }),
    ];
    const initial: ItemUsage[] = [
      { item_id: 'egg', count: 2 },
      { item_id: 'flour', amount: 100 },
    ];

    act(() => {
      root.render(
        <CookConfirmDialog
          titleId="cook-title"
          initial={initial}
          items={items}
          busy={false}
          onCancel={vi.fn()}
          onConfirm={onConfirm}
          dialogRef={createRef<HTMLElement>()}
        />,
      );
    });

    const removeEgg = container.querySelector<HTMLButtonElement>('button[aria-label="Ta bort Ägg"]')!;
    act(() => {
      removeEgg.click();
    });

    expect(container.querySelectorAll('ul > li')).toHaveLength(1);
    expect(container.textContent).not.toContain('Ägg');

    act(() => {
      findButtonByText(container, 'Bekräfta').click();
    });

    expect(onConfirm).toHaveBeenCalledWith([{ item_id: 'flour', amount: 100 }]);
  });

  it('blockerar bekräftelse för rad med amount 0 tills mängden rättats eller raden tagits bort', () => {
    const onConfirm = vi.fn();
    const items: Item[] = [
      makeItem({ id: 'flour', name: 'Mjöl', qty_type: 'weight', amount: 500, unit: 'g' }),
      makeItem({ id: 'egg', name: 'Ägg', qty_type: 'count', count: 6 }),
    ];
    const initial: ItemUsage[] = [
      { item_id: 'flour', amount: 0 },
      { item_id: 'egg', count: 2 },
    ];

    act(() => {
      root.render(
        <CookConfirmDialog
          titleId="cook-title"
          initial={initial}
          items={items}
          busy={false}
          onCancel={vi.fn()}
          onConfirm={onConfirm}
          dialogRef={createRef<HTMLElement>()}
        />,
      );
    });

    expect(container.textContent).toContain('Ange själv hur mycket du använde');
    expect(findButtonByText(container, 'Bekräfta').disabled).toBe(true);

    // Att ta bort raden låser upp bekräftelsen.
    act(() => {
      container.querySelector<HTMLButtonElement>('button[aria-label="Ta bort Mjöl"]')!.click();
    });
    act(() => {
      findButtonByText(container, 'Bekräfta').click();
    });
    expect(onConfirm).toHaveBeenCalledWith([{ item_id: 'egg', count: 2 }]);
  });

  it('visar "Inget dras från lagret." och inaktiverar Bekräfta när alla rader är borttagna eller 0', () => {
    const items: Item[] = [
      makeItem({ id: 'egg', name: 'Ägg', qty_type: 'count', count: 6 }),
      makeItem({ id: 'flour', name: 'Mjöl', qty_type: 'weight', amount: 500, unit: 'g' }),
    ];
    const initial: ItemUsage[] = [
      { item_id: 'egg', count: 2 },
      { item_id: 'flour', amount: 0 },
    ];

    act(() => {
      root.render(
        <CookConfirmDialog
          titleId="cook-title"
          initial={initial}
          items={items}
          busy={false}
          onCancel={vi.fn()}
          onConfirm={vi.fn()}
          dialogRef={createRef<HTMLElement>()}
        />,
      );
    });

    // Ta bort den enda raden med positiv mängd så att bara 0-raden återstår.
    const removeEgg = container.querySelector<HTMLButtonElement>('button[aria-label="Ta bort Ägg"]')!;
    act(() => {
      removeEgg.click();
    });

    expect(container.textContent).toContain('Inget dras från lagret.');
    expect(findButtonByText(container, 'Bekräfta').disabled).toBe(true);

    // Ta bort även 0-raden så att listan blir helt tom.
    const removeFlour = container.querySelector<HTMLButtonElement>('button[aria-label="Ta bort Mjöl"]')!;
    act(() => {
      removeFlour.click();
    });

    expect(container.textContent).toContain('Inget dras från lagret.');
    expect(findButtonByText(container, 'Bekräfta').disabled).toBe(true);
  });

  it('visar laddningstext och inaktiverar Avbryt när busy=true, och anropar onCancel när busy=false', () => {
    const onCancel = vi.fn();
    const items: Item[] = [makeItem({ id: 'egg', name: 'Ägg', qty_type: 'count', count: 6 })];
    const initial: ItemUsage[] = [{ item_id: 'egg', count: 2 }];
    const dialogRef = createRef<HTMLElement>();

    act(() => {
      root.render(
        <CookConfirmDialog
          titleId="cook-title"
          initial={initial}
          items={items}
          busy={true}
          onCancel={onCancel}
          onConfirm={vi.fn()}
          dialogRef={dialogRef}
        />,
      );
    });

    const busyConfirm = findButtonByText(container, 'Uppdaterar lagret…');
    const cancelDuringBusy = findButtonByText(container, 'Avbryt');
    expect(busyConfirm.disabled).toBe(true);
    expect(cancelDuringBusy.disabled).toBe(true);

    act(() => {
      cancelDuringBusy.click();
    });
    expect(onCancel).not.toHaveBeenCalled();

    // Rendera om med busy=false och kontrollera att Avbryt anropar onCancel.
    act(() => {
      root.render(
        <CookConfirmDialog
          titleId="cook-title"
          initial={initial}
          items={items}
          busy={false}
          onCancel={onCancel}
          onConfirm={vi.fn()}
          dialogRef={dialogRef}
        />,
      );
    });

    const cancelWhenReady = findButtonByText(container, 'Avbryt');
    expect(cancelWhenReady.disabled).toBe(false);

    act(() => {
      cancelWhenReady.click();
    });
    expect(onCancel).toHaveBeenCalledTimes(1);
  });

  // Hjälpare för tester med flera förpackningar av samma vara.
  const pack = (id: string, over: Partial<Item> = {}) => makeItem({
    id, name: 'Mjöl', qty_type: 'weight', amount: 500, unit: 'g', updated_at: 't', ...over,
  });
  const cand = (item: Item, needsReview = false) => ({
    item, reason: 'Inget datum', dateStatus: 'undated' as const, needsReview,
  });
  const renderDialog = (props: Partial<React.ComponentProps<typeof CookConfirmDialog>> & { items: Item[]; initial: ItemUsage[] }) => {
    act(() => {
      root.render(
        <CookConfirmDialog
          titleId="t" busy={false} onCancel={vi.fn()} onConfirm={vi.fn()}
          dialogRef={createRef<HTMLElement>()} {...props}
        />,
      );
    });
  };

  it('Byt visar jämförbara rader och ersätter bara den radens id', () => {
    const a = pack('a');
    const b = pack('b', { amount: 800 });
    const egg = makeItem({ id: 'egg', name: 'Ägg', qty_type: 'count', count: 6 });
    const onConfirm = vi.fn();
    renderDialog({
      items: [a, b, egg],
      initial: [{ item_id: 'a', amount: 100 }, { item_id: 'egg', count: 2 }],
      options: { a: { amountNote: '100 g', candidates: [cand(a), cand(b)] } },
      onConfirm,
    });

    const swap = findButtonByText(container, 'Byt');
    act(() => { swap.click(); });
    const otherPackage = findButtonByText(container, 'Mjöl · 800 g' + 'Inget datum');
    act(() => {
      otherPackage.focus();
      otherPackage.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    });
    expect(document.activeElement).toBe(swap);
    expect(swap.getAttribute('aria-expanded')).toBe('false');

    act(() => { swap.click(); });
    expect(container.textContent).toContain('Mjöl · 800 g');
    expect(container.textContent).toContain('Mjöl · 500 g');
    act(() => { findButtonByText(container, 'Mjöl · 800 g' + 'Inget datum').click(); });
    expect(document.activeElement).toBe(findButtonByText(container, 'Byt'));
    act(() => { findButtonByText(container, 'Bekräfta').click(); });
    expect(onConfirm).toHaveBeenCalledWith([{ item_id: 'b', amount: 100 }, { item_id: 'egg', count: 2 }]);
  });

  it('count 0 blockerar Bekräfta och visar hjälptexten', () => {
    const egg = makeItem({ id: 'egg', name: 'Ägg', qty_type: 'count', count: 6 });
    const onConfirm = vi.fn();
    renderDialog({ items: [egg], initial: [{ item_id: 'egg', count: 0 }], onConfirm });
    expect(container.textContent).toContain('Ange själv hur mycket du använde');
    expect(findButtonByText(container, 'Bekräfta').disabled).toBe(true);
    act(() => { findButtonByText(container, 'Bekräfta').click(); });
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it('öppen Byt stängs när bara en kandidat återstår och mängden behålls', () => {
    const a = pack('a');
    const b = pack('b', { amount: 800 });
    const onConfirm = vi.fn();
    const initial: ItemUsage[] = [{ item_id: 'a', amount: 100 }];
    renderDialog({
      items: [a, b], initial, onConfirm,
      options: { a: { amountNote: '100 g', candidates: [cand(a), cand(b)] } },
    });
    act(() => { findButtonByText(container, 'Byt').click(); });
    expect(container.textContent).toContain('Mjöl · 800 g');

    // Omläsning lämnar bara en kandidat.
    renderDialog({
      items: [a], initial, onConfirm,
      options: { a: { amountNote: '100 g', candidates: [cand(a)] } },
    });
    expect(container.textContent).not.toContain('Mjöl · 800 g');
    expect(Array.from(container.querySelectorAll('button')).some((x) => x.textContent?.trim() === 'Byt')).toBe(false);
    expect(findButtonByText(container, 'Bekräfta').disabled).toBe(false);
    act(() => { findButtonByText(container, 'Bekräfta').click(); });
    expect(onConfirm).toHaveBeenCalledWith([{ item_id: 'a', amount: 100 }]);
  });

  it('avbryt skriver inget', () => {
    const onConfirm = vi.fn();
    const onCancel = vi.fn();
    renderDialog({ items: [pack('a')], initial: [{ item_id: 'a', amount: 100 }], onConfirm, onCancel });
    act(() => { findButtonByText(container, 'Avbryt').click(); });
    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it('dubbeltryck anropar onConfirm högst en gång', () => {
    const onConfirm = vi.fn(() => new Promise<void>(() => {}));
    renderDialog({ items: [pack('a')], initial: [{ item_id: 'a', amount: 100 }], onConfirm });
    const button = findButtonByText(container, 'Bekräfta');
    act(() => { button.click(); button.click(); });
    expect(onConfirm).toHaveBeenCalledTimes(1);
  });

  it('två ingredienser mot samma id summeras', () => {
    const a = pack('a');
    const onConfirm = vi.fn();
    renderDialog({
      items: [a],
      initial: [{ item_id: 'a', amount: 100 }, { item_id: 'a', amount: 150 }],
      options: {
        a: [
          { key: 'k1', amountNote: '100 g', candidates: [cand(a)] },
          { key: 'k2', amountNote: '150 g', candidates: [cand(a)] },
        ],
      },
      onConfirm,
    });
    act(() => { findButtonByText(container, 'Bekräfta').click(); });
    expect(onConfirm).toHaveBeenCalledWith([{ item_id: 'a', amount: 250 }]);
  });

  it('mängd större än lager blockerar bekräftelse', () => {
    renderDialog({ items: [pack('a')], initial: [{ item_id: 'a', amount: 600 }] });
    expect(container.textContent).toContain('Räcker inte');
    expect(findButtonByText(container, 'Bekräfta').disabled).toBe(true);
  });

  it('markerar passerat bäst före som "bedöm själv" i valet', () => {
    const a = pack('a');
    const old = pack('old', { expires_on: '2000-01-01', date_kind: 'best_before' });
    renderDialog({
      items: [a, old],
      initial: [{ item_id: 'a', amount: 100 }],
      options: { a: { amountNote: '100 g', candidates: [cand(a), cand(old, true)] } },
    });
    act(() => { findButtonByText(container, 'Byt').click(); });
    expect(container.textContent).toContain('Bäst före passerat, bedöm själv');
  });

  it('staleIds nollställer valet och kräver nytt val', () => {
    const a = pack('a');
    const props = { items: [a], initial: [{ item_id: 'a', amount: 100 }] as ItemUsage[] };
    renderDialog(props);
    expect(findButtonByText(container, 'Bekräfta').disabled).toBe(false);

    renderDialog({ ...props, staleIds: ['a'] });
    expect(findButtonByText(container, 'Bekräfta').disabled).toBe(true);
  });

  it('valet nollställs när updated_at ändras i items', () => {
    const initial: ItemUsage[] = [{ item_id: 'a', amount: 100 }];
    renderDialog({ items: [pack('a')], initial });
    expect(findButtonByText(container, 'Bekräfta').disabled).toBe(false);

    renderDialog({ items: [pack('a', { updated_at: 't2' })], initial });
    expect(findButtonByText(container, 'Bekräfta').disabled).toBe(true);
  });

  it('Byt behåller manuell mängd mellan förpackningar med samma enhet', () => {
    const a = pack('a');
    const b = pack('b', { amount: 800 });
    const onConfirm = vi.fn();
    renderDialog({
      items: [a, b], initial: [{ item_id: 'a', amount: 120 }], onConfirm,
      options: { a: { amountNote: '100 g', candidates: [cand(a), cand(b)] } },
    });
    act(() => { findButtonByText(container, 'Byt').click(); });
    act(() => { findButtonByText(container, 'Mjöl · 800 gInget datum').click(); });
    act(() => { findButtonByText(container, 'Bekräfta').click(); });
    expect(onConfirm).toHaveBeenCalledWith([{ item_id: 'b', amount: 120 }]);
  });

  it('Byt och Ta bort har unika aria-labels, med radnummer vid upprepade namn', () => {
    const a = pack('a');
    const b = pack('b', { amount: 800 });
    const egg = makeItem({ id: 'egg', name: 'Ägg', qty_type: 'count', count: 6 });
    renderDialog({
      items: [a, b, egg],
      initial: [{ item_id: 'a', amount: 100 }, { item_id: 'b', amount: 100 }, { item_id: 'egg', count: 1 }],
      options: {
        a: [
          { key: 'k1', ingredientName: 'Mjöl', amountNote: '100 g', candidates: [cand(a), cand(b)] },
          { key: 'k2', ingredientName: 'Mjöl', amountNote: '100 g', candidates: [cand(a), cand(b)] },
        ],
      } as never,
    });
    const labels = Array.from(container.querySelectorAll('button'))
      .map((x) => x.getAttribute('aria-label') ?? '')
      .filter((l) => l.startsWith('Byt förpackning') || l.startsWith('Ta bort'));
    expect(new Set(labels).size).toBe(labels.length);
    expect(labels.filter((l) => l.startsWith('Ta bort Mjöl')).every((l) => /\(rad \d+\)/.test(l))).toBe(true);
    expect(labels).toContain('Ta bort Ägg');
    expect(labels.some((l) => /^Byt förpackning för Mjöl \(rad \d+\)$/.test(l))).toBe(true);
  });

  it('blandade enheter för samma förpackning visar fel och spärrar Bekräfta utan krasch', () => {
    const a = pack('a');
    const onConfirm = vi.fn();
    renderDialog({
      items: [a],
      initial: [{ item_id: 'a', amount: 100 }, { item_id: 'a', count: 2 }],
      options: {
        a: [
          { key: 'k1', amountNote: '100 g', candidates: [cand(a)] },
          { key: 'k2', amountNote: '2 st', candidates: [cand(a)] },
        ],
      },
      onConfirm,
    });
    expect(container.textContent).toContain('olika enheter');
    expect(findButtonByText(container, 'Bekräfta').disabled).toBe(true);
    act(() => { findButtonByText(container, 'Bekräfta').click(); });
    expect(onConfirm).not.toHaveBeenCalled();
  });
});
