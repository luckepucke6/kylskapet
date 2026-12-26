import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { Button } from '../../components/Button';
import { BottomSheet } from '../../components/Motion/BottomSheet';
import { Enter } from '../../components/Motion/Enter';
import { Skeleton } from '../../components/Skeleton/Skeleton';
import { SkeletonCard } from '../../components/Skeleton/SkeletonCard';
import { useDelayedFlag } from '../../components/Skeleton/useDelayedFlag';
import { Chips, ChoiceTiles, SegmentedControl, Stepper } from '../../components/Choice';
import { Icon, type IconName } from '../../icons';
import { Illustration } from '../../illustrations';
import { DateStatusPill } from '../../components/DateStatusPill';
import { useAuth } from '../auth/AuthProvider';
import { useHousehold } from '../auth/useHousehold';
import { nextStockholmMidnight } from '../../lib/dateRules';
import { keys } from '../../lib/queryKeys';
import { track } from '../../lib/track';
import { useFocusTrap } from '../../lib/useFocusTrap';
import { EmptyMessage, ErrorMessage, InventoryFrame } from '../inventory/components/InventoryFrame';
import { isAvailable } from '../inventory/availability';
import { RecipeView, fromAiRecipe } from './RecipeView';
import { useItems, usePlaces, useStaples } from '../inventory/hooks';
import type { Item, PlaceKind, Staple } from '../inventory/types';
import { useSettings } from '../settings/hooks';
import { useShoppingItems } from '../shopping/hooks';
import { useRestockPrompt } from '../shopping/RestockPrompt';
import { matchPantry, searchItems } from '../shopping/match';
import { cookRecipe, fetchRecipes, filterRecipeItems, StaleUsageError, type HealthLevel, type RecipeCategory } from './api';
import { CookConfirmDialog } from './CookConfirmDialog';
import { ProfileOverrideEditor } from './ProfileOverrideEditor';
import { buildProfileOverride, draftFromProfile, effectiveProfile, type ProfileDraft } from './profileOverride';
import { addSavedRecipe, recipeToSaved } from './saved';
import { buildUsageOptions, groupUsageOptions, initialUsageForOptions, type ItemUsage, type Recipe } from './usage';
import { withClientId } from './clientId';
import { pantryCandidates } from './pantryCandidates';
import { PantryCandidateHint } from './SavedRecipesPage';
import { rankRecipes, shouldFallbackToAI, type RankedRecipe } from './libraryMatch';
import { LibraryHits } from './LibraryHits';
// Filändelsen skiljer komponenten från cravingSearch.ts på skiftlägesokänsliga filsystem.
import { CravingSearch } from './CravingSearchPanel';
import { useLibraryRecipes } from './useLibraryRecipes';
import { addRecipeToMealPlan } from '../mealplan/api';
import { MEALS, type Meal } from '../mealplan/types';
import { toDateKey } from '../mealplan/week';
import { formatRecipeOptionsSummary } from './recipeOptionsSummary';
import { buildRecipePrompt } from './promptExport';
import { useRecipeMode } from '../../lib/recipeMode';
import './recipeOptions.css';

type RecipeSelections = {
  category: RecipeCategory | 'any';
  portions: number;
  maxMissing: number;
  count: number;
  healthLevel: HealthLevel;
  selectedItemIds: string[];
  pantryMode: 'pick' | 'all';
  profileDraft: ProfileDraft;
};

const recipeCategoryLabels: Record<RecipeCategory, string> = {
  breakfast: 'Frukost',
  lunch: 'Lunch',
  dinner: 'Middag',
  snack: 'Mellanmål',
  lunchbox: 'Matlådor',
  dessert: 'Efterrätt',
};

const healthLevelLabels: Record<HealthLevel, string> = {
  any: 'Valfritt',
  healthy: 'Hälsosamt',
  balanced: 'Balanserat',
  indulgent: 'Lyxigare',
};

const mealIcons: Record<RecipeCategory, IconName> = {
  breakfast: 'breakfast', lunch: 'lunch', dinner: 'dinner', snack: 'snack', lunchbox: 'lunchbox', dessert: 'sparkle',
};
const mealOptions = (Object.keys(recipeCategoryLabels) as RecipeCategory[]).map((value) => ({
  value,
  label: recipeCategoryLabels[value],
  icon: <Icon name={mealIcons[value]} size={26} />,
}));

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
    return Array.isArray(parsed) ? parsed.filter(isRecipe).map(withClientId) : [];
  } catch {
    return [];
  }
}

