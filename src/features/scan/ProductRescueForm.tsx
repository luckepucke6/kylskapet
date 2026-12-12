import { useEffect, useRef, useState } from 'react';
import { Button } from '../../components/Button';
import { CameraCapture } from '../../components/CameraCapture';
import { supabase } from '../../lib/supabase';
import { rememberPlacement, saveProduct } from '../products/api';
import { trimBrand } from '../products/brandSuggestions';
import { renamedSearchTerms, validateProductName } from '../products/productName';
import { useBrandSuggestions } from '../products/useBrandSuggestions';
import { categories } from '../shopping/PutAwayFields';
import { Chips } from '../../components/Choice';
import type { ItemCategory, Place } from '../inventory/types';
import { NUTRITION_UNCERTAIN_TEXT, nutritionStatus } from '../products/nutritionStatus';
import type { BaseNutrition, Product } from '../products/types';

type VisionBasis = '100g' | '100ml' | 'unknown';
type Nutrient = keyof BaseNutrition;

interface ProductVisionResult {
  name: string;
  brand: string | null;
  per100: BaseNutrition;
  basis: VisionBasis;
  confidence?: string;
  package_weight_g: number | null;
}

interface ProductRescueFormProps {
  barcode: string;
  householdId: string;
  /** Med platser visas platsval, och valet sparas som produktens standardplats. */
  places?: Place[];
  mode?: 'photo' | 'manual' | 'rename';
  product?: Product;
  initialCategory?: ItemCategory;
  onSaved: (product: Product) => void;
  onCancel: () => void;
  onSavingChange?: (saving: boolean) => void;
}

const nutrients: { key: Nutrient; label: string }[] = [
  { key: 'kcal', label: 'kcal' },
  { key: 'protein', label: 'Protein (g)' },
  { key: 'carbs', label: 'Kolhydrater (g)' },
  { key: 'fat', label: 'Fett (g)' },
  { key: 'sugar', label: 'Socker (g)' },
  { key: 'salt', label: 'Salt (g)' },
  { key: 'fiber', label: 'Fiber (g)' },
];

