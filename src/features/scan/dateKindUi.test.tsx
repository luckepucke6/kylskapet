// @vitest-environment jsdom
import { act, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ExpiryPicker } from '../../components/Choice';
import { dateKindLabel, nextDateKind, type Place } from '../inventory/types';
import type { Product } from '../products/types';
import type { BatchEntryDetails } from './batchQueue';
import { RowInlineEditor } from './RowInlineEditor';
import { ScanEntrySheet } from './ScanEntrySheet';

// Hoppa över arkets animation men behåll formulärets kontroller.
vi.mock('../../components/Motion/BottomSheet', () => ({
  BottomSheet: ({ onClose, children }: { onClose: () => void; children: (close: () => void) => ReactNode }) =>
    <section role="dialog">{children(onClose)}</section>,
}));

const pantry: Place = { id: 'pantry-1', household_id: 'hh-1', name: 'Skafferi', kind: 'pantry', sort_order: 0 };
const product = {
  householdId: 'hh-1', barcode: '01234567', name: 'Ris', brand: null, searchTerms: [],
  baseNutrition: null, nutriscore: null, nova: null, packageWeightG: null, defaultPlaceId: null,
  defaultLocation: 'pantry', category: 'dry', imageUrl: null, allergens: [], traces: [],
  ingredientsText: null, ingredientsKnown: false, source: 'off', nutritionStatus: 'ok',
} as unknown as Product;
const dated: BatchEntryDetails = {
  placeId: pantry.id, category: 'dry', qtyType: 'count', count: 1, level: 4,
  amount: null, unit: null, expiresOn: '2026-12-20',
};

describe('nextDateKind och etiketter', () => {
  it('hanterar nytt, ändrat och rensat datum', () => {
    expect(nextDateKind('', '2026-12-20', 'use_by')).toBeNull();
    expect(nextDateKind('2026-12-21', null, null)).toBe('best_before');
    expect(nextDateKind('2026-12-21', '2026-12-20', 'use_by')).toBe('use_by');
    expect(nextDateKind('2026-12-21', '2026-12-20', null)).toBeNull();
    expect(nextDateKind('2026-12-21', '2026-12-20', undefined)).toBeNull();
  });

  it('ger Datum för omärkta datum', () => {
    expect(dateKindLabel(null)).toBe('Datum');
    expect(dateKindLabel(undefined)).toBe('Datum');
    expect(dateKindLabel('best_before')).toBe('Bäst före');
    expect(dateKindLabel('use_by')).toBe('Sista förbrukningsdag');
  });
});

describe('datumtyp i gränssnittet', () => {
  let container: HTMLDivElement;
  let root: ReturnType<typeof createRoot>;
  beforeEach(() => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    container = document.createElement('div');
    document.body.append(container);
    root = createRoot(container);
  });
  afterEach(() => {
    act(() => root.unmount());
    container.remove();
    vi.unstubAllGlobals();
  });

  const radio = (group: string, label: string) =>
    [...container.querySelectorAll<HTMLButtonElement>(`[role="radiogroup"][aria-label="${group}"] [role="radio"]`)]
      .find((b) => b.textContent?.trim() === label);
  const kindGroup = 'Förpackningens datummärkning';

  it('ExpiryPicker har etiketten Datum', () => {
    act(() => root.render(<ExpiryPicker value="" onChange={vi.fn()} />));
    expect(container.querySelector('[role="radiogroup"][aria-label="Datum"]')).not.toBeNull();
    expect(container.textContent).not.toContain('Bäst före');
  });

  it('RowInlineEditor visar märkningsval först när datum finns och sparar valet', () => {
    const onChange = vi.fn();
    act(() => root.render(<RowInlineEditor details={{ ...dated, expiresOn: null }} disabled={false} onChange={onChange} onMore={vi.fn()} />));
    expect(container.querySelector(`[aria-label="${kindGroup}"]`)).toBeNull();

    act(() => root.render(<RowInlineEditor details={{ ...dated, dateKind: 'best_before' }} disabled={false} onChange={onChange} onMore={vi.fn()} />));
    expect(radio(kindGroup, 'Bäst före')?.getAttribute('aria-checked')).toBe('true');
    act(() => radio(kindGroup, 'Sista förbrukningsdag')!.click());
    expect(onChange).toHaveBeenLastCalledWith({ ...dated, dateKind: 'use_by' });
    act(() => radio(kindGroup, 'Datum')!.click());
    expect(onChange).toHaveBeenLastCalledWith({ ...dated, dateKind: null });
  });

  it('RowInlineEditor behåller märkningen när datumet ändras och rensar den med datumet', () => {
    const onChange = vi.fn();
    act(() => root.render(<RowInlineEditor details={{ ...dated, dateKind: 'use_by' }} disabled={false} onChange={onChange} onMore={vi.fn()} />));
    act(() => radio('Datum', 'Inget datum')!.click());
    expect(onChange).toHaveBeenLastCalledWith({ ...dated, expiresOn: null, dateKind: null });
  });

  it('ScanEntrySheet visar Datum för omärkt datum och sparar utan påhittad märkning', () => {
    const onSave = vi.fn();
    act(() => root.render(<ScanEntrySheet product={product} places={[pantry]} details={dated} onSave={onSave} onClose={vi.fn()} />));
    expect(container.textContent).toContain('Datum');
    expect(radio(kindGroup, 'Datum')?.getAttribute('aria-checked')).toBe('true');

    act(() => radio(kindGroup, 'Sista förbrukningsdag')!.click());
    expect(radio(kindGroup, 'Sista förbrukningsdag')?.getAttribute('aria-checked')).toBe('true');
    const save = [...container.querySelectorAll('button')].find((b) => b.textContent === 'Spara');
    act(() => save?.click());
    expect(onSave).toHaveBeenCalledWith(expect.objectContaining({ expiresOn: '2026-12-20', dateKind: 'use_by' }));
  });
});
