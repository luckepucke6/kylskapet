import { useState } from 'react';
import { Button } from '../../components/Button';
import { CameraCapture } from '../../components/CameraCapture';
import { supabase } from '../../lib/supabase';
import { rememberPlacement, saveProduct } from '../products/api';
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
  onSaved: (product: Product) => void;
  onCancel: () => void;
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

export function ProductRescueForm({
  barcode,
  householdId,
  places = [],
  onSaved,
  onCancel,
}: ProductRescueFormProps) {
  const [category, setCategory] = useState<ItemCategory>('other');
  const [placeId, setPlaceId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [brand, setBrand] = useState('');
  const [nutrition, setNutrition] = useState<BaseNutrition>(emptyNutrition);
  const [packageWeight, setPackageWeight] = useState('');
  const [basis, setBasis] = useState<VisionBasis>('100g');
  const [lowConfidence, setLowConfidence] = useState(false);
  const [source, setSource] = useState<'ai' | 'manual'>('manual');
  const [editing, setEditing] = useState(false);
  const [loadingPhoto, setLoadingPhoto] = useState(false);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [saving, setSaving] = useState(false);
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
      setName(result.name.slice(0, 100));
      setBrand((result.brand ?? '').slice(0, 80));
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
    setNutrition(emptyNutrition);
    setPackageWeight('');
    setBasis('100g');
    setLowConfidence(false);
    setSource('manual');
    setEditing(true);
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const productName = name.trim().slice(0, 100);
    if (!productName) {
      setError('Fyll i produktens namn.');
      return;
    }
    if (!/^\d{8,14}$/.test(barcode)) {
      setError('Streckkoden är ogiltig.');
      return;
    }
    const chosenPlace = places.find((place) => place.id === placeId);
    const product: Product = {
      householdId,
      barcode,
      name: productName,
      brand: brand.trim() || null,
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
      searchTerms: [productName, brand.trim()].filter(Boolean),
      ingredientsText: null,
      ingredientsKnown: false,
      source,
      nutritionStatus: source === 'ai' && (basis !== '100g' || lowConfidence) ? 'suspect' : status,
    };
    setSaving(true);
    setError(null);
    try {
      await saveProduct(product);
      if (chosenPlace) {
        // Kolumnen default_place_id kommer med migration 0026; ett fel här ska inte stoppa räddningen.
        await rememberPlacement(householdId, barcode, chosenPlace, category).catch(() => undefined);
      }
      onSaved(product);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Produkten kunde inte sparas.');
    } finally {
      setSaving(false);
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
          <Button disabled={loadingPhoto} onClick={() => setCameraOpen(true)}>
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
          className="self-start underline"
          disabled={loadingPhoto}
          onClick={() => document.getElementById(`rescue-photo-${barcode}`)?.click()}
        >
          Välj bild från telefonen
        </Button>
        <Button variant="secondary" disabled={loadingPhoto} onClick={startManualEntry}>Fyll i själv</Button>
        {error && <p className="sk-small text-status-expired" role="alert">{error}</p>}
        <Button variant="secondary" onClick={onCancel}>Stäng</Button>
      </div>
    );
  }

  return (
    <form className="flex flex-col gap-4" onSubmit={(event) => void submit(event)}>
      <div>
        <h2 className="sk-title-2">Kontrollera produktuppgifterna</h2>
        <p className="sk-small">{barcode}</p>
      </div>
      <label className="flex flex-col gap-2">
        <span className="sk-field-label">Namn</span>
        <input required maxLength={100} value={name} onChange={(event) => setName(event.target.value)} className="min-h-14 rounded-lg border border-border bg-surface px-4 text-base text-ink" />
      </label>
      <label className="flex flex-col gap-2">
        <span className="sk-field-label">Märke</span>
        <input maxLength={80} value={brand} onChange={(event) => setBrand(event.target.value)} className="min-h-14 rounded-lg border border-border bg-surface px-4 text-base text-ink" />
      </label>
      <div className="flex flex-col gap-2">
        <span className="sk-field-label">Kategori</span>
        <Chips scroll label="Kategori" options={categories} value={category} onChange={setCategory} />
      </div>
      {places.length > 0 && (
        <div className="flex flex-col gap-2">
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
      {error && <p className="sk-small text-status-expired" role="alert">{error}</p>}
      <div className="flex flex-wrap gap-2">
        <Button type="submit" disabled={saving}>{saving ? 'Sparar…' : 'Spara vara'}</Button>
        <Button type="button" variant="secondary" disabled={saving} onClick={onCancel}>Avbryt</Button>
      </div>
    </form>
  );
}
