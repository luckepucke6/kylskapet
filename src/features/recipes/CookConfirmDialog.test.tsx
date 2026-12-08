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

  it('visar hjälptext för rad med amount 0 och skickar inte med den i onConfirm', () => {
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

    expect(container.textContent).toContain('Mängden kunde inte läsas från receptet – ange själv.');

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
});