const emptyNutrition: BaseNutrition = {
  kcal: null,
  protein: null,
  carbs: null,
  fat: null,
  sugar: null,
  salt: null,
  fiber: null,
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isNullableNumber(value: unknown): value is number | null {
  return value === null || (typeof value === 'number' && Number.isFinite(value));
}

function parseVisionResult(value: unknown): ProductVisionResult {
  if (!isRecord(value) || typeof value.name !== 'string' || !isRecord(value.per100)) {
    throw new Error('Produkten kunde inte läsas. Prova igen eller fyll i själv.');
  }
  const per100 = value.per100;
  const keys: Nutrient[] = ['kcal', 'protein', 'carbs', 'fat', 'sugar', 'salt', 'fiber'];
  if (!keys.every((key) => isNullableNumber(per100[key]))) {
    throw new Error('Produkten kunde inte läsas. Prova igen eller fyll i själv.');
  }
  const basis = value.basis;
  if (basis !== '100g' && basis !== '100ml' && basis !== 'unknown') {
    throw new Error('Produkten kunde inte läsas. Prova igen eller fyll i själv.');
  }
  if (value.brand !== null && typeof value.brand !== 'string') {
    throw new Error('Produkten kunde inte läsas. Prova igen eller fyll i själv.');
  }
  if (!isNullableNumber(value.package_weight_g)) {
    throw new Error('Produkten kunde inte läsas. Prova igen eller fyll i själv.');
  }
  return {
    name: value.name,
    brand: value.brand,
    per100: {
      kcal: per100.kcal as number | null,
      protein: per100.protein as number | null,
      carbs: per100.carbs as number | null,
      fat: per100.fat as number | null,
      sugar: per100.sugar as number | null,
      salt: per100.salt as number | null,
      fiber: per100.fiber as number | null,
    },
    basis,
    package_weight_g: value.package_weight_g,
    confidence: typeof value.confidence === 'string' ? value.confidence : undefined,
  };
}

function responseStatus(error: unknown): number | null {
  if (!isRecord(error) || !('context' in error)) return null;
  const context = error.context;
  return context instanceof Response ? context.status : null;
}

function visionErrorMessage(error: unknown): string {
  const status = responseStatus(error);
  if (status === 429) return 'Dagens kvot är slut. Försök igen i morgon.';
  if (status === 502) return 'Bilden kunde inte tolkas. Prova med en tydligare bild eller fyll i själv.';
  if (status === 401) return 'Du behöver logga in för att läsa av en produkt.';
  if (status === 400 || status === 413) return 'Bilden kunde inte användas. Prova med en annan bild eller fyll i själv.';
  if (status !== null) return 'Produkten kunde inte läsas just nu. Prova igen eller fyll i själv.';
  if (error instanceof Error && /[åäö]/i.test(error.message)) return error.message;
  return 'Produkten kunde inte läsas. Prova igen eller fyll i själv.';
}

async function imageToBase64(file: File): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const image = await new Promise<HTMLImageElement>((resolve, reject) => {
      const element = new Image();
      element.onload = () => resolve(element);
      element.onerror = () => reject(new Error('Bilden kunde inte öppnas. Prova en annan bild.'));
      element.src = url;
    });
    const scale = Math.min(1, 1600 / Math.max(image.naturalWidth, image.naturalHeight));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Bilden kunde inte bearbetas.');
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.8));
    if (!blob) throw new Error('Bilden kunde inte bearbetas.');
    const bytes = new Uint8Array(await blob.arrayBuffer());
    let binary = '';
    for (let index = 0; index < bytes.length; index += 0x8000) {
      binary += String.fromCharCode(...bytes.subarray(index, index + 0x8000));
    }
    return btoa(binary);
  } finally {
    URL.revokeObjectURL(url);
  }
}

function numberValue(value: string): number | null {
  if (!value.trim()) return null;
  const parsed = Number(value.replace(',', '.'));
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : null;
}

function BrandSuggestions({ householdId, input, onSelect }: {
  householdId: string;
  input: string;
  onSelect: (brand: string) => void;
}) {
  const suggestions = useBrandSuggestions(householdId, input);
  const row = useRef<HTMLDivElement>(null);
  const hasSuggestions = suggestions.length > 0;

  useEffect(() => {
    const viewport = window.visualViewport;
    if (!viewport || !hasSuggestions) return;
    function revealSuggestions() {
      const element = row.current;
      if (viewport && element?.parentElement?.contains(document.activeElement)
        && element.getBoundingClientRect().bottom > viewport.offsetTop + viewport.height) {
        element.scrollIntoView({ block: 'center', inline: 'nearest' });
      }
    }
    revealSuggestions();
    viewport.addEventListener('resize', revealSuggestions);
    return () => viewport.removeEventListener('resize', revealSuggestions);
  }, [hasSuggestions]);

  if (!hasSuggestions) return null;
  return (
    <div ref={row} role="group" aria-label="Tidigare märken" className="flex min-w-0 gap-2 overflow-x-auto">
      {suggestions.map((brand) => (
        <Button key={brand} variant="secondary" className="min-h-14! min-w-12 max-w-full shrink-0 wrap-anywhere" onClick={() => onSelect(brand)}>
          {brand}
        </Button>
      ))}
    </div>
  );
}

