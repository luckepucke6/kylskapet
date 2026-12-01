import { useEffect, useMemo, useState, type Dispatch, type SetStateAction } from 'react';
import { BookOpen, CookingPot, Minus, Plus, ShoppingCart } from '@phosphor-icons/react';
import { Link } from 'react-router-dom';
import { Button } from '../../components/Button';
import { DateStatusPill } from '../../components/DateStatusPill';
import { useAuth } from '../auth/AuthProvider';
import { useHousehold } from '../auth/useHousehold';
import { EmptyMessage, ErrorMessage, InventoryFrame } from '../inventory/components/InventoryFrame';
import { useItems } from '../inventory/hooks';
import type { Item } from '../inventory/types';
import { useShoppingItems } from '../shopping/hooks';
import { useRestockPrompt } from '../shopping/RestockPrompt';
import { searchItems } from '../shopping/match';
import { cookRecipe, fetchRecipes, type HealthLevel, type RecipeCategory } from './api';
import { addSavedRecipe, recipeToSaved } from './saved';
import type { Recipe } from './usage';

const recipeCategoryLabels: Record<RecipeCategory, string> = {
  breakfast: 'Frukost',
  lunch: 'Lunch',
  dinner: 'Middag',
  snack: 'Mellanmål',
  lunchbox: 'Matlådor',
  dessert: 'Efterrätt',
};

const recipeCategoryOptions: { value: RecipeCategory | 'any'; label: string }[] = [
  { value: 'any', label: 'Alla' },
  { value: 'breakfast', label: 'Frukost' },
  { value: 'lunch', label: 'Lunch' },
  { value: 'dinner', label: 'Middag' },
  { value: 'snack', label: 'Mellanmål' },
  { value: 'lunchbox', label: 'Matlådor' },
  { value: 'dessert', label: 'Efterrätt' },
];

const healthLevelLabels: Record<HealthLevel, string> = {
  any: 'Valfritt',
  healthy: 'Hälsosamt',
  balanced: 'Balanserat',
  indulgent: 'Lyxigare',
};

const healthLevelOptions: { value: HealthLevel; label: string }[] = [
  { value: 'any', label: healthLevelLabels.any },
  { value: 'healthy', label: healthLevelLabels.healthy },
  { value: 'balanced', label: healthLevelLabels.balanced },
  { value: 'indulgent', label: healthLevelLabels.indulgent },
];

function isRecipe(value: unknown): value is Recipe {
  if (!value || typeof value !== 'object') return false;
  const recipe = value as Partial<Recipe>;
  return typeof recipe.title === 'string'
    && typeof recipe.minutes === 'number'
    && (recipe.category === 'breakfast'
      || recipe.category === 'lunch'
      || recipe.category === 'dinner'
      || recipe.category === 'snack'
      || recipe.category === 'lunchbox'
      || recipe.category === 'dessert')
    && typeof recipe.portions === 'number'
    && Array.isArray(recipe.uses)
    && Array.isArray(recipe.missing)
    && Array.isArray(recipe.steps)
    && (recipe.health === undefined
      || recipe.health === 'any'
      || recipe.health === 'healthy'
      || recipe.health === 'balanced'
      || recipe.health === 'indulgent')
    && (recipe.cooked === undefined || typeof recipe.cooked === 'boolean');
}

function readSavedRecipes(storageKey: string): Recipe[] {
  try {
    const saved = sessionStorage.getItem(storageKey);
    if (!saved) return [];
    const parsed: unknown = JSON.parse(saved);
    return Array.isArray(parsed) ? parsed.filter(isRecipe) : [];
  } catch {
    return [];
  }
}

