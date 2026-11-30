import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Button } from '../../components/Button';
import { useHousehold } from '../auth/useHousehold';
import { ErrorMessage, InventoryFrame } from '../inventory/components/InventoryFrame';
import { addSavedRecipe, updateSavedRecipe } from './saved';
import type { RecipeCategory } from './saved';
import { useSavedRecipes } from './useSavedRecipes';

const categories: { value: RecipeCategory; label: string }[] = [
  { value: 'breakfast', label: 'Frukost' },
  { value: 'lunch', label: 'Lunch' },
  { value: 'dinner', label: 'Middag' },
  { value: 'snack', label: 'Mellanmål' },
  { value: 'lunchbox', label: 'Matlådor' },
];

function parseLines(value: string): string[] {
  return value.split('\n').map((line) => line.trim()).filter(Boolean);
}

export function SavedRecipeFormPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { householdId, loading: householdLoading, error: householdError } = useHousehold();
  const { recipes, loading: recipesLoading, error: recipesError } = useSavedRecipes(householdId);
  const recipe = recipes.find((candidate) => candidate.id === id);
  const [initializedId, setInitializedId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<RecipeCategory>('dinner');
  const [portions, setPortions] = useState('2');
  const [minutes, setMinutes] = useState('0');
  const [ingredients, setIngredients] = useState('');
  const [steps, setSteps] = useState('');
  const [sourceUrl, setSourceUrl] = useState('');
  const [favorite, setFavorite] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!id || !recipe || initializedId === id) return;
    setTitle(recipe.title);
    setCategory(recipe.category);
    setPortions(String(recipe.portions));
    setMinutes(String(recipe.minutes));
    setIngredients(recipe.ingredients.join('\n'));
    setSteps(recipe.steps.join('\n'));
    setSourceUrl(recipe.source_url ?? '');
    setFavorite(recipe.favorite);
    setInitializedId(id);
  }, [id, initializedId, recipe]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!householdId) {
      setError('Hushållet kunde inte hämtas.');
      return;
    }
    const cleanedTitle = title.trim();
    const cleanedUrl = sourceUrl.trim();
    const parsedIngredients = parseLines(ingredients);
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
      steps: parsedSteps,
      source_url: cleanedUrl || null,
      favorite,
    };
    try {
      if (id && recipe) {
        await updateSavedRecipe(id, { ...fields, source: recipe.source });
      } else {
        await addSavedRecipe({ ...fields, household_id: householdId, source: 'manual' });
      }
      navigate('/recept/sparade');
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Kunde inte spara receptet.');
    } finally {
      setBusy(false);
    }
  }

  if (id && (householdLoading || recipesLoading)) {
    return <InventoryFrame title="Recept" active="recipe"><p className="sk-small">Hämtar receptet…</p></InventoryFrame>;
  }
  if (id && !recipe) {
    return (
      <InventoryFrame title="Recept" active="recipe">
        {householdError && <ErrorMessage>{householdError}</ErrorMessage>}
        {recipesError && <ErrorMessage>{recipesError}</ErrorMessage>}
        {!recipesError && !householdError && <ErrorMessage>Receptet kunde inte hittas.</ErrorMessage>}
        <Link className="min-h-11 self-start py-2 font-bold text-ink underline" to="/recept/sparade">Till mina recept</Link>
      </InventoryFrame>
    );
  }

  return (
    <InventoryFrame title={id ? 'Redigera recept' : 'Nytt recept'} active="recipe">
      {householdError && <ErrorMessage>{householdError}</ErrorMessage>}
      {recipesError && <ErrorMessage>{recipesError}</ErrorMessage>}
      {error && <ErrorMessage>{error}</ErrorMessage>}
      <form className="flex flex-col gap-5" onSubmit={(event) => void submit(event)}>
        <label className="flex flex-col gap-2 font-bold">
          Titel
          <input
            required
            autoFocus
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            className="min-h-14 rounded-lg border border-border bg-surface px-4 text-ink"
          />
        </label>
        <label className="flex flex-col gap-2 font-bold">
          Kategori
          <select
            value={category}
            onChange={(event) => setCategory(event.target.value as RecipeCategory)}
            className="min-h-14 rounded-lg border border-border bg-surface px-4 text-ink"
          >
            {categories.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
          </select>
        </label>
        <label className="flex flex-col gap-2 font-bold">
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
        <label className="flex flex-col gap-2 font-bold">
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
        <label className="flex flex-col gap-2 font-bold">
          Ingredienser (en per rad, högst 60)
          <textarea
            rows={6}
            value={ingredients}
            onChange={(event) => setIngredients(event.target.value)}
            className="min-h-32 rounded-lg border border-border bg-surface p-4 text-ink"
          />
        </label>
        <label className="flex flex-col gap-2 font-bold">
          Steg (ett per rad, högst 40)
          <textarea
            rows={6}
            value={steps}
            onChange={(event) => setSteps(event.target.value)}
            className="min-h-32 rounded-lg border border-border bg-surface p-4 text-ink"
          />
        </label>
        <label className="flex flex-col gap-2 font-bold">
          Källänk (valfri)
          <input
            type="url"
            value={sourceUrl}
            onChange={(event) => setSourceUrl(event.target.value)}
            placeholder="https://"
            className="min-h-14 rounded-lg border border-border bg-surface px-4 text-ink"
          />
        </label>
        <label className="flex min-h-11 items-center gap-3 font-bold">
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