export function ProductRescueForm({
  barcode,
  householdId,
  places = [],
  mode = 'photo',
  product: existingProduct,
  initialCategory = 'other',
  onSaved,
  onCancel,
  onSavingChange,
}: ProductRescueFormProps) {
  const renaming = mode === 'rename';
  const [category, setCategory] = useState<ItemCategory>(initialCategory);
  const [placeId, setPlaceId] = useState<string | null>(null);
  const [name, setName] = useState(existingProduct?.name ?? '');
  const [brand, setBrand] = useState(trimBrand(existingProduct?.brand) ?? '');
  const [initialIdentity, setInitialIdentity] = useState({ name, brand });
  const [brandEdited, setBrandEdited] = useState(false);
  const [showBrandSuggestions, setShowBrandSuggestions] = useState(false);
  const [nutrition, setNutrition] = useState<BaseNutrition>(emptyNutrition);
  const [packageWeight, setPackageWeight] = useState('');
  const [basis, setBasis] = useState<VisionBasis>('100g');
  const [lowConfidence, setLowConfidence] = useState(false);
  const [source, setSource] = useState<'ai' | 'manual'>('manual');
  const [editing, setEditing] = useState(mode !== 'photo');
  const [loadingPhoto, setLoadingPhoto] = useState(false);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);
  const [pendingPlacement, setPendingPlacement] = useState<{ product: Product; place: Place } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const status = nutritionStatus(nutrition);

  async function readPhotos(files: File[]) {
    const selected = files.slice(0, 2);
    if (!selected.length) return;
    setError(null);
    setLoadingPhoto(true);
    try {
      const images = await Promise.all(selected.map(async (file) => ({
        media_type: 'image/jpeg' as const,
        image_base64: await imageToBase64(file),
      })));
      const { data, error: invokeError } = await supabase.functions.invoke<unknown>('product-vision', {
        body: { barcode, images },
      });
      if (invokeError) throw invokeError;
      const result = parseVisionResult(data);
      const photoName = result.name.slice(0, 100);
      const photoBrand = trimBrand(result.brand) ?? '';
      setName(photoName);
      setBrand(photoBrand);
      setInitialIdentity({ name: photoName, brand: photoBrand });
      setBrandEdited(false);
      setShowBrandSuggestions(false);
      setNutrition(result.per100);
      setPackageWeight(result.package_weight_g === null ? '' : String(result.package_weight_g));
      setBasis(result.basis);
      setLowConfidence(result.confidence === 'low');
      setSource('ai');
      setEditing(true);
    } catch (reason) {
      setError(visionErrorMessage(reason));
    } finally {
      setLoadingPhoto(false);
    }
  }

  function startManualEntry() {
    setError(null);
    setName('');
    setBrand('');
    setInitialIdentity({ name: '', brand: '' });
    setBrandEdited(false);
    setShowBrandSuggestions(false);
    setNutrition(emptyNutrition);
    setPackageWeight('');
    setBasis('100g');
    setLowConfidence(false);
    setSource('manual');
    setEditing(true);
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (savingRef.current) return;
    let productName: string;
    try {
      productName = validateProductName(name);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Kontrollera produktens namn.');
      return;
    }
    if (!/^\d{8,14}$/.test(barcode)) {
      setError('Streckkoden är ogiltig.');
      return;
    }
    const chosenPlace = pendingPlacement?.place ?? places.find((place) => place.id === placeId);
    const productBrand = trimBrand(brand);
    const editedFields = {
      nameEdited: productName !== initialIdentity.name.trim(),
      brandEdited: brandEdited && (productBrand ?? '') !== initialIdentity.brand,
    };
    const product: Product = existingProduct ? {
      ...existingProduct,
      name: productName,
      brand: editedFields.brandEdited ? productBrand : existingProduct.brand,
      searchTerms: renamedSearchTerms(existingProduct.searchTerms, existingProduct.name, productName, 20),
    } : {
      householdId,
      barcode,
      name: productName,
      brand: productBrand,
      baseNutrition: nutrition,
      nutriscore: null,
      nova: null,
      packageWeightG: numberValue(packageWeight),
      defaultPlaceId: chosenPlace?.id ?? null,
      defaultLocation: chosenPlace && chosenPlace.kind !== 'custom' ? chosenPlace.kind : null,
      category,
      imageUrl: null,
      allergens: [],
      traces: [],
      searchTerms: productBrand ? [productName, productBrand] : [productName],
      ingredientsText: null,
      ingredientsKnown: false,
      source,
      nutritionStatus: source === 'ai' && (basis !== '100g' || lowConfidence) ? 'suspect' : status,
    };
    savingRef.current = true;
    setSaving(true);
    onSavingChange?.(true);
    setError(null);
    let saved = pendingPlacement?.product;
    try {
      if (!saved) {
        const result = await saveProduct(product, editedFields);
        saved = result ?? product;
      }
      if (chosenPlace) {
        const placement = { product: saved, place: chosenPlace };
        setPendingPlacement(placement);
        await rememberPlacement(householdId, barcode, chosenPlace, category);
        saved = {
          ...saved,
          defaultPlaceId: chosenPlace.id,
          defaultLocation: chosenPlace.kind === 'custom' ? saved.defaultLocation : chosenPlace.kind,
          category,
        };
      }
      onSaved(saved);
    } catch (reason) {
      setError(saved && chosenPlace
        ? 'Produkten sparades. Platsen kunde inte sparas.'
        : reason instanceof Error ? reason.message : 'Produkten kunde inte sparas.');
    } finally {
      savingRef.current = false;
      setSaving(false);
      onSavingChange?.(false);
    }
  }

  if (!editing) {
    return (
      <div className="flex flex-col gap-4">
        <div>
          <h2 className="sk-title-2">Rädda okänd vara</h2>
          <p className="sk-small">{barcode}</p>
        </div>
        {cameraOpen ? (
          <CameraCapture
            onDone={(files) => {
              setCameraOpen(false);
              void readPhotos(files);
            }}
            onCancel={() => setCameraOpen(false)}
          />
        ) : (
          <Button className="min-h-14! min-w-12" disabled={loadingPhoto} onClick={() => setCameraOpen(true)}>
            {loadingPhoto ? 'Läser bilden…' : 'Fota förpackningen'}
          </Button>
        )}
        <input
          id={`rescue-photo-${barcode}`}
          type="file"
          accept="image/*"
          multiple
          className="hidden"
          disabled={loadingPhoto}
          onChange={(event) => {
            const files = Array.from(event.currentTarget.files ?? []);
            event.currentTarget.value = '';
            void readPhotos(files);
          }}
        />
        <Button
          variant="secondary"
          className="min-h-14! min-w-12 self-start underline"
          disabled={loadingPhoto}
          onClick={() => document.getElementById(`rescue-photo-${barcode}`)?.click()}
        >
          Välj bild från telefonen
        </Button>
        <Button variant="secondary" className="min-h-14! min-w-12" disabled={loadingPhoto} onClick={startManualEntry}>Fyll i själv</Button>
        {error && <p className="sk-small text-status-expired" role="alert">{error}</p>}
        <Button variant="secondary" className="min-h-14! min-w-12" onClick={onCancel}>Stäng</Button>
      </div>
    );
  }

  return (
    <form className="flex flex-col gap-4" onSubmit={(event) => void submit(event)}>
      <div>
        <h2 className="sk-title-2">{renaming ? 'Ändra produktuppgifter' : 'Kontrollera produktuppgifterna'}</h2>
        <p className="sk-small">{barcode}</p>
      </div>
      {renaming && (
        <p className="sk-small">Ändringarna gäller nästa skanning. Tidigare lagerposter behåller sitt namn.</p>
      )}
      <fieldset disabled={saving || Boolean(pendingPlacement)} className="flex min-w-0 flex-col gap-4">
        <label className="flex flex-col gap-2">
          <span className="sk-field-label">Namn</span>
          <input required maxLength={100} value={name} onChange={(event) => setName(event.target.value)} className="min-h-14 rounded-lg border border-border bg-surface px-4 text-base text-ink" />
        </label>
        <div className="flex min-w-0 flex-col gap-2">
          <label className="flex flex-col gap-2">
            <span className="sk-field-label">Märke</span>
            <input
              value={brand}
              onChange={(event) => {
                setBrand(event.target.value);
                setBrandEdited(true);
                setShowBrandSuggestions(true);
              }}
              className="min-h-14 rounded-lg border border-border bg-surface px-4 text-base text-ink"
            />
          </label>
          {brandEdited && (
            <BrandSuggestions
              householdId={householdId}
              input={showBrandSuggestions ? brand : ''}
              onSelect={(suggestion) => {
                setBrand(suggestion);
                setShowBrandSuggestions(false);
              }}
            />
          )}
        </div>
        {!renaming && (
          <>
            <div className="flex flex-col gap-2 [&_button]:min-h-14 [&_button]:min-w-12">
              <span className="sk-field-label">Kategori</span>
              <Chips scroll label="Kategori" options={categories} value={category} onChange={setCategory} />
            </div>
            {places.length > 0 && (
              <div className="flex flex-col gap-2 [&_button]:min-h-14 [&_button]:min-w-12">
                <span className="sk-field-label">Plats</span>
                <Chips
                  scroll
                  label="Plats"
                  options={places.map((place) => ({ value: place.id, label: place.name }))}
                  value={placeId ?? ''}
                  onChange={setPlaceId}
                />
              </div>
            )}
            <fieldset className="flex flex-col gap-3">
              <legend className="sk-field-label">
                {basis === 'unknown'
                  ? 'Näringsvärden (mängdangivelse okänd)'
                  : `Näringsvärden per ${basis === '100ml' ? '100 ml' : '100 g'}`}
              </legend>
              {basis === '100ml' && (
                <p className="sk-small" role="status">
                  Appen sparar näringsvärden i fält som tolkas per 100 g, men underlaget anger per 100 ml.
                </p>
              )}
              <div className="grid grid-cols-2 gap-3">
                {nutrients.map(({ key, label }) => (
                  <label key={key} className="flex flex-col gap-2">
                    <span className="sk-small">{label}</span>
                    <input
                      type="number"
                      min="0"
                      step="any"
                      inputMode="decimal"
                      value={nutrition[key] ?? ''}
                      onChange={(event) => setNutrition((previous) => ({
                        ...previous,
                        [key]: numberValue(event.target.value),
                      }))}
                      className="min-h-14 rounded-lg border border-border bg-surface px-4 text-base text-ink"
                    />
                  </label>
                ))}
              </div>
            </fieldset>
            <label className="flex flex-col gap-2">
              <span className="sk-field-label">Förpackningsvikt (g)</span>
              <input
                type="number"
                min="0"
                step="any"
                inputMode="decimal"
                value={packageWeight}
                onChange={(event) => setPackageWeight(event.target.value)}
                className="min-h-14 rounded-lg border border-border bg-surface px-4 text-base text-ink"
              />
            </label>
            {(status === 'suspect' || status === 'incomplete') && (
              <p className="sk-small" role="status">{NUTRITION_UNCERTAIN_TEXT}</p>
            )}
          </>
        )}
      </fieldset>
      {error && <p className="sk-small text-status-expired" role="alert">{error}</p>}
      <div className="flex flex-wrap gap-2">
        <Button type="submit" className="min-h-14! min-w-12" disabled={saving}>
          {saving ? 'Sparar…' : pendingPlacement ? 'Försök spara platsen igen' : renaming && !brandEdited ? 'Spara namn' : 'Spara vara'}
        </Button>
        <Button
          type="button"
          variant="secondary"
          className="min-h-14! min-w-12"
          disabled={saving}
          onClick={() => pendingPlacement ? onSaved(pendingPlacement.product) : onCancel()}
        >
          {pendingPlacement ? 'Fortsätt utan platsvalet' : 'Avbryt'}
        </Button>
      </div>
    </form>
  );
}