function RecipeCard({
  recipe,
  items,
  refreshItems,
  addMissingFromRecipe,
  onSaveFavorite,
  onCooked,
  itemsLoading,
  askRestock,
}: {
  recipe: Recipe;
  items: Item[];
  refreshItems: () => Promise<void>;
  addMissingFromRecipe: (names: string[], title: string) => Promise<void>;
  onSaveFavorite: (recipe: Recipe) => Promise<void>;
  onCooked: () => void;
  itemsLoading: boolean;
  askRestock: (before: Item[], after: Item[]) => Promise<void>;
}) {
  const [confirming, setConfirming] = useState(false);
  const [cooking, setCooking] = useState(false);
  const [addingMissing, setAddingMissing] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [shoppingMessage, setShoppingMessage] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);
  const itemById = new Map(items.map((item) => [item.id, item]));
  const affectedNames = Array.from(new Set(
    recipe.uses
      .filter(({ item_id }) => itemById.has(item_id))
      .map(({ item_id }) => itemById.get(item_id)!.name),
  ));
  const missing = recipe.missing.slice(0, 3);

  async function addMissing() {
    setActionError(null);
    setShoppingMessage(null);
    setAddingMissing(true);
    try {
      await addMissingFromRecipe(missing, recipe.title);
      setShoppingMessage('Inköpslistan har uppdaterats.');
    } catch (reason) {
      setActionError(reason instanceof Error ? reason.message : 'Kunde inte uppdatera inköpslistan.');
    } finally {
      setAddingMissing(false);
    }
  }

  async function confirmCook() {
    setActionError(null);
    setCooking(true);
    try {
      const updated = await cookRecipe(recipe, items);
      await refreshItems();
      setConfirming(false);
      onCooked();
      // Slå ihop uppdaterade varor med lagret och fråga om varor som blev slut.
      const updatedById = new Map(updated.map((item) => [item.id, item]));
      // Släpp "cooking" innan dialogen visas så att den inte hänger kvar medan frågan väntar.
      setCooking(false);
      await askRestock(items, items.map((item) => updatedById.get(item.id) ?? item));
    } catch (reason) {
      setActionError(reason instanceof Error ? reason.message : 'Kunde inte uppdatera lagret.');
    } finally {
      setCooking(false);
    }
  }

  async function saveFavorite() {
    setActionError(null);
    setSaving(true);
    try {
      await onSaveFavorite(recipe);
      setSaved(true);
    } catch (reason) {
      setActionError(reason instanceof Error ? reason.message : 'Kunde inte spara receptet.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <article className="sk-card flex flex-col gap-4">
      <header className="flex items-start justify-between gap-3">
        <h2 className="sk-title-2">{recipe.title}</h2>
        <div className="flex flex-wrap items-center justify-end gap-2">
          <span className="sk-small">{recipeCategoryLabels[recipe.category]} · {recipe.portions} portioner</span>
          {recipe.health && <span className="sk-pill">{healthLevelLabels[recipe.health]}</span>}
          <span className="sk-pill shrink-0">{recipe.minutes} min</span>
        </div>
      </header>

      <section aria-label="Varor som används" className="flex flex-col gap-2">
        <h3 className="sk-title-3">Använder:</h3>
        {recipe.uses.length ? (
          <ul className="flex list-disc flex-col gap-2 pl-5">
            {recipe.uses.map((use, index) => {
              const item = itemById.get(use.item_id);
              return (
                <li key={`${use.item_id}-${index}`}>
                  <span>{item?.name ?? use.name}</span>
                  {use.amount_note && <span className="text-ink-muted"> · {use.amount_note}</span>}
                  {item?.expires_on && <span className="ml-2 inline-flex align-middle"><DateStatusPill date={item.expires_on} /></span>}
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="sk-small">Inga varor angivna.</p>
        )}
      </section>

      <section aria-label="Saknade varor" className="flex flex-col gap-3 rounded-lg bg-status-soon-bg p-4">
        <h3 className="sk-title-3">SAKNADE VAROR</h3>
        {missing.length ? (
          <>
            <p className="m-0 font-bold">Saknas: {missing.join(', ')}</p>
            <Button variant="soft" onClick={() => void addMissing()} disabled={addingMissing}>
              <ShoppingCart weight="bold" aria-hidden="true" />
              {addingMissing ? 'Lägger till…' : 'Lägg saknade på inköpslistan'}
            </Button>
          </>
        ) : (
          <p className="m-0">Inget saknas.</p>
        )}
      </section>

      {actionError && <ErrorMessage>{actionError}</ErrorMessage>}
      {shoppingMessage && <p role="status" className="sk-pill sk-pill--ok self-start">{shoppingMessage}</p>}

      <Button variant="soft" disabled={saved || saving} onClick={() => void saveFavorite()}>
        {saved ? 'Sparad ✓' : saving ? 'Sparar…' : 'Spara som favorit'}
      </Button>

      <details className="rounded-lg bg-surface-muted p-4">
        <summary className="min-h-11 cursor-pointer py-2 font-bold">Visa steg</summary>
        <ol className="flex list-decimal flex-col gap-2 pl-5">
          {recipe.steps.map((step, index) => <li key={`${index}-${step}`}>{step}</li>)}
        </ol>
      </details>

      {recipe.cooked ? (
        <p role="status" className="sk-pill sk-pill--ok self-start">Lagret har uppdaterats.</p>
      ) : (
        <Button variant="large" onClick={() => setConfirming(true)} disabled={cooking || itemsLoading}>
          <CookingPot weight="bold" aria-hidden="true" />
          Jag lagade det här
        </Button>
      )}

      {confirming && (
        <div className="fixed inset-0 z-20 flex items-center justify-center bg-ink/50 p-5">
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby={`cook-title-${recipe.title}`}
            className="w-full max-w-md rounded-lg bg-bg p-5 shadow-card"
          >
            <h2 id={`cook-title-${recipe.title}`} className="sk-title-2">Bekräfta tillagning</h2>
            <p>
              Det här sänker mängden på {affectedNames.length ? affectedNames.join(', ') : 'inga lagervaror'}.
            </p>
            <div className="flex flex-wrap justify-end gap-3">
              <Button variant="secondary" onClick={() => setConfirming(false)} disabled={cooking}>Avbryt</Button>
              <Button onClick={() => void confirmCook()} disabled={cooking || itemsLoading}>
                {cooking ? 'Uppdaterar lagret…' : 'Bekräfta'}
              </Button>
            </div>
          </section>
        </div>
      )}
    </article>
  );
}

export function RecipesPage() {
  const { session } = useAuth();
  const { householdId, error: householdError } = useHousehold();
  const { items, loading: itemsLoading, error: itemsError, refresh } = useItems(householdId);
  const { addMissingFromRecipe } = useShoppingItems(householdId);
  const { askRestock, dialog: restockDialog } = useRestockPrompt(householdId);
  const [recipes, setRecipes] = useState<Recipe[]>([]);
  const [loadedStorageKey, setLoadedStorageKey] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [storageError, setStorageError] = useState<string | null>(null);
  const [category, setCategory] = useState<RecipeCategory | 'any'>('any');
  const [portions, setPortions] = useState(2);
  const [maxMissing, setMaxMissing] = useState(2);
  const [count, setCount] = useState(3);
  const [healthLevel, setHealthLevel] = useState<HealthLevel>('any');
  const [pantryQuery, setPantryQuery] = useState('');
  const [selectedItemIds, setSelectedItemIds] = useState<string[]>([]);
  // Bara varor i lager (samma regel som inStock i Edge Function)
  const stockItems = useMemo(() => items.filter((item) => {
    if (item.qty_type === 'level') return (item.level ?? 0) > 0;
    if (item.qty_type === 'count') return (item.count ?? 0) > 0;
    return (item.amount ?? 0) > 0;
  }), [items]);
  const pantryChoices = useMemo(() => {
    const matches = pantryQuery.trim() ? searchItems(pantryQuery.trim(), stockItems) : stockItems;
    return matches.slice(0, 200);
  }, [stockItems, pantryQuery]);
  // Valda id:n och namn kommer från samma filtrerade mängd
  const selectedItems = stockItems.filter((item) => selectedItemIds.includes(item.id)).slice(0, 20);
  const selectedNames = selectedItems.map(({ name }) => name);
  // Rensa valda id:n som inte längre finns i listan
  useEffect(() => {
    if (itemsLoading) return;
    const valid = new Set(stockItems.map(({ id }) => id));
    setSelectedItemIds((current) => {
      const next = current.filter((id) => valid.has(id));
      return next.length === current.length ? current : next;
    });
  }, [stockItems, itemsLoading]);
  const storageKey = session?.user.id && householdId
    ? `skafferi-recipes:${session.user.id}:${householdId}`
    : null;

  useEffect(() => {
    if (!storageKey) {
      setRecipes([]);
      setLoadedStorageKey(null);
      return;
    }
    setRecipes(readSavedRecipes(storageKey));
    setLoadedStorageKey(storageKey);
  }, [storageKey]);

  useEffect(() => {
    if (!storageKey || loadedStorageKey !== storageKey) return;
    try {
      sessionStorage.setItem(storageKey, JSON.stringify(recipes));
      setStorageError(null);
    } catch {
      setStorageError('Recepten kunde inte sparas för den här sessionen.');
    }
  }, [loadedStorageKey, recipes, storageKey]);

  async function loadRecipes() {
    setLoading(true);
    setError(null);
    try {
      const fetched = await fetchRecipes({
        category,
        portions,
        maxMissing,
        count,
        healthLevel,
        ...(selectedNames.length ? { mustUse: selectedNames } : {}),
      });
      setRecipes((current) => fetched.map((recipe) => (
        current.some((saved) => saved.title === recipe.title && saved.cooked)
          ? { ...recipe, cooked: true }
          : recipe
      )));
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Kunde inte hämta recept');
    } finally {
      setLoading(false);
    }
  }

  async function saveFavorite(recipe: Recipe) {
    if (!householdId) throw new Error('Hushållet kunde inte hämtas.');
    await addSavedRecipe(recipeToSaved(recipe, householdId));
  }

  return (
    <InventoryFrame title="Recept" active="recipe">
      <Link className="sk-btn sk-btn--soft min-h-11 self-start" to="/recept/sparade">Mina recept</Link>
      {householdError && <ErrorMessage>{householdError}</ErrorMessage>}
      {itemsError && <ErrorMessage>{itemsError}</ErrorMessage>}
      {storageError && <p role="alert" className="sk-small">{storageError}</p>}
      <section aria-label="Receptfilter" className="flex flex-col gap-4">
        <fieldset className="flex min-w-0 flex-col gap-3 rounded-lg border border-border p-4">
          <legend className="px-1 font-bold">Välj från skafferiet</legend>
          <p className="m-0 text-sm text-ink-muted">
            Valda varor styr vilka recept vi föreslår. Välj högst 20.
          </p>
          <label className="flex flex-col gap-2 font-bold">
            Sök bland varor
            <input
              type="search"
              value={pantryQuery}
              onChange={(event) => setPantryQuery(event.target.value)}
              placeholder="Sök på varunamn"
              className="min-h-12 rounded-lg border border-border bg-surface px-4 text-ink"
            />
          </label>
          <p className="m-0 text-sm" aria-live="polite">
            {selectedNames.length} av 20 valda
          </p>
          {pantryItemsList(pantryChoices, selectedItemIds, setSelectedItemIds, selectedNames.length)}
          {!pantryQuery.trim() && stockItems.length > 200 && (
            <p className="m-0 text-sm text-ink-muted">
              Visar de första 200 varorna. Sök för att hitta andra varor.
            </p>
          )}
          {!itemsLoading && pantryChoices.length === 0 && (
            <p className="m-0 text-sm text-ink-muted">
              {pantryQuery.trim() ? 'Inga varor matchar sökningen.' : 'Skafferiet är tomt.'}
            </p>
          )}
        </fieldset>

        <label className="flex flex-col gap-2 font-bold">
          Kategori
          <select
            value={category}
            onChange={(event) => setCategory(event.target.value as RecipeCategory | 'any')}
            aria-label="Välj receptkategori"
            className="min-h-14 rounded-lg border border-border bg-surface px-4 text-ink"
          >
            {recipeCategoryOptions.map((option) => (
              <option key={option.value} value={option.value}>{option.label}</option>
            ))}
          </select>
        </label>

        <div className="flex flex-wrap items-center gap-3">
          <p className="m-0 font-bold">Portioner</p>
          <Button
            variant="icon"
            aria-label="Färre portioner"
            disabled={portions <= 1}
            onClick={() => setPortions((current) => Math.max(1, current - 1))}
          >
            <Minus weight="bold" aria-hidden="true" />
          </Button>
          <span aria-live="polite">{portions} portioner</span>
          <Button
            variant="icon"
            aria-label="Fler portioner"
            disabled={portions >= 12}
            onClick={() => setPortions((current) => Math.min(12, current + 1))}
          >
            <Plus weight="bold" aria-hidden="true" />
          </Button>
        </div>

        <label className="flex flex-col gap-2 font-bold">
          Antal receptidéer
          <select
            value={count}
            onChange={(event) => setCount(Number(event.target.value))}
            aria-label="Välj antal receptidéer"
            className="min-h-14 rounded-lg border border-border bg-surface px-4 text-ink"
          >
            {[1, 2, 3, 4, 5, 6].map((value) => <option key={value} value={value}>{value}</option>)}
          </select>
        </label>

        <label className="flex flex-col gap-2 font-bold">
          Nyttighetsnivå
          <select
            value={healthLevel}
            onChange={(event) => setHealthLevel(event.target.value as HealthLevel)}
            aria-label="Välj nyttighetsnivå"
            className="min-h-14 rounded-lg border border-border bg-surface px-4 text-ink"
          >
            {healthLevelOptions.map((option) => (
              <option key={option.value} value={option.value}>{option.label}</option>
            ))}
          </select>
        </label>

        <label className="flex flex-col gap-2 font-bold">
          Saknade varor, högst
          <select
            value={maxMissing}
            onChange={(event) => setMaxMissing(Number(event.target.value))}
            aria-label="Välj högsta antal saknade varor"
            className="min-h-14 rounded-lg border border-border bg-surface px-4 text-ink"
          >
            {[0, 1, 2, 3].map((value) => <option key={value} value={value}>{value}</option>)}
          </select>
        </label>
      </section>
      <Button variant="large" onClick={() => void loadRecipes()} disabled={loading}>
        <BookOpen weight="bold" aria-hidden="true" />
        {loading ? 'Hämtar recept…' : 'Vad kan jag laga?'}
      </Button>

      {loading && <p role="status" className="sk-small">Vi hämtar {count} recept utifrån ditt lager…</p>}
      {error && <ErrorMessage>{error}</ErrorMessage>}
      {itemsLoading && <p className="sk-small">Hämtar lagret…</p>}

      {recipes.length ? (
        <div className="flex flex-col gap-5">
          {recipes.map((recipe, index) => (
            <RecipeCard
              key={`${recipe.title}-${index}`}
              recipe={recipe}
              items={items}
              refreshItems={refresh}
              addMissingFromRecipe={addMissingFromRecipe}
              onSaveFavorite={saveFavorite}
              onCooked={() => setRecipes((current) => current.map((candidate, candidateIndex) => (
                candidateIndex === index ? { ...candidate, cooked: true } : candidate
              )))}
              itemsLoading={itemsLoading}
              askRestock={askRestock}
            />
          ))}
        </div>
      ) : !loading && (
        <EmptyMessage>Hämta recept utifrån varorna du har hemma.</EmptyMessage>
      )}
      {restockDialog}
    </InventoryFrame>
  );
}

function pantryItemsList(
  choices: Item[],
  selectedItemIds: string[],
  setSelectedItemIds: Dispatch<SetStateAction<string[]>>,
  selectedCount: number,
) {
  if (!choices.length) return null;
  return (
    <ul className="m-0 flex max-h-64 list-none flex-col gap-1 overflow-y-auto p-0">
      {choices.map((item) => {
        const checked = selectedItemIds.includes(item.id);
        const disabled = !checked && selectedCount >= 20;
        const inputId = `must-use-${item.id}`;
        return (
          <li key={item.id}>
            <label
              htmlFor={inputId}
              className={`flex min-h-11 items-center gap-3 rounded-lg px-2 py-2 ${
                disabled ? 'text-ink-muted' : 'cursor-pointer'
              }`}
            >
              <input
                id={inputId}
                type="checkbox"
                checked={checked}
                disabled={disabled}
                onChange={(event) => {
                  const isChecked = event.target.checked;
                  setSelectedItemIds((current) => {
                    if (isChecked) return current.includes(item.id) || current.length >= 20
                      ? current
                      : [...current, item.id];
                    return current.filter((id) => id !== item.id);
                  });
                }}
                className="h-5 w-5 shrink-0"
              />
              <span className="break-words [overflow-wrap:anywhere]">{item.name}</span>
            </label>
          </li>
        );
      })}
    </ul>
  );
}