function RecipeCard({
  recipe,
  confirming,
  setConfirming,
  items,
  candidateItems,
  staples,
  placeKinds,
  placeNames,
  now,
  refreshItems,
  addMissingFromRecipe,
  onSaveFavorite,
  onAddToMealPlan,
  onCooked,
  itemsLoading,
  pantryUnknown,
  askRestock,
}: {
  recipe: Recipe;
  confirming: boolean;
  setConfirming: (confirming: boolean) => void;
  items: Item[];
  candidateItems: Item[];
  staples: Staple[];
  placeKinds: ReadonlyMap<string, PlaceKind>;
  placeNames: ReadonlyMap<string, string>;
  now: Date;
  refreshItems: () => Promise<void>;
  addMissingFromRecipe: (names: string[], title: string) => Promise<void>;
  onSaveFavorite: (recipe: Recipe) => Promise<void>;
  onAddToMealPlan: (recipe: Recipe, day: string, meal: Meal) => Promise<void>;
  onCooked: () => void;
  itemsLoading: boolean;
  pantryUnknown: boolean;
  askRestock: (before: Item[], after: Item[]) => Promise<void>;
}) {
  const [cookError, setCookError] = useState<string | null>(null);
  const [staleIds, setStaleIds] = useState<string[]>();
  const confirmDialogRef = useRef<HTMLElement>(null);
  const [cooking, setCooking] = useState(false);
  const [planOpen, setPlanOpen] = useState(false);
  const [planDay, setPlanDay] = useState(() => toDateKey(new Date()));
  const [planMeal, setPlanMeal] = useState<Meal>(() => (
    MEALS.some((m) => m.value === recipe.category) ? recipe.category as Meal : 'dinner'
  ));
  const [planning, setPlanning] = useState(false);
  const [plannedMessage, setPlannedMessage] = useState<string | null>(null);
  useFocusTrap(confirmDialogRef, {
    active: confirming,
    focusFirst: true,
    onEscape: () => {
      if (!cooking) setConfirming(false);
    },
  });
  const [addingMissing, setAddingMissing] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [shoppingMessage, setShoppingMessage] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);
  const uses = buildUsageOptions(recipe, candidateItems, staples, now, placeKinds);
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

  async function confirmCook(usage: ItemUsage[]) {
    setCookError(null);
    setStaleIds(undefined);
    setCooking(true);
    try {
      const expected = Object.fromEntries(items.map(({ id, updated_at }) => [id, { updated_at }]));
      const updated = await cookRecipe(usage, expected);
      track('recipe_cooked');
      await refreshItems();
      setConfirming(false);
      onCooked();
      // Slå ihop uppdaterade varor med lagret och fråga om varor som blev slut.
      const updatedById = new Map(updated.map((item) => [item.id, item]));
      // Släpp "cooking" innan dialogen visas så att den inte hänger kvar medan frågan väntar.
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

  async function addToMealPlan() {
    setActionError(null);
    setPlanning(true);
    try {
      await onAddToMealPlan(recipe, planDay, planMeal);
      setPlanOpen(false);
      setPlannedMessage('Tillagd i matsedeln');
    } catch (reason) {
      setActionError(reason instanceof Error ? reason.message : 'Kunde inte lägga till i matsedeln.');
    } finally {
      setPlanning(false);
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

      {/* Saknade varor ligger före åtgärdsknapparna */}
      <section
        aria-label={pantryUnknown ? 'Lagerstatus' : 'Saknade varor'}
        className={`flex flex-col gap-3 rounded-lg p-4 ${pantryUnknown ? 'bg-surface-muted' : 'border border-status-soon bg-status-soon-bg'}`}
      >
        <h3 className="sk-title-3">{pantryUnknown ? 'LAGERSTATUS' : 'SAKNADE VAROR'}</h3>
        {pantryUnknown ? (
          <p className="m-0">Lagerstatus är okänd.</p>
        ) : missing.length ? (
          <>
            <p className="m-0 font-medium">Saknas: {missing.join(', ')}</p>
            {missing.map((name, index) => (
              <PantryCandidateHint
                key={`${index}-${name}`}
                candidates={pantryCandidates(name, candidateItems, staples, now, placeKinds)}
                placeNames={placeNames}
              />
            ))}
            <Button variant="soft" className="min-h-14! min-w-12" onClick={() => void addMissing()} disabled={addingMissing}>
              <Icon name="cart" />
              {addingMissing ? 'Lägger till…' : 'Lägg saknade på inköpslistan'}
            </Button>
          </>
        ) : (
          <p className="m-0">Inget saknas.</p>
        )}
      </section>

      {/* Gemensam receptvy: märke, makron, varor, steg och Matlagningsläge */}
      <RecipeView
        model={fromAiRecipe(recipe, uses.map(({ candidates }) => candidates))}
        compact
        hideMissing
        onCook={() => track('recipe_opened')}
        ingredientExtra={(_, index) => {
          const { candidates } = uses[index] ?? { candidates: [] };
          const item = candidates.find(({ needsReview }) => !needsReview)?.item;
          return (
            <>
              {item && (
                <span className="ml-2 inline-flex align-middle">
                  <DateStatusPill
                    date={item.expires_on}
                    now={now}
                    item={{
                      name: item.name, category: item.category,
                      placeKind: placeKinds.get(item.place_id), dateKind: item.date_kind,
                    }}
                  />
                </span>
              )}
              <PantryCandidateHint candidates={candidates} placeNames={placeNames} />
            </>
          );
        }}
      >
        <Button variant="soft" disabled={saved || saving} onClick={() => void saveFavorite()}>
          {saved && <Icon name="check" size={20} />}
          {saved ? 'Sparad' : saving ? 'Sparar…' : 'Spara som favorit'}
        </Button>
        <Button variant="soft" aria-expanded={planOpen} onClick={() => setPlanOpen((open) => !open)}>
          Lägg i matsedeln
        </Button>
      </RecipeView>

      {actionError && <ErrorMessage>{actionError}</ErrorMessage>}
      {cookError && !confirming && <ErrorMessage>{cookError}</ErrorMessage>}
      {shoppingMessage && <p role="status" className="sk-pill sk-pill--ok self-start">{shoppingMessage}</p>}

      {plannedMessage && (
        <p role="status" className="sk-pill sk-pill--ok self-start">
          <Icon name="check" size={14} />
          {plannedMessage}
        </p>
      )}
      {planOpen && (
        <div className="flex flex-wrap items-end gap-3" role="group" aria-label="Lägg i matsedeln">
          <label className="flex flex-col gap-1 sk-small">
            Dag
            <input type="date" className="sk-input" value={planDay} onChange={(event) => setPlanDay(event.target.value)} />
          </label>
          <label className="flex flex-col gap-1 sk-small">
            Måltid
            <select className="sk-input" value={planMeal} onChange={(event) => setPlanMeal(event.target.value as Meal)}>
              {MEALS.map((m) => <option key={m.value} value={m.value}>{m.label}</option>)}
            </select>
          </label>
          <Button disabled={planning || !planDay} onClick={() => void addToMealPlan()}>
            {planning ? 'Lägger till…' : 'Lägg till'}
          </Button>
        </div>
      )}

      {recipe.cooked ? (
        <p role="status" className="sk-pill sk-pill--ok self-start">Lagret har uppdaterats.</p>
      ) : (
        <Button
          variant="large"
          disabled={cooking || itemsLoading}
          onClick={() => {
            setCookError(null);
            setStaleIds(undefined);
            setConfirming(true);
          }}
        >
          <Icon name="pot" />
          Jag lagade det här
        </Button>
      )}

      {confirming && (
        <CookConfirmDialog
          key={recipe.clientId}
          titleId={`cook-title-${recipe.clientId}`}
          initial={initialUsageForOptions(uses)}
          items={items}
          options={groupUsageOptions(uses)}
          placeNames={placeNames}
          staleIds={staleIds}
          error={cookError}
          busy={cooking}
          disabled={itemsLoading}
          onCancel={() => { if (!cooking) setConfirming(false); }}
          onConfirm={confirmCook}
          dialogRef={confirmDialogRef}
        />
      )}
    </article>
  );
}

// Kopierar text till urklipp, med äldre metod som reserv
async function copyText(text: string): Promise<void> {
  try {
    await navigator.clipboard.writeText(text);
    return;
  } catch {
    // Faller tillbaka på en dold textruta
  }
  const area = document.createElement('textarea');
  area.value = text;
  area.setAttribute('readonly', '');
  area.style.position = 'fixed';
  area.style.opacity = '0';
  document.body.append(area);
  area.select();
  const ok = document.execCommand?.('copy');
  area.remove();
  if (!ok) throw new Error('Kunde inte kopiera prompten. Försök igen.');
}

export function RecipesPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { session } = useAuth();
  const { householdId, loading: householdLoading, error: householdError } = useHousehold();
  const { items, loading: itemsLoading, error: itemsError } = useItems(householdId);
  const { places, loading: placesLoading, error: placesError } = usePlaces(householdId);
  const { staples, loading: staplesLoading, error: staplesError } = useStaples(householdId);
  const { candidates, healthById, macrosById, libraryFailed, loading: candidatesLoading, error: savedRecipesError } = useLibraryRecipes(householdId);
  const { addMissingFromRecipe } = useShoppingItems(householdId);
  const {
    settings: householdSettings,
    ready: settingsReady,
    loading: settingsLoading,
    error: settingsError,
  } = useSettings(householdId);
  const { askRestock, dialog: restockDialog } = useRestockPrompt(householdId);
  const [recipeMode] = useRecipeMode();
  const [promptStatus, setPromptStatus] = useState<{ text: string; error?: boolean } | null>(null);
  const [recipes, setRecipes] = useState<Recipe[]>([]);
  const [confirmingIndex, setConfirmingIndex] = useState<number | null>(null);
  const [rankedRecipes, setRankedRecipes] = useState<RankedRecipe[]>([]);
  const [showAskAIAnyway, setShowAskAIAnyway] = useState(false);
  const recipeEntranceShown = useRef(false);
  const [loadedStorageKey, setLoadedStorageKey] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const showRecipeSkeletons = useDelayedFlag(loading);
  const pantryPending = householdLoading || itemsLoading || placesLoading;
  const pantryUnknown = Boolean(itemsError || placesError || staplesError);
  const showPantrySkeletons = useDelayedFlag(pantryPending);
  const [error, setError] = useState<string | null>(null);
  const [storageError, setStorageError] = useState<string | null>(null);
  const [options, setOptions] = useState<RecipeSelections>(() => ({
    category: 'any',
    portions: 2,
    maxMissing: 2,
    count: 3,
    healthLevel: 'any',
    selectedItemIds: [],
    pantryMode: 'all',
    profileDraft: draftFromProfile(householdSettings),
  }));
  const { category, portions, maxMissing, count, healthLevel, selectedItemIds, pantryMode, profileDraft } = options;
  const [draft, setDraft] = useState<RecipeSelections | null>(null);
  const [pantryQuery, setPantryQuery] = useState('');
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = window.setTimeout(
      () => setNow(new Date()),
      nextStockholmMidnight(now).getTime() - Date.now(),
    );
    return () => window.clearTimeout(timer);
  }, [now]);
  // Återställ profilvalen när hushållets inställningar faktiskt ändras.
  const settingsKey = JSON.stringify(householdSettings);
  useEffect(() => {
    const profileDraft = draftFromProfile(householdSettings);
    setOptions((current) => ({ ...current, profileDraft }));
    setDraft((current) => current && { ...current, profileDraft });
  }, [settingsKey]);
  const effective = effectiveProfile(householdSettings, profileDraft);
  const hasDietProfile = effective.allergies.length + effective.diets.length > 0;
  // Påstå ingenting om filter medan profilen laddar eller inte kunde läsas
  const recipeFilterStatus = !settingsReady || settingsError ? null
    : hasDietProfile ? 'Allergier och kostfilter är aktiva.'
      : 'Inga allergier eller kostfilter är valda.';
  const placeKinds = useMemo(() => new Map(places.map((place) => [place.id, place.kind])), [places]);
  const placeNames = useMemo(() => new Map(places.map((place) => [place.id, place.name])), [places]);
  const eligibleItems = useMemo(() => (
    pantryPending || placesError || itemsError
      ? []
      : filterRecipeItems(items.filter((item) => placeKinds.has(item.place_id)), placeKinds, now)
  ), [items, placeKinds, pantryPending, placesError, itemsError, now]);
  const eligibleIds = new Set(eligibleItems.map((item) => item.id));
  // Behåll det öppna receptet även om lageruppdateringen tar bort dess sista träff.
  const visibleRecipes = recipes.flatMap((recipe, index) => (
    pantryUnknown || confirmingIndex === index || recipe.uses.every((use) => eligibleIds.has(use.item_id)
      || pantryCandidates(use.name, eligibleItems, staples, now, placeKinds).length > 0)
      ? [{ recipe, index }] : []
  ));
  const stockItems = useMemo(() => eligibleItems.filter(isAvailable), [eligibleItems]);
  const stockIdsKey = stockItems.map((item) => item.id).join('|');
  const pantryChoices = useMemo(() => {
    const matches = pantryQuery.trim() ? searchItems(pantryQuery.trim(), stockItems) : stockItems;
    return matches.slice(0, 200);
  }, [stockItems, pantryQuery]);
  // Valda id:n och namn kommer från samma filtrerade mängd
  const selectedItems = stockItems.filter((item) => selectedItemIds.includes(item.id)).slice(0, 20);
  const selectedNames = selectedItems.map(({ name }) => name);
  const draftSelectedCount = draft
    ? stockItems.filter((item) => draft.selectedItemIds.includes(item.id)).length
    : 0;
  // Rensa valda id:n för varor som inte längre kan användas.
  useEffect(() => {
    if (pantryPending || placesError || itemsError) return;
    const valid = new Set(stockItems.map(({ id }) => id));
    function removeUnavailable(current: RecipeSelections): RecipeSelections {
      const selectedItemIds = current.selectedItemIds.filter((id) => valid.has(id));
      return selectedItemIds.length === current.selectedItemIds.length ? current : { ...current, selectedItemIds };
    }
    setOptions(removeUnavailable);
    setDraft((current) => current && removeUnavailable(current));
  }, [stockItems, pantryPending, placesError, itemsError]);
  // Gamla biblioteksträffar gäller inte längre när profil eller filter ändras
  useEffect(() => {
    setRankedRecipes([]);
    setShowAskAIAnyway(false);
  }, [settingsKey, JSON.stringify(effective), category, pantryMode, selectedNames.join('|'), healthLevel, maxMissing, stockIdsKey]);
  const storageKey = session?.user.id && householdId
    ? `skafferi-recipes:${session.user.id}:${householdId}`
    : null;
  const animateRecipeCards = !recipeEntranceShown.current && !loading && visibleRecipes.length > 0;
  if (animateRecipeCards) recipeEntranceShown.current = true;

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

  function openRecipeOptions() {
    setPantryQuery('');
    setDraft(options);
  }

  function updateDraft(changes: Partial<RecipeSelections>) {
    setDraft((current) => current && { ...current, ...changes });
  }

  function toggleDraftItem(id: string) {
    setDraft((current) => {
      if (!current) return current;
      const ids = current.selectedItemIds;
      if (ids.includes(id)) return { ...current, selectedItemIds: ids.filter((selected) => selected !== id) };
      if (ids.length >= 20) return current;
      return { ...current, selectedItemIds: [...ids, id] };
    });
  }

  // Bygger prompten från lager och val och kopierar den till urklipp
  async function copyPrompt(openGemini = false) {
    setPromptStatus(null);
    try {
      const text = buildRecipePrompt({
        items,
        places,
        staples,
        profile: effective,
        options: {
          category, portions, count, maxMissing, healthLevel,
          ...(pantryMode === 'all' ? { useAll: true } : { mustUse: selectedNames }),
        },
        now,
      });
      await copyText(text);
      setPromptStatus({ text: 'Prompten är kopierad' });
      // Öppnar Gemini i ny flik först när kopieringen lyckats
      if (openGemini) window.open('https://gemini.google.com/app', '_blank', 'noopener,noreferrer');
    } catch (reason) {
      setPromptStatus({
        text: reason instanceof Error && reason.message ? reason.message : 'Kunde inte kopiera prompten',
        error: true,
      });
    }
  }

  async function loadRecipes() {
    if (!householdId) return;
    setLoading(true);
    setError(null);
    // Skickas bara om inställningarna är laddade och sökningens profil skiljer sig från hushållets
    const override = settingsReady ? buildProfileOverride(householdSettings, profileDraft) : undefined;
    try {
      const fetched = await fetchRecipes({
        category,
        portions,
        maxMissing,
        count,
        healthLevel,
        ...(pantryMode === 'all'
          ? { useAll: true }
          : selectedNames.length ? { mustUse: selectedNames } : {}),
        ...(override ? { profileOverride: override } : {}),
      }, householdId);
      setRecipes((current) => fetched.map(withClientId).map((recipe) => (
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

  function findRecipesFromPantry() {
    setRecipes([]);
    setError(null);
    // Utan laddade inställningar eller bibliotek hoppar vi till AI (servern läser profilen själv)
    if (!settingsReady || settingsError || libraryFailed) {
      setRankedRecipes([]);
      setShowAskAIAnyway(false);
      void loadRecipes();
      return;
    }
    // Rangordna alla (utan gräns) så att filtren nedan inte tömmer listan i förväg
    const ranked = rankRecipes(
      candidates,
      { items: stockItems, staples },
      {
        allergies: effective.allergies,
        diets: effective.diets,
        dislikes: effective.dislikes,
      },
      {
        category: category === 'any' ? undefined : category,
        maxMissing,
        limit: candidates.length,
        useAll: false,
      },
    )
      // Läget "välj": minst en vald vara ska ingå i receptet
      .filter(({ recipe }) => pantryMode !== 'pick' || selectedItems.length === 0
        || recipe.ingredients_parsed.some((ingredient) => matchPantry(ingredient.name, selectedItems, [])))
      // Recept utan hälsoklassning, som sparade recept, visas vid alla nivåer.
      .filter(({ recipe }) => {
        const health = healthById.get(recipe.id);
        return healthLevel === 'any' || health == null || health === healthLevel;
      })
      .slice(0, count);
    setRankedRecipes(ranked);
    const fallback = shouldFallbackToAI(ranked, { maxMissing });
    setShowAskAIAnyway(!fallback);
    if (fallback) void loadRecipes();
  }

  async function saveFavorite(recipe: Recipe) {
    if (!householdId) throw new Error('Hushållet kunde inte hämtas.');
    await addSavedRecipe(recipeToSaved(recipe, householdId));
    await queryClient.invalidateQueries({ queryKey: keys.savedRecipes(householdId) });
  }

  async function addToMealPlan(recipe: Recipe, day: string, meal: Meal) {
    if (!householdId) throw new Error('Hushållet kunde inte hämtas.');
    await addRecipeToMealPlan(householdId, { day, meal, title: recipe.title, missing: recipe.missing });
    await queryClient.invalidateQueries({ queryKey: ['mealPlan', householdId] });
  }

  async function refreshItems() {
    if (householdId) await queryClient.invalidateQueries({ queryKey: keys.items(householdId) });
  }

  return (
    <InventoryFrame title="Recept" active="recipe">
      <div className="sk-feature sk-feature--tint" style={{ '--feature-bg': 'var(--color-place-pantry-soft)' } as CSSProperties}>
        <h2 className="sk-title-2">Vad ska vi laga?</h2>
        <p className="sk-small">Få receptförslag utifrån varorna du har hemma.</p>
        <Illustration name="recipe" />
      </div>
      <div className="[&_button]:min-h-12 [&_button]:min-w-12">
        <SegmentedControl
          label="Recept"
          value="forslag"
          onChange={(next) => {
            if (next === 'mina') navigate('/recept/sparade');
            else if (next === 'matsedel') navigate('/matsedel');
          }}
          options={[
            { value: 'forslag', label: 'Förslag' },
            { value: 'mina', label: 'Mina recept' },
            { value: 'matsedel', label: 'Matsedel' },
          ]}
        />
      </div>
      {householdError && <ErrorMessage>{householdError}</ErrorMessage>}
      {itemsError && <ErrorMessage>{itemsError}</ErrorMessage>}
      {placesError && <ErrorMessage>{placesError}</ErrorMessage>}
      {staplesError && <ErrorMessage>{staplesError}</ErrorMessage>}
      {savedRecipesError && <ErrorMessage>{savedRecipesError}</ErrorMessage>}
      {storageError && <p role="alert" className="sk-small">{storageError}</p>}
      <section aria-label="Receptinställningar" className="flex flex-col gap-2">
        <p className="sk-small m-0" aria-live="polite">{formatRecipeOptionsSummary(portions, maxMissing)}</p>
        {recipeFilterStatus && <p className="sk-small m-0">{recipeFilterStatus}</p>}
        {hasDietProfile && <p className="sk-small m-0">Kontrollera alltid ingredienserna själv.</p>}
        <Button
          variant="secondary"
          className="min-h-14! min-w-12 self-start"
          aria-haspopup="dialog"
          aria-expanded={draft !== null}
          onClick={openRecipeOptions}
        >
          <Icon name="filter" />
          Receptval
        </Button>
      </section>
      {draft && (
        <BottomSheet label="Receptval" onClose={() => setDraft(null)}>
          {(requestClose) => (
            <div className="sk-recipe-options mx-auto flex max-w-3xl flex-col gap-6">
              <header className="flex flex-col gap-2">
                <h2 className="sk-title-2 m-0">Receptval</h2>
                {recipeFilterStatus && <p className="sk-small m-0">{recipeFilterStatus}</p>}
              </header>

              <section aria-labelledby="sk-recipe-meal-title" className="flex flex-col gap-4">
                <h3 id="sk-recipe-meal-title" className="sk-title-3 m-0">Måltid och antal</h3>
                <div>
                  <span className="sk-field-label">Måltid</span>
                  <ChoiceTiles
                    stack
                    label="Måltid"
                    options={mealOptions}
                    value={draft.category}
                    onChange={(next) => updateDraft({ category: next === draft.category ? 'any' : next })}
                  />
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <span className="sk-field-label">Portioner</span>
                    <Stepper label="Portioner" value={draft.portions} min={1} max={12} onChange={(portions) => updateDraft({ portions })} />
                  </div>
                  <div>
                    <span className="sk-field-label">Antal idéer</span>
                    <Stepper label="Antal receptidéer" value={draft.count} min={1} max={6} onChange={(count) => updateDraft({ count })} />
                  </div>
                </div>
                <div>
                  <span className="sk-field-label">Nyttighet</span>
                  <Chips label="Nyttighetsnivå" options={healthLevelOptions} value={draft.healthLevel} onChange={(healthLevel) => updateDraft({ healthLevel })} />
                </div>
              </section>

              <section aria-labelledby="sk-recipe-ingredients-title" className="flex flex-col gap-4">
                <h3 id="sk-recipe-ingredients-title" className="sk-title-3 m-0">Ingredienser</h3>
                <div>
                  <span className="sk-field-label">Max att köpa</span>
                  <Stepper label="Saknade varor, högst" value={draft.maxMissing} min={0} max={3} onChange={(maxMissing) => updateDraft({ maxMissing })} unit="varor" />
                </div>
                <div>
                  <span className="sk-field-label">Varor</span>
                  <Chips
                    label="Vilka varor ska användas"
                    options={[{ value: 'pick' as const, label: 'Välj varor' }, { value: 'all' as const, label: 'Allt jag har hemma' }]}
                    value={draft.pantryMode}
                    onChange={(pantryMode) => updateDraft({ pantryMode })}
                  />
                  {draft.pantryMode === 'all' && (
                    <p className="m-0 mt-2 text-sm text-ink-muted">
                      Vi utgår från hela skafferiet och använder så mycket vi kan, med varor som går ut snart först.
                    </p>
                  )}
                </div>
                {draft.pantryMode === 'pick' && (
                  <fieldset className="flex min-w-0 flex-col gap-3 border-0 p-0">
                    <legend className="sk-field-label">Använd gärna</legend>
                    <p className="m-0 text-sm text-ink-muted">
                      Valda varor styr vilka recept vi föreslår. Välj högst 20.
                    </p>
                    <label className="sk-input">
                      <Icon name="search" />
                      <input
                        type="search"
                        aria-label="Sök bland varor"
                        value={pantryQuery}
                        onChange={(event) => setPantryQuery(event.target.value)}
                        placeholder="Sök på varunamn"
                      />
                    </label>
                    <p className="m-0 text-sm" aria-live="polite">
                      {draftSelectedCount} av 20 valda
                    </p>
                    {pantryItemsList(pantryChoices, draft.selectedItemIds, toggleDraftItem, draftSelectedCount)}
                    {pantryPending && (
                      <div className="flex flex-col gap-2" aria-busy="true">
                        {[0, 1, 2].map((index) => <Skeleton key={index} width="100%" height={56} visible={showPantrySkeletons} />)}
                      </div>
                    )}
                    {!pantryQuery.trim() && stockItems.length > 200 && (
                      <p className="m-0 text-sm text-ink-muted">
                        Visar de första 200 varorna. Sök för att hitta andra varor.
                      </p>
                    )}
                    {!pantryPending && pantryChoices.length === 0 && (
                      <p className="m-0 text-sm text-ink-muted">
                        {pantryUnknown ? 'Lagerstatus är okänd.'
                          : pantryQuery.trim() ? 'Inga varor matchar sökningen.' : 'Skafferiet är tomt.'}
                      </p>
                    )}
                  </fieldset>
                )}
              </section>

              {settingsReady && (
                <ProfileOverrideEditor
                  profile={householdSettings}
                  draft={draft.profileDraft}
                  onChange={(profileDraft) => updateDraft({ profileDraft })}
                  onReset={() => updateDraft({ profileDraft: draftFromProfile(householdSettings) })}
                />
              )}
              {settingsError && <ErrorMessage>{settingsError}</ErrorMessage>}

              <footer className="sk-recipe-options__actions sticky bottom-0 flex flex-wrap justify-end gap-3 bg-bg pt-2">
                <Button variant="secondary" onClick={requestClose}>Avbryt</Button>
                <Button
                  onClick={() => {
                    setOptions(draft);
                    requestClose();
                  }}
                >
                  Använd
                </Button>
              </footer>
            </div>
          )}
        </BottomSheet>
      )}
      {settingsError && <ErrorMessage>{settingsError}</ErrorMessage>}
      {pantryUnknown && <p role="status" className="m-0">Lagerstatus är okänd.</p>}
      {settingsReady && !settingsError && !candidatesLoading && !pantryPending && !staplesLoading && !pantryUnknown && (
        <CravingSearch
          candidates={candidates}
          pantry={{ items: stockItems, staples }}
          profile={effective}
          maxMissing={maxMissing}
          householdId={householdId}
          macrosById={macrosById}
        />
      )}
      {recipeMode === 'prompt' ? (
        <>
          <Button
            variant="large"
            className="min-h-14! min-w-12"
            onClick={() => void copyPrompt()}
            disabled={settingsLoading || pantryPending || staplesLoading || pantryUnknown}
          >
            <Icon name="dinner" />
            Kopiera prompt
          </Button>
          {/* Samma kopiering, därefter öppnas Gemini */}
          <Button
            variant="secondary"
            className="min-h-14! min-w-12"
            onClick={() => void copyPrompt(true)}
            disabled={settingsLoading || pantryPending || staplesLoading || pantryUnknown}
          >
            Kopiera och öppna Gemini
          </Button>
          {promptStatus && (
            promptStatus.error
              ? <ErrorMessage>{promptStatus.text}</ErrorMessage>
              : <p role="status" className="sk-pill sk-pill--ok self-start">{promptStatus.text}</p>
          )}
        </>
      ) : (
        <Button
          variant="large"
          className="min-h-14! min-w-12"
          onClick={findRecipesFromPantry}
          disabled={loading || settingsLoading || candidatesLoading || pantryPending || staplesLoading || pantryUnknown}
        >
          <Icon name="dinner" />
          Vad kan jag laga?
        </Button>
      )}

      {!pantryUnknown && rankedRecipes.length > 0 && (
        <LibraryHits hits={rankedRecipes} householdId={householdId} macrosById={macrosById} />
      )}
      {showAskAIAnyway && !loading && !pantryUnknown && (
        <Button
          variant="secondary"
          onClick={() => {
            setShowAskAIAnyway(false);
            void loadRecipes();
          }}
        >
          Fråga AI ändå
        </Button>
      )}
      {error && <ErrorMessage>{error}</ErrorMessage>}

      {loading ? (
        <div className="flex flex-col gap-5" aria-busy="true">
          {Array.from({ length: count }, (_, index) => (
            <SkeletonCard key={index} visible={showRecipeSkeletons} lines={4} />
          ))}
        </div>
      ) : visibleRecipes.length ? (
        <div className="flex flex-col gap-5">
          {visibleRecipes.map(({ recipe, index }) => (
            <Enter index={index} enabled={animateRecipeCards} key={`${recipe.title}-${index}`}>
              <RecipeCard
                recipe={recipe}
                confirming={confirmingIndex === index}
                setConfirming={(confirming) => setConfirmingIndex(confirming ? index : null)}
                items={items}
                candidateItems={staplesLoading || staplesError ? [] : eligibleItems}
                staples={staples}
                placeKinds={placeKinds}
                placeNames={placeNames}
                now={now}
                refreshItems={refreshItems}
                addMissingFromRecipe={addMissingFromRecipe}
                onSaveFavorite={saveFavorite}
                onAddToMealPlan={addToMealPlan}
                onCooked={() => setRecipes((current) => current.map((candidate, candidateIndex) => (
                  candidateIndex === index ? { ...candidate, cooked: true } : candidate
                )))}
                itemsLoading={pantryPending || staplesLoading || pantryUnknown}
                pantryUnknown={pantryUnknown}
                askRestock={askRestock}
              />
            </Enter>
          ))}
        </div>
      ) : !pantryUnknown && !loading && rankedRecipes.length === 0 && (
        <EmptyMessage>Hämta recept utifrån varorna du har hemma.</EmptyMessage>
      )}
      {restockDialog}
    </InventoryFrame>
  );
}

function pantryItemsList(
  choices: Item[],
  selectedItemIds: string[],
  onToggle: (id: string) => void,
  selectedCount: number,
) {
  if (!choices.length) return null;
  return (
    <div className="sk-chips max-h-48 overflow-y-auto" role="group" aria-label="Använd gärna">
      {choices.map((item) => {
        const checked = selectedItemIds.includes(item.id);
        const disabled = !checked && selectedCount >= 20;
        return (
          <button
            key={item.id}
            type="button"
            aria-pressed={checked}
            disabled={disabled}
            className={`sk-chip sk-chip--plain${checked ? ' on' : ''}`}
            onClick={() => onToggle(item.id)}
          >
            {item.name}
          </button>
        );
      })}
    </div>
  );
}
