import { useEffect, useMemo, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { BackButton } from '../../components/BackButton/BackButton';
import { Button } from '../../components/Button';
import { Enter } from '../../components/Motion/Enter';
import { SkeletonCard } from '../../components/Skeleton/SkeletonCard';
import { useDelayedFlag } from '../../components/Skeleton/useDelayedFlag';
import { Icon } from '../../icons';
import { nextStockholmMidnight } from '../../lib/dateRules';
import { keys } from '../../lib/queryKeys';
import { track } from '../../lib/track';
import { useFocusTrap } from '../../lib/useFocusTrap';
import { useHousehold } from '../auth/useHousehold';
import { EmptyMessage, ErrorMessage, InventoryFrame } from '../inventory/components/InventoryFrame';
import { CookingModeModal } from './CookingModeModal';
import { useItems, usePlaces, useStaples } from '../inventory/hooks';
import { dateKindLabel, type Item } from '../inventory/types';
import { updateSavedRecipe, deleteSavedRecipe } from './saved';
import type { SavedRecipe, RecipeCategory, ParsedIngredient } from './saved';
import { pantryCandidates, summarizeCandidates, type PantryCandidate } from './pantryCandidates';
import { matchIngredients } from './pantryMatch';
import { useSavedRecipes } from './useSavedRecipes';
import { useRestockPrompt } from '../shopping/RestockPrompt';
import { cookRecipe, filterRecipeItems, StaleUsageError } from './api';
import { CookConfirmDialog } from './CookConfirmDialog';
import { buildUsageOptions, groupUsageOptions, ingredientFromLine, initialUsageForOptions, type ItemUsage } from './usage';

const categoryOptions: { value: RecipeCategory | 'any'; label: string }[] = [
  { value: 'any', label: 'Alla' },
  { value: 'breakfast', label: 'Frukost' },
  { value: 'lunch', label: 'Lunch' },
  { value: 'dinner', label: 'Middag' },
  { value: 'snack', label: 'Mellanmål' },
  { value: 'lunchbox', label: 'Matlådor' },
  { value: 'dessert', label: 'Efterrätt' },
];

// Använder ingredients_parsed bara om dess raw-rader stämmer med ingredients (efter trim, utan tomma)
function parsedMatchesIngredients(recipe: { ingredients: string[]; ingredients_parsed?: { raw: string }[] | null }): boolean {
  const parsed = recipe.ingredients_parsed;
  if (!parsed?.length) return false;
  const raws = parsed.map((p) => p.raw.trim()).filter(Boolean);
  const lines = recipe.ingredients.map((l) => l.trim()).filter(Boolean);
  return raws.length === lines.length && raws.every((r, i) => r === lines[i]);
}

function savedUsageIngredients(recipe: SavedRecipe): ParsedIngredient[] {
  const ingredients = recipe.ingredients_parsed && parsedMatchesIngredients(recipe)
    ? recipe.ingredients_parsed
    : recipe.ingredients.map((line) => line.trim()).filter(Boolean).map(ingredientFromLine);
  if (recipe.source !== 'ai') return ingredients;

  return ingredients.map((ingredient) => {
    // Läs AI-receptets mängdanteckning efter namnet vid lageravdrag.
    // Mängdanteckningen står efter sista " – ", så namn som själva innehåller " – " kapas inte.
    const raw = ingredient.raw.trim();
    const cut = raw.lastIndexOf(' – ');
    return cut > 0 ? { ...ingredient, name: raw.slice(0, cut), raw: raw.slice(cut + 3) } : ingredient;
  });
}

function candidateQuantity(item: Item): string {
  if (item.qty_type === 'level') return `Nivå ${item.level ?? 0} av 4`;
  if (item.qty_type === 'count') return `${item.count ?? 0} st`;
  return `${item.amount ?? 0} ${item.unit ?? ''}`.trim();
}

export function PantryCandidateHint({ candidates, placeNames }: {
  candidates: PantryCandidate[];
  placeNames: ReadonlyMap<string, string>;
}) {
  const [first] = candidates;
  if (!first || (candidates.length === 1 && !first.needsReview && !first.reason.includes('Form ej bekräftad'))) {
    return null;
  }

  function details({ item, dateStatus, reason }: PantryCandidate): string {
    const date = dateStatus === 'undated' ? 'Inget datum' : `${dateKindLabel(item.date_kind)} ${item.expires_on}`;
    const shownReason = reason.replace('Bäst före passerat, bedöm själv', 'Bäst före passerat: bedöm själv');
    return [candidateQuantity(item), placeNames.get(item.place_id), date, shownReason === date ? null : shownReason]
      .filter(Boolean).join(' · ');
  }

  const summary = summarizeCandidates(candidates);
  const expired = candidates.filter(({ dateStatus }) => dateStatus === 'expired_best_before');

  return (
    <>
      {summary && <p className="sk-small text-sk-small text-ink-muted">
        {summary}{!first.needsReview && ` · ${details(first)}`}
      </p>}
      {expired.map((candidate) => (
        <p key={candidate.item.id} className="sk-small text-sk-small text-ink-muted">
          {candidate.item.name} · {details(candidate)}
        </p>
      ))}
    </>
  );
}

export function SavedRecipesPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { householdId, loading: householdLoading, error: householdError } = useHousehold();
  const { recipes, loading, error } = useSavedRecipes(householdId);
  const { items, loading: itemsLoading, error: itemsError } = useItems(householdId);
  const { places, loading: placesLoading, error: placesError } = usePlaces(householdId);
  const { staples, loading: staplesLoading, error: staplesError } = useStaples(householdId);
  const pantryPending = itemsLoading || placesLoading || staplesLoading;
  const pantryError = itemsError || placesError || staplesError;
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = window.setTimeout(
      () => setNow(new Date()),
      nextStockholmMidnight(now).getTime() - Date.now(),
    );
    return () => window.clearTimeout(timer);
  }, [now]);
  const placeKinds = new Map(places.map((place) => [place.id, place.kind]));
  const placeNames = new Map(places.map((place) => [place.id, place.name]));
  const eligibleItems = filterRecipeItems(items.filter((item) => placeKinds.has(item.place_id)), placeKinds, now);
  const candidatesFor = (name: string) => (
    pantryPending || pantryError ? [] : pantryCandidates(name, eligibleItems, staples, now, placeKinds)
  );
  const { askRestock, dialog: restockDialog } = useRestockPrompt(householdId);
  const recipesPending = householdLoading || loading;
  const showRecipeSkeletons = useDelayedFlag(recipesPending);
  const [category, setCategory] = useState<RecipeCategory | 'any'>('any');
  const [query, setQuery] = useState('');
  const [actionError, setActionError] = useState<string | null>(null);
  const [cookError, setCookError] = useState<string | null>(null);
  const [staleIds, setStaleIds] = useState<string[]>();
  const [busyId, setBusyId] = useState<string | null>(null);
  const [cookingRecipe, setCookingRecipe] = useState<SavedRecipe | null>(null);
  const [confirmingRecipe, setConfirmingRecipe] = useState<SavedRecipe | null>(null);
  const [cooking, setCooking] = useState(false);
  const confirmDialogRef = useRef<HTMLElement>(null);
  const usageOptions = confirmingRecipe
    ? buildUsageOptions(savedUsageIngredients(confirmingRecipe), eligibleItems, staples, now, placeKinds)
    : [];
  const recipeEntranceShown = useRef(false);

  useFocusTrap(confirmDialogRef, {
    active: confirmingRecipe !== null,
    focusFirst: true,
    onEscape: () => {
      if (!cooking) setConfirmingRecipe(null);
    },
  });

  const filteredRecipes = useMemo(() => recipes
    .filter((recipe) => category === 'any' || recipe.category === category)
    .filter((recipe) => recipe.title.toLocaleLowerCase('sv').includes(query.trim().toLocaleLowerCase('sv')))
    .sort((a, b) => Number(b.favorite) - Number(a.favorite) || a.title.localeCompare(b.title, 'sv')), [
    category,
    query,
    recipes,
  ]);
  const animateRecipeCards = !recipeEntranceShown.current && !recipesPending && filteredRecipes.length > 0;
  if (animateRecipeCards) recipeEntranceShown.current = true;

  async function runAction(recipe: SavedRecipe, action: () => Promise<void>) {
    setBusyId(recipe.id);
    setActionError(null);
    try {
      await action();
      if (householdId) await queryClient.invalidateQueries({ queryKey: keys.savedRecipes(householdId) });
    } catch (reason) {
      setActionError(reason instanceof Error ? reason.message : 'Åtgärden kunde inte genomföras.');
    } finally {
      setBusyId(null);
    }
  }

  function remove(recipe: SavedRecipe) {
    if (!window.confirm(`Ta bort receptet "${recipe.title}"?`)) return;
    void runAction(recipe, () => deleteSavedRecipe(recipe.id));
  }

  async function refreshItems() {
    if (householdId) await queryClient.invalidateQueries({ queryKey: keys.items(householdId) });
  }

  async function confirmCook(usage: ItemUsage[]) {
    setCookError(null);
    setStaleIds(undefined);
    setCooking(true);
    try {
      const expected = Object.fromEntries(items.map(({ id, updated_at }) => [id, { updated_at }]));
      const updated = await cookRecipe(usage, expected);
      track('recipe_cooked');
      await refreshItems();
      setConfirmingRecipe(null);
      const updatedById = new Map(updated.map((item) => [item.id, item]));
      setCooking(false);
      await askRestock(items, items.map((item) => updatedById.get(item.id) ?? item));
    } catch (reason) {
      setCookError(reason instanceof Error ? reason.message : 'Kunde inte uppdatera lagret.');
      if (reason instanceof StaleUsageError) {
        setStaleIds(reason.ids);
      }
      await refreshItems();
    } finally {
      setCooking(false);
    }
  }

  return (
    <InventoryFrame back title="Mina recept" active="recipe">
      <BackButton className="min-h-12 min-w-12" />
      {householdError && <ErrorMessage>{householdError}</ErrorMessage>}
      {error && <ErrorMessage>{error}</ErrorMessage>}
      {itemsError && <ErrorMessage>{itemsError}</ErrorMessage>}
      {placesError && <ErrorMessage>{placesError}</ErrorMessage>}
      {staplesError && <ErrorMessage>{staplesError}</ErrorMessage>}
      {actionError && <ErrorMessage>{actionError}</ErrorMessage>}
      {cookError && !confirmingRecipe && <ErrorMessage>{cookError}</ErrorMessage>}

      <Button variant="large" onClick={() => navigate('/recept/nytt')}>
        Nytt recept
      </Button>
      <Button variant="secondary" onClick={() => navigate('/matsedel')}>
        Öppna matsedeln
      </Button>

      <section aria-label="Filtrera recept" className="flex flex-col gap-3">
        <label className="flex flex-col gap-2 font-medium">
          Sök recept
          <input
            type="search"
            data-shortcut-search
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Sök på titel"
            className="min-h-14 rounded-lg border border-border bg-surface px-4 text-ink"
          />
        </label>
        <div className="flex flex-col gap-2">
          <p className="m-0 font-medium">Kategori</p>
          <div className="flex flex-wrap gap-2">
            {categoryOptions.map((option) => (
              <button
                key={option.value}
                type="button"
                className="sk-quick-chip min-h-12! min-w-12"
                aria-pressed={category === option.value}
                onClick={() => setCategory(option.value)}
              >
                {option.label}
              </button>
            ))}
          </div>
        </div>
      </section>

      {recipesPending ? (
        <div className="flex flex-col gap-4" aria-busy="true">
          {[0, 1, 2].map((index) => <SkeletonCard key={index} visible={showRecipeSkeletons} lines={4} />)}
        </div>
      ) : filteredRecipes.length ? (
        <div className="flex flex-col gap-4">
          {filteredRecipes.map((recipe, index) => (
            <Enter
              as="article"
              className="sk-card flex flex-col gap-3"
              index={index}
              enabled={animateRecipeCards}
              key={recipe.id}
            >
              <header className="flex items-start justify-between gap-3">
                <h2 className="sk-title-2">{recipe.title}</h2>
                <Button
                  variant="icon"
                  className="sk-btn--soft min-h-12 min-w-12 shrink-0"
                  aria-label={recipe.favorite ? `Ta bort ${recipe.title} från favoriter` : `Lägg ${recipe.title} till favoriter`}
                  aria-pressed={recipe.favorite}
                  disabled={busyId === recipe.id}
                  onClick={() => void runAction(recipe, async () => {
                    await updateSavedRecipe(recipe.id, { favorite: !recipe.favorite });
                  })}
                >
                  <Icon name="star" size={20} className={recipe.favorite ? '[&_svg]:fill-current' : undefined} />
                </Button>
              </header>
              <p className="sk-small m-0">
                {categoryOptions.find(({ value }) => value === recipe.category)?.label}
                {' · '}{recipe.portions} portioner · {recipe.minutes} min
              </p>
              <details className="rounded-lg bg-surface-muted p-4" onToggle={(event) => {
                if (event.currentTarget.open) track('recipe_opened');
              }}>
                <summary className="min-h-12 min-w-12 cursor-pointer py-2 font-medium">Visa recept</summary>
                <div className="flex flex-col gap-4 pt-3">
                  <div className="grid grid-cols-1 gap-6 md:grid-cols-2 md:items-start">
                    <section>
                      <h3 className="sk-title-3">Ingredienser</h3>
                      {parsedMatchesIngredients(recipe) ? (
                        <ul className="flex list-disc flex-col gap-2 pl-5">
                          {matchIngredients(recipe.ingredients_parsed ?? [], eligibleItems, staples, now, placeKinds).map(({ ingredient, status }, index) => (
                            <li key={`${index}-${ingredient.raw}`} className="pl-1">
                              <span className="break-words [overflow-wrap:anywhere]">{ingredient.raw}</span>
                              {pantryPending || pantryError ? (
                                <span className="ml-2 inline-flex rounded-full bg-surface-muted px-2 py-1 text-xs font-semibold text-ink-muted">
                                  Status ej tillgänglig
                                </span>
                              ) : (
                                <span
                                  className={`ml-2 inline-flex rounded-full px-2 py-1 text-xs font-semibold ${
                                    status === 'have'
                                      ? 'bg-status-ok-bg text-status-ok'
                                      : 'bg-status-soon-bg text-status-soon'
                                  }`}
                                >
                                  {status === 'have' ? 'Har hemma' : 'Saknas'}
                                </span>
                              )}
                              <PantryCandidateHint candidates={candidatesFor(ingredient.name)} placeNames={placeNames} />
                            </li>
                          ))}
                        </ul>
                      ) : recipe.ingredients.length ? (
                        <ul className="flex list-disc flex-col gap-2 pl-5">
                          {recipe.ingredients.map((ingredient, index) => (
                            <li key={`${index}-${ingredient}`}>
                              {ingredient}
                              <PantryCandidateHint
                                candidates={candidatesFor(recipe.source === 'ai' ? ingredient.slice(0, ingredient.lastIndexOf(' – ') > 0 ? ingredient.lastIndexOf(' – ') : undefined) : ingredient)}
                                placeNames={placeNames}
                              />
                            </li>
                          ))}
                        </ul>
                      ) : <p className="sk-small">Inga ingredienser angivna.</p>}
                    </section>
                    <section>
                      <h3 className="sk-title-3">Steg</h3>
                      {recipe.steps.length ? (
                        <ol className="flex list-decimal flex-col gap-2 pl-5">
                          {recipe.steps.map((step, index) => <li key={`${index}-${step}`}>{step}</li>)}
                        </ol>
                      ) : <p className="sk-small">Inga steg angivna.</p>}
                    </section>
                  </div>
                  {recipe.source_url && (
                    <a
                      className="min-h-12 min-w-12 self-start py-2 font-medium text-ink underline"
                      href={recipe.source_url}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      Öppna källänk
                    </a>
                  )}
                  <div className="flex flex-wrap gap-3">
                    <Button
                      variant="large"
                      disabled={cooking || pantryPending || Boolean(pantryError)}
                      onClick={() => {
                        setCookError(null);
                        setStaleIds(undefined);
                        setConfirmingRecipe(recipe);
                      }}
                    >
                      Jag lagade det här
                    </Button>
                    <Button variant="soft" onClick={() => setCookingRecipe(recipe)}>
                      Matlagningsläge
                    </Button>
                    <Button variant="secondary" onClick={() => navigate(`/recept/${recipe.id}/redigera`)}>
                      Redigera
                    </Button>
                    <Button variant="secondary" disabled={busyId === recipe.id} onClick={() => remove(recipe)}>
                      Ta bort
                    </Button>
                  </div>
                </div>
              </details>
            </Enter>
          ))}
        </div>
      ) : (
        <EmptyMessage>
          {recipes.length ? 'Inga recept matchar sökningen och filtren.' : 'Du har inte sparat några recept ännu.'}
        </EmptyMessage>
      )}
      {confirmingRecipe && (
        <CookConfirmDialog
          key={confirmingRecipe.id}
          titleId={`cook-title-saved-${confirmingRecipe.id}`}
          initial={initialUsageForOptions(usageOptions)}
          items={items}
          options={groupUsageOptions(usageOptions)}
          placeNames={placeNames}
          staleIds={staleIds}
          error={cookError}
          busy={cooking}
          disabled={pantryPending || Boolean(pantryError)}
          onCancel={() => { if (!cooking) setConfirmingRecipe(null); }}
          onConfirm={confirmCook}
          dialogRef={confirmDialogRef}
        />
      )}
      {cookingRecipe && (
        <CookingModeModal
          title={cookingRecipe.title}
          meta={`${categoryOptions.find(({ value }) => value === cookingRecipe.category)?.label ?? ''} · ${cookingRecipe.portions} portioner · ${cookingRecipe.minutes} min`}
          steps={cookingRecipe.steps}
          onClose={() => setCookingRecipe(null)}
          ingredients={
            cookingRecipe.ingredients.length ? (
              <ul className="flex list-disc flex-col gap-2 pl-5">
                {cookingRecipe.ingredients.map((ingredient, index) => (
                  <li key={`${index}-${ingredient}`}>{ingredient}</li>
                ))}
              </ul>
            ) : (
              <p className="sk-small">Inga ingredienser angivna.</p>
            )
          }
        />
      )}
      {restockDialog}
    </InventoryFrame>
  );
}
