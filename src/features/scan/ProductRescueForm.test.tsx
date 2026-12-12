// @vitest-environment jsdom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const { invoke, rememberPlacement, saveProduct } = vi.hoisted(() => ({
  invoke: vi.fn(),
  rememberPlacement: vi.fn(),
  saveProduct: vi.fn(),
}));

vi.mock('../../lib/supabase', () => ({ supabase: { functions: { invoke } } }));
vi.mock('../products/api', () => ({ rememberPlacement, saveProduct }));
// Förslagen hämtas från en fast lista, men filtreras med riktiga filterBrandSuggestions.
const { knownBrands } = vi.hoisted(() => ({
  knownBrands: ['Santa Maria', 'Salomon', 'Sam', 'Sans', 'Sanna', 'Sandra', 'Rosa Sås'],
}));
vi.mock('../products/useBrandSuggestions', async () => {
  const { filterBrandSuggestions } = await vi.importActual<typeof import('../products/brandSuggestions')>('../products/brandSuggestions');
  return { useBrandSuggestions: (_household: string, input: string) => filterBrandSuggestions(knownBrands, input) };
});

import type { Place } from '../inventory/types';
import type { Product } from '../products/types';
import { ProductRescueForm } from './ProductRescueForm';

const barcode = '7312345678901';
const householdId = 'hh-1';
const visionProduct = {
  name: 'Knäckebröd',
  brand: 'Testbageriet',
  per100: { kcal: 350, protein: 10, carbs: 70, fat: 3, sugar: 2, salt: 1, fiber: 5 },
  basis: '100g',
  package_weight_g: 500,
};

