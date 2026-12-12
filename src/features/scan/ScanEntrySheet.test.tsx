// @vitest-environment jsdom
import { act, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import type { Place } from '../inventory/types';
import type { Product } from '../products/types';
import { ScanEntrySheet } from './ScanEntrySheet';
import type { BatchEntryDetails } from './batchQueue';

const product: Product = {
  householdId: 'hh-1',
  barcode: '01234567',
  name: 'Knäckebröd',
  brand: null,
  searchTerms: ['knäckebröd'],
  baseNutrition: { kcal: 350, protein: 10, carbs: 70, fat: 3, sugar: 2, salt: 1, fiber: 5 },
  nutriscore: 'b',
  nova: 2,
  packageWeightG: 500,
  defaultPlaceId: null,
  defaultLocation: 'pantry',
  category: 'bread',
  imageUrl: null,
  allergens: ['gluten'],
  traces: [],
  ingredientsText: 'Rågmjöl, salt',
  ingredientsKnown: true,
  source: 'off',
  nutritionStatus: 'ok',
};
const pantry: Place = { id: 'pantry-1', household_id: 'hh-1', name: 'Skafferi', kind: 'pantry', sort_order: 0 };

// Hoppa över arkets animation, men behåll formulärets riktiga kontroller.
vi.mock('../../components/Motion/BottomSheet', () => ({
  BottomSheet: ({ onClose, children }: {
    onClose: () => void;
    children: (close: () => void) => ReactNode;
  }) => <section role="dialog">{children(onClose)}</section>,
}));

it('visar att skanningen pausas och sparar redigerad plats och antal', () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  const container = document.createElement('div');
  document.body.append(container);
  const root = createRoot(container);
  const onSave = vi.fn();
  const fridge: Place = { ...pantry, id: 'fridge-1', kind: 'fridge', name: 'Kyl' };
  const details: BatchEntryDetails = {
    placeId: pantry.id, category: 'bread', qtyType: 'count', count: 2,
    level: 4, amount: null, unit: null, expiresOn: null,
  };

  try {
    act(() => root.render(
      <ScanEntrySheet product={product} places={[pantry, fridge]} details={details} onSave={onSave} onClose={vi.fn()} />,
    ));

    expect(container.textContent).toContain('Skanningen är pausad');
    const place = [...container.querySelectorAll<HTMLButtonElement>('[role="radio"]')]
      .find((button) => button.textContent?.trim() === 'Kyl');
    act(() => {
      place?.click();
      container.querySelector<HTMLButtonElement>('button[aria-label="Öka"]')?.click();
    });
    expect(onSave).not.toHaveBeenCalled();

    const save = [...container.querySelectorAll('button')].find((button) => button.textContent === 'Spara');
    act(() => save?.click());
    expect(onSave).toHaveBeenCalledExactlyOnceWith({ ...details, placeId: fridge.id, count: 3 });
  } finally {
    act(() => root.unmount());
    container.remove();
    vi.unstubAllGlobals();
  }
});
