import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { BackButton } from '../../components/BackButton/BackButton';
import { Button } from '../../components/Button';
import { Chips } from '../../components/Choice';
import { Skeleton } from '../../components/Skeleton/Skeleton';
import { SkeletonCard } from '../../components/Skeleton/SkeletonCard';
import { useDelayedFlag } from '../../components/Skeleton/useDelayedFlag';
import { keys } from '../../lib/queryKeys';
import { useHousehold } from '../auth/useHousehold';
import { ErrorMessage, InventoryFrame } from '../inventory/components/InventoryFrame';
import { addSavedRecipe, importRecipe, updateSavedRecipe } from './saved';
import type { ImportedRecipe, ParsedIngredient, RecipeCategory, SavedRecipeSource } from './saved';
import type { RecipeMacros } from './macros';
import { useSavedRecipes } from './useSavedRecipes';

const categories: { value: RecipeCategory; label: string }[] = [
  { value: 'breakfast', label: 'Frukost' },
  { value: 'lunch', label: 'Lunch' },
  { value: 'dinner', label: 'Middag' },
  { value: 'snack', label: 'Mellanmål' },
  { value: 'lunchbox', label: 'Matlådor' },
  { value: 'dessert', label: 'Efterrätt' },
];

function parseLines(value: string): string[] {
  return value.split('\n').map((line) => line.trim()).filter(Boolean);
}