describe('ProductRescueForm', () => {
  let container: HTMLDivElement;
  let root: Root;
  const onSaved = vi.fn();
  const onCancel = vi.fn();

  beforeEach(() => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    vi.resetAllMocks();
    invoke.mockResolvedValue({ data: visionProduct, error: null });
    saveProduct.mockResolvedValue(undefined);
    rememberPlacement.mockResolvedValue(undefined);
    container = document.createElement('div');
    document.body.append(container);
    root = createRoot(container);
    act(() => root.render(
      <ProductRescueForm barcode={barcode} householdId={householdId} onSaved={onSaved} onCancel={onCancel} />,
    ));
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  function button(label: string) {
    return [...container.querySelectorAll('button')].find((candidate) => candidate.textContent?.trim() === label);
  }

  function nameInput() {
    return container.querySelector<HTMLInputElement>('input[required]')!;
  }

  async function selectPhoto() {
    vi.stubGlobal('URL', class extends URL {
      static createObjectURL = vi.fn(() => 'blob:product-photo');
      static revokeObjectURL = vi.fn();
    });
    vi.stubGlobal('Image', class {
      naturalWidth = 3200;
      naturalHeight = 1600;
      onload?: () => void;

      set src(_url: string) {
        queueMicrotask(() => this.onload?.());
      }
    });
    const drawImage = vi.fn();
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(
      { drawImage } as unknown as CanvasRenderingContext2D,
    );
    const jpeg = Object.assign(new Blob(['ABC'], { type: 'image/jpeg' }), {
      arrayBuffer: async () => Uint8Array.of(65, 66, 67).buffer,
    });
    const toBlob = vi.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation((callback) => callback(jpeg));

    const input = container.querySelector<HTMLInputElement>('input[type="file"]')!;
    Object.defineProperty(input, 'files', { value: [new File(['bild'], 'produkt.png', { type: 'image/png' })] });
    await act(async () => input.dispatchEvent(new Event('change', { bubbles: true })));

    expect(drawImage).toHaveBeenCalledExactlyOnceWith(expect.anything(), 0, 0, 1600, 800);
    expect(toBlob).toHaveBeenCalledExactlyOnceWith(expect.any(Function), 'image/jpeg', 0.8);
  }

  it('sparar med source manual när användaren väljer Fyll i själv', async () => {
    act(() => button('Fyll i själv')?.click());
    const input = nameInput();
    const setValue = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!;
    act(() => {
      setValue.call(input, 'Havregryn');
      input.dispatchEvent(new Event('input', { bubbles: true }));
    });
    await act(async () => button('Spara vara')?.click());

    expect(invoke).not.toHaveBeenCalled();
    expect(saveProduct).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({
      barcode, householdId, name: 'Havregryn', source: 'manual',
    }), { brandEdited: false, nameEdited: true });
  });

  it('sparar vald kategori och plats och lämnar dem vidare till onSaved', async () => {
    const pantry: Place = { id: 'pantry-1', household_id: householdId, name: 'Skafferi', kind: 'pantry', sort_order: 0 };
    const fridge: Place = { ...pantry, id: 'fridge-1', kind: 'fridge', name: 'Kyl' };
    act(() => root.render(
      <ProductRescueForm
        barcode={barcode} householdId={householdId} places={[pantry, fridge]} onSaved={onSaved} onCancel={onCancel}
      />,
    ));
    act(() => button('Fyll i själv')?.click());
    const input = nameInput();
    const setValue = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!;
    act(() => {
      setValue.call(input, 'Yoghurt');
      input.dispatchEvent(new Event('input', { bubbles: true }));
      button('Mejeri')?.click();
      button('Kyl')?.click();
    });
    await act(async () => button('Spara vara')?.click());

    expect(onSaved).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({
      name: 'Yoghurt', category: 'dairy', defaultPlaceId: fridge.id, defaultLocation: 'fridge',
    }));
    expect(rememberPlacement).toHaveBeenCalledExactlyOnceWith(householdId, barcode, fridge, 'dairy');
  });

  it('sparar fototolkade produktuppgifter med source ai', async () => {
    await selectPhoto();

    expect(invoke).toHaveBeenCalledExactlyOnceWith('product-vision', {
      body: { barcode, images: [{ media_type: 'image/jpeg', image_base64: 'QUJD' }] },
    });
    expect(nameInput().value).toBe(visionProduct.name);
    await act(async () => button('Spara vara')?.click());

    expect(saveProduct).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({
      barcode, householdId, name: visionProduct.name, source: 'ai',
    }), { brandEdited: false, nameEdited: false });
  });

  it('väntar med att spara fototolkade uppgifter tills användaren bekräftar', async () => {
    await selectPhoto();

    expect(container.querySelector('h2')?.textContent).toBe('Kontrollera produktuppgifterna');
    expect(saveProduct).not.toHaveBeenCalled();
    expect(onSaved).not.toHaveBeenCalled();

    await act(async () => button('Spara vara')?.click());

    expect(saveProduct).toHaveBeenCalledOnce();
    expect(onSaved).toHaveBeenCalledExactlyOnceWith(saveProduct.mock.calls[0][0]);
  });

  it.each([
    [429, 'Dagens kvot är slut. Försök igen i morgon.'],
    [502, 'Bilden kunde inte tolkas. Prova med en tydligare bild eller fyll i själv.'],
  ])('visar ett felmeddelande för HTTP %i', async (status, message) => {
    invoke.mockResolvedValue({ data: null, error: { context: new Response(null, { status }) } });

    await selectPhoto();

    expect(container.querySelector('[role="alert"]')?.textContent).toBe(message);
    expect(saveProduct).not.toHaveBeenCalled();
  });

  it('visar Näringsvärden osäkra när fototolkningen saknar energivärde', async () => {
    invoke.mockResolvedValue({
      data: { ...visionProduct, per100: { ...visionProduct.per100, kcal: null } },
      error: null,
    });

    await selectPhoto();

    expect(container.querySelector('[role="status"]')?.textContent).toBe('Näringsvärden osäkra');
  });

  describe('märkesförslag', () => {
    function brandInput() {
      return [...container.querySelectorAll('label')].find((l) => l.textContent?.startsWith('Märke'))!.querySelector('input')!;
    }
    function type(input: HTMLInputElement, value: string) {
      const setValue = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!;
      act(() => {
        setValue.call(input, value);
        input.dispatchEvent(new Event('input', { bubbles: true }));
      });
    }
    function suggestionLabels() {
      return [...container.querySelectorAll('[aria-label="Tidigare märken"] button')].map((b) => b.textContent);
    }

    beforeEach(() => act(() => button('Fyll i själv')?.click()));

    it('visar inga förslag vid ett tecken', () => {
      type(brandInput(), 's');
      expect(suggestionLabels()).toEqual([]);
    });

    it('visar högst fem förslag vid två tecken, prefixträffar först', () => {
      type(brandInput(), 'sa');
      const labels = suggestionLabels();
      expect(labels).toHaveLength(5);
      expect(labels[0]).toBe('Santa Maria');
    });

    it('fyller fältet när ett förslag trycks och döljer förslagen', () => {
      type(brandInput(), 'sa');
      act(() => button('Santa Maria')?.click());
      expect(brandInput().value).toBe('Santa Maria');
      expect(suggestionLabels()).toEqual([]);
    });

    it('sparar fritext som inte finns bland förslagen', async () => {
      type(nameInput(), 'Sås');
      type(brandInput(), 'Helt nytt märke');
      await act(async () => button('Spara vara')?.click());
      expect(saveProduct).toHaveBeenCalledWith(expect.objectContaining({ brand: 'Helt nytt märke' }), { brandEdited: true, nameEdited: true });
    });

    it('skickar bara brandEdited när bara märket ändrats på en befintlig produkt', async () => {
      const existing = { ...({} as Product), householdId, barcode, name: 'Mjölk', brand: 'Arla', searchTerms: ['Mjölk', 'Arla'] } as Product;
      act(() => root.render(
        <ProductRescueForm key="rename" barcode={barcode} householdId={householdId} mode="rename" product={existing} onSaved={onSaved} onCancel={onCancel} />,
      ));
      type(brandInput(), 'Valio');
      await act(async () => button('Spara vara')?.click());
      expect(saveProduct).toHaveBeenCalledExactlyOnceWith(
        expect.objectContaining({ name: 'Mjölk', brand: 'Valio' }), { brandEdited: true, nameEdited: false });
    });

    it('begränsar namn och märke till 80 kodpunkter vid spar utan maxLength', async () => {
      expect(brandInput().hasAttribute('maxlength')).toBe(false);
      type(nameInput(), 'Sås');
      type(brandInput(), '😀'.repeat(85));
      await act(async () => button('Spara vara')?.click());
      const saved = saveProduct.mock.calls[0][0];
      expect(Array.from(saved.brand)).toHaveLength(80);
    });
  });
});