export function SavedRecipeFormPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { householdId, loading: householdLoading, error: householdError } = useHousehold();
  const { recipes, loading: recipesLoading, error: recipesError } = useSavedRecipes(householdId);
  const recipe = recipes.find((candidate) => candidate.id === id);
  const showFormSkeletons = useDelayedFlag(Boolean(id) && (householdLoading || recipesLoading));
  const [initializedId, setInitializedId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<RecipeCategory>('dinner');
  const [portions, setPortions] = useState('2');
  const [minutes, setMinutes] = useState('0');
  const [ingredients, setIngredients] = useState('');
  const [ingredientsParsed, setIngredientsParsed] = useState<ParsedIngredient[] | null>(null);
  const [steps, setSteps] = useState('');
  // Makron följer med oförändrade vid redigering och import
  const [macros, setMacros] = useState<RecipeMacros | null>(null);
  const [sourceUrl, setSourceUrl] = useState('');
  const [favorite, setFavorite] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Import från länk eller bild (bara nytt recept).
  const [importUrl, setImportUrl] = useState('');
  const [importText, setImportText] = useState('');
  const [showText, setShowText] = useState(false);
  const [importing, setImporting] = useState(false);
  const [imported, setImported] = useState(false);
  const [newSource, setNewSource] = useState<SavedRecipeSource>('manual');
  const fileInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!id || !recipe || initializedId === id) return;
    setTitle(recipe.title);
    setCategory(recipe.category);
    setPortions(String(recipe.portions));
    setMinutes(String(recipe.minutes));
    setIngredients(recipe.ingredients.join('\n'));
    setIngredientsParsed(recipe.ingredients_parsed ?? null);
    setSteps(recipe.steps.join('\n'));
    setMacros(recipe.macros ?? null);
    setSourceUrl(recipe.source_url ?? '');
    setFavorite(recipe.favorite);
    setInitializedId(id);
  }, [id, initializedId, recipe]);

  // Fyller i formuläret med ett importerat recept.
  function applyImported(recipe: ImportedRecipe) {
    setTitle(recipe.title);
    setCategory(recipe.category);
    setPortions(String(recipe.portions));
    setMinutes(String(recipe.minutes));
    setIngredients(recipe.ingredients.join('\n'));
    setIngredientsParsed(recipe.ingredients_parsed ?? null);
    setSteps(recipe.steps.join('\n'));
    setMacros(recipe.macros ?? null);
    setImported(true);
  }

  // Kör importen, visar fel i felrutan och fyller i fälten vid lyckat svar.
  async function runImport(input: { url: string } | { file: File } | { text: string }) {
    setImporting(true);
    setError(null);
    setImported(false);
    try {
      const result = await importRecipe(input);
      applyImported(result);
      if ('url' in input) {
        setSourceUrl(input.url);
        setNewSource('link');
      } else if ('text' in input) {
        // Fritext har ingen särskild källtyp
        setNewSource('manual');
      } else {
        setNewSource('photo');
      }
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Kunde inte läsa receptet.');
    } finally {
      setImporting(false);
    }
  }

  function importFromUrl() {
    const url = importUrl.trim();
    if (!/^https?:\/\//i.test(url)) {
      setError('Länken måste börja med http:// eller https://.');
      return;
    }
    void runImport({ url });
  }

  // Skickar den inskrivna texten till Haiku för strukturering.
  function importFromText() {
    const text = importText.trim();
    if (text.length < 20) {
      setError('Texten är för kort. Skriv minst 20 tecken.');
      return;
    }
    void runImport({ text });
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!householdId) {
      setError('Hushållet kunde inte hämtas.');
      return;
    }
    const cleanedTitle = title.trim();
    const cleanedUrl = sourceUrl.trim();
    const parsedIngredients = parseLines(ingredients);
    const parsedIngredientsToSave = ingredientsParsed
      // Jämför mot samma rensade rader som sparas (tomma rader ignoreras)
      && parsedIngredients.length === ingredientsParsed.length
      && parsedIngredients.every((line, index) => line === ingredientsParsed[index].raw.trim())
      ? ingredientsParsed
      : null;
    const parsedSteps = parseLines(steps);
    const parsedPortions = Number(portions);
    const parsedMinutes = Number(minutes);
    if (!cleanedTitle) {
      setError('Ange en titel för receptet.');
      return;
    }
    if (!Number.isInteger(parsedPortions) || parsedPortions < 1 || parsedPortions > 50) {
      setError('Portioner måste vara ett heltal mellan 1 och 50.');
      return;
    }
    if (!Number.isInteger(parsedMinutes) || parsedMinutes < 0 || parsedMinutes > 1000) {
      setError('Minuter måste vara ett heltal mellan 0 och 1000.');
      return;
    }
    if (parsedIngredients.length > 60) {
      setError('Receptet får ha högst 60 ingredienser.');
      return;
    }
    if (parsedSteps.length > 40) {
      setError('Receptet får ha högst 40 steg.');
      return;
    }
    if (cleanedUrl && !/^https?:\/\//i.test(cleanedUrl)) {
      setError('Källänken måste börja med http:// eller https://.');
      return;
    }

    setBusy(true);
    setError(null);
    const fields = {
      title: cleanedTitle,
      category,
      portions: parsedPortions,
      minutes: parsedMinutes,
      ingredients: parsedIngredients,
      ingredients_parsed: parsedIngredientsToSave,
      steps: parsedSteps,
      macros,
      source_url: cleanedUrl || null,
      favorite,
    };
    try {
      if (id && recipe) {
        await updateSavedRecipe(id, { ...fields, source: recipe.source });
      } else {
        await addSavedRecipe({ ...fields, household_id: householdId, source: newSource });
      }
      await queryClient.invalidateQueries({ queryKey: keys.savedRecipes(householdId) });
      navigate('/recept/sparade');
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Kunde inte spara receptet.');
    } finally {
      setBusy(false);
    }
  }

  if (id && (householdLoading || recipesLoading)) {
    return (
      <InventoryFrame back title="Redigera recept" active="recipe">
        <BackButton className="min-h-12 min-w-12" />
        <div className="flex flex-col gap-5" aria-busy="true">
          {[0, 1, 2, 3].map((index) => <SkeletonCard key={index} visible={showFormSkeletons} lines={2} />)}
        </div>
      </InventoryFrame>
    );
  }
  if (id && !recipe) {
    return (
      <InventoryFrame back title="Recept" active="recipe">
        <BackButton className="min-h-12 min-w-12" />
        {householdError && <ErrorMessage>{householdError}</ErrorMessage>}
        {recipesError && <ErrorMessage>{recipesError}</ErrorMessage>}
        {!recipesError && !householdError && <ErrorMessage>Receptet kunde inte hittas.</ErrorMessage>}
        <Link className="min-h-12 min-w-12 self-start py-2 font-medium text-ink underline" to="/recept/sparade">Till mina recept</Link>
      </InventoryFrame>
    );
  }

  return (
    <InventoryFrame back title={id ? 'Redigera recept' : 'Nytt recept'} active="recipe">
      <BackButton className="min-h-12 min-w-12" />
      {householdError && <ErrorMessage>{householdError}</ErrorMessage>}
      {recipesError && <ErrorMessage>{recipesError}</ErrorMessage>}
      {error && <ErrorMessage>{error}</ErrorMessage>}
      {!id && (
        <section className="mb-5 flex flex-col gap-3 rounded-lg border border-border bg-surface p-4">
          <h2 className="sk-title-3">Importera recept</h2>
          <input
            type="url"
            value={importUrl}
            onChange={(event) => setImportUrl(event.target.value)}
            placeholder="https://"
            aria-label="Receptlänk"
            disabled={importing}
            className="min-h-14 rounded-lg border border-border bg-surface px-4 text-ink"
          />
          <div className="flex flex-wrap gap-3">
            <Button variant="secondary" disabled={importing || busy || !importUrl.trim()} onClick={importFromUrl}>
              Hämta från länk
            </Button>
            <Button variant="secondary" disabled={importing || busy} onClick={() => fileInput.current?.click()}>
              Fota eller välj bild
            </Button>
            <Button variant="secondary" disabled={importing || busy} onClick={() => setShowText((v) => !v)}>
              Skriv eller klistra in
            </Button>
          </div>
          {showText && (
            <div className="flex flex-col gap-2">
              <textarea
                value={importText}
                onChange={(event) => setImportText(event.target.value.slice(0, 8000))}
                maxLength={8000}
                rows={8}
                placeholder="Klistra in eller skriv receptet här"
                aria-label="Recepttext"
                disabled={importing}
                className="min-h-32 rounded-lg border border-border bg-surface px-4 py-3 text-ink"
              />
              <p className="sk-small">{importText.length} / 8000 tecken</p>
              <Button variant="secondary" disabled={importing || busy || importText.trim().length < 20} onClick={importFromText}>
                Strukturera
              </Button>
            </div>
          )}
          <input
            ref={fileInput}
            type="file"
            accept="image/*"
            capture="environment"
            className="hidden"
            onChange={(event) => {
              const file = event.target.files?.[0];
              event.target.value = '';
              if (file) void runImport({ file });
            }}
          />
          {importing && (
            <div role="status" aria-label="Läser receptet" aria-busy="true" className="flex flex-col gap-2">
              <Skeleton variant="line" width="60%" height={18} />
              <Skeleton variant="line" width="40%" height={18} />
            </div>
          )}
          {imported && !importing && <p className="sk-small">Kontrollera uppgifterna innan du sparar.</p>}
        </section>
      )}
      <form className="flex flex-col gap-5" onSubmit={(event) => void submit(event)}>
        <label className="flex flex-col gap-2 font-medium">
          Titel
          <input
            required
            autoFocus
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            className="min-h-14 rounded-lg border border-border bg-surface px-4 text-ink"
          />
        </label>
        <div className="[&_button]:min-h-12 [&_button]:min-w-12">
          <span className="sk-field-label">Kategori</span>
          <Chips scroll label="Kategori" options={categories} value={category} onChange={setCategory} />
        </div>
        <label className="flex flex-col gap-2 font-medium">
          Portioner
          <input
            type="number"
            min="1"
            max="50"
            step="1"
            required
            value={portions}
            onChange={(event) => setPortions(event.target.value)}
            className="min-h-14 rounded-lg border border-border bg-surface px-4 text-ink"
          />
        </label>
        <label className="flex flex-col gap-2 font-medium">
          Minuter
          <input
            type="number"
            min="0"
            max="1000"
            step="1"
            required
            value={minutes}
            onChange={(event) => setMinutes(event.target.value)}
            className="min-h-14 rounded-lg border border-border bg-surface px-4 text-ink"
          />
        </label>
        <label className="flex flex-col gap-2 font-medium">
          Ingredienser (en per rad, högst 60)
          <textarea
            rows={6}
            value={ingredients}
            onChange={(event) => setIngredients(event.target.value)}
            className="min-h-32 rounded-lg border border-border bg-surface p-4 text-ink"
          />
        </label>
        <label className="flex flex-col gap-2 font-medium">
          Steg (ett per rad, högst 40)
          <textarea
            rows={6}
            value={steps}
            onChange={(event) => setSteps(event.target.value)}
            className="min-h-32 rounded-lg border border-border bg-surface p-4 text-ink"
          />
        </label>
        <label className="flex flex-col gap-2 font-medium">
          Källänk (valfri)
          <input
            type="url"
            value={sourceUrl}
            onChange={(event) => setSourceUrl(event.target.value)}
            placeholder="https://"
            className="min-h-14 rounded-lg border border-border bg-surface px-4 text-ink"
          />
        </label>
        <label className="flex min-h-12 min-w-12 items-center gap-3 font-medium">
          <input
            type="checkbox"
            checked={favorite}
            onChange={(event) => setFavorite(event.target.checked)}
            className="h-5 w-5"
          />
          Favorit
        </label>
        <div className="flex flex-wrap gap-3">
          <Button type="submit" variant="large" disabled={busy || householdLoading}>
            {busy ? 'Sparar…' : 'Spara'}
          </Button>
          <Button variant="secondary" disabled={busy} onClick={() => navigate('/recept/sparade')}>
            Avbryt
          </Button>
        </div>
      </form>
    </InventoryFrame>
  );
}
