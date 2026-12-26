import { useEffect, useMemo, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { BackButton } from '../../components/BackButton/BackButton';
import { Button } from '../../components/Button';
import { SkeletonCard } from '../../components/Skeleton/SkeletonCard';
import { useDelayedFlag } from '../../components/Skeleton/useDelayedFlag';
import { useHousehold } from '../auth/useHousehold';
import { InventoryFrame, ErrorMessage } from '../inventory/components/InventoryFrame';
import { useItems, useStaples } from '../inventory/hooks';
import { addMissingFromRecipe } from '../shopping/api';
import { useSavedRecipes } from '../recipes/useSavedRecipes';
import { keys } from '../../lib/queryKeys';
import { useMealPlan } from './hooks';
import { AddMealSheet } from './AddMealSheet';
import { MoveEntry } from './MoveEntry';
import { missingIngredientsForEntry } from './missing';
import { collectShoppingNames } from './shoppingNames';
import { MEALS, type Meal } from './types';
import { formatDateSv, getISOWeekNumber, getWeekDays, getVisibleMeals, toDateKey } from './week';

const MEALS_STORAGE_KEY = 'mealplan.meals';

function readSelectedMeals(): Meal[] {
  try {
    const stored = window.localStorage.getItem(MEALS_STORAGE_KEY);
    if (stored === null) return ['dinner'];
    const parsed: unknown = JSON.parse(stored);
    if (!Array.isArray(parsed)) return ['dinner'];
    return parsed.filter((value): value is Meal => MEALS.some(({ value: meal }) => meal === value));
  } catch {
    return ['dinner'];
  }
}

export function MealPlanPage() {
  const queryClient = useQueryClient();
  const { householdId, loading: householdLoading, error: householdError } = useHousehold();
  const [weekDate, setWeekDate] = useState(() => new Date());
  const [selectedMeals, setSelectedMeals] = useState<Meal[]>(readSelectedMeals);
  const [activeMeal, setActiveMeal] = useState<{ day: string; meal: Meal } | null>(null);
  const [shoppingBusy, setShoppingBusy] = useState(false);
  // Posten som tas bort just nu (låser knappen mot dubbelklick)
  const [removingId, setRemovingId] = useState<string | null>(null);
  const [shoppingMessage, setShoppingMessage] = useState<string | null>(null);
  const [shoppingError, setShoppingError] = useState<string | null>(null);
  const weekDays = useMemo(() => getWeekDays(weekDate), [weekDate]);
  const startDay = toDateKey(weekDays[0]);
  const endDay = toDateKey(weekDays[6]);
  const { entries, loading, error, addEntry, moveEntry, removeEntry } = useMealPlan(householdId, startDay, endDay);
  const { recipes, loading: recipesLoading, error: recipesError } = useSavedRecipes(householdId);
  const { items, loading: itemsLoading, error: itemsError } = useItems(householdId);
  const { staples, loading: staplesLoading, error: staplesError } = useStaples(householdId);
  const pageLoading = householdLoading || loading;
  const showSkeletons = useDelayedFlag(pageLoading);

  useEffect(() => {
    try {
      window.localStorage.setItem(MEALS_STORAGE_KEY, JSON.stringify(selectedMeals));
    } catch {
      // Veckoplanen fungerar även om webbläsaren blockerar lokal lagring.
    }
  }, [selectedMeals]);

  const visibleMeals = getVisibleMeals(selectedMeals);

  function toggleMeal(meal: Meal) {
    setSelectedMeals((current) => current.includes(meal)
      ? current.filter((value) => value !== meal)
      : [...current, meal]);
  }

  function shiftWeek(amount: number) {
    setWeekDate((current) => {
      const next = new Date(current);
      next.setDate(next.getDate() + amount * 7);
      return next;
    });
  }

  async function addWeekMissing() {
    if (!householdId) return;
    setShoppingBusy(true);
    setShoppingError(null);
    setShoppingMessage(null);
    // Sparad lista (AI-recept) plus det som saknas just nu för favoriter, kapat och utan dubbletter
    const undetermined: string[] = [];
    const names = collectShoppingNames(entries.map((entry) => {
      const result = missingIngredientsForEntry(entry, recipes, items, staples);
      if (result.undetermined) undetermined.push(entry.title);
      return [...entry.missing, ...result.missing];
    }));
    // Poster där inget går att avgöra nämns i stället för att räknas som 0 varor
    const undeterminedNote = undetermined.length
      ? ` Kunde inte avgöra vad som saknas för: ${[...new Set(undetermined)].join(', ')}.`
      : '';
    try {
      const weekNumber = getISOWeekNumber(weekDays[0]);
      const added = await addMissingFromRecipe(householdId, names, `Matsedel vecka ${weekNumber}`);
      await queryClient.invalidateQueries({ queryKey: keys.shopping(householdId) });
      setShoppingMessage(`${added.length} ${added.length === 1 ? 'vara lades' : 'varor lades'} till på inköpslistan.${undeterminedNote}`);
    } catch (reason) {
      setShoppingError(reason instanceof Error ? reason.message : 'Kunde inte lägga till varorna på inköpslistan.');
    } finally {
      setShoppingBusy(false);
    }
  }

  async function remove(id: string) {
    if (removingId) return;
    setRemovingId(id);
    try {
      await removeEntry(id);
    } finally {
      setRemovingId(null);
    }
  }

  async function addToMeal(input: Parameters<typeof addEntry>[0]) {
    const dayEntries = entries.filter(({ day, meal }) => day === input.day && meal === input.meal);
    return addEntry({ ...input, position: dayEntries.length });
  }

  return (
    <InventoryFrame
      title="Matsedel"
      active="recipe"
      hero={(
        <header className="sk-form-head sk-item-head sk-page-head">
          <BackButton className="sk-back-button--inline" />
          <h1>Matsedel</h1>
        </header>
      )}
    >
      {householdError && <ErrorMessage>{householdError}</ErrorMessage>}
      {error && <ErrorMessage>{error}</ErrorMessage>}
      {recipesError && <ErrorMessage>{recipesError}</ErrorMessage>}
      {itemsError && <ErrorMessage>{itemsError}</ErrorMessage>}
      {staplesError && <ErrorMessage>{staplesError}</ErrorMessage>}
      {shoppingError && <ErrorMessage>{shoppingError}</ErrorMessage>}

      <section className="flex flex-col gap-4" aria-label="Veckans måltider">
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="icon" aria-label="Föregående vecka" onClick={() => shiftWeek(-1)}>‹</Button>
          <h2 className="sk-title-2 m-0">Vecka {getISOWeekNumber(weekDays[0])}</h2>
          <Button variant="icon" aria-label="Nästa vecka" onClick={() => shiftWeek(1)}>›</Button>
          <Button variant="secondary" className="ml-auto" onClick={() => setWeekDate(new Date())}>Idag</Button>
        </div>
        <fieldset className="m-0 min-w-0 border-0 p-0">
          <legend className="sk-title-3">Visa måltider</legend>
          <div className="grid grid-cols-2 gap-x-3 sm:grid-cols-3">
            {MEALS.map(({ value, label }) => (
              <label key={value} className="flex min-h-11 cursor-pointer items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  className="shrink-0"
                  checked={selectedMeals.includes(value)}
                  onChange={() => toggleMeal(value)}
                />
                {label}
              </label>
            ))}
          </div>
        </fieldset>
      </section>

      <Button
        variant="large"
        disabled={
          !entries.length
          || shoppingBusy
          || recipesLoading
          || itemsLoading
          || staplesLoading
          || Boolean(recipesError || itemsError || staplesError)
        }
        onClick={() => void addWeekMissing()}
      >
        {shoppingBusy ? 'Lägger till …' : 'Lägg det som saknas på listan'}
      </Button>
      {shoppingMessage && <p role="status" className="m-0 font-bold">{shoppingMessage}</p>}

      {pageLoading ? (
        <div className="flex flex-col gap-4" aria-busy="true">
          {[0, 1, 2].map((index) => <SkeletonCard key={index} visible={showSkeletons} lines={3} />)}
        </div>
      ) : (
        <div className="flex flex-col gap-4">
          {weekDays.map((day) => {
            const dayKey = toDateKey(day);
            const dayLabel = formatDateSv(day);
            const today = dayKey === toDateKey(new Date());
            return (
              <section key={dayKey} className="sk-section flex flex-col gap-3" aria-label={dayLabel}>
                <h2 className="sk-title-2 m-0">
                  {dayLabel}{today ? ' · Idag' : ''}
                </h2>
                {visibleMeals.length ? visibleMeals.map((meal) => {
                  const mealLabel = MEALS.find(({ value }) => value === meal)?.label ?? meal;
                  const mealEntries = entries.filter((entry) => entry.day === dayKey && entry.meal === meal);
                  return (
                    <section key={meal} className="flex flex-col gap-2 border-b border-border pb-2 last:border-0" aria-label={mealLabel}>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h3 className="sk-title-3 m-0">{mealLabel}</h3>
                        <Button
                          variant="secondary"
                          aria-label={`Lägg till ${mealLabel.toLocaleLowerCase('sv')} ${dayLabel}`}
                          onClick={() => setActiveMeal({ day: dayKey, meal })}
                        >
                          Lägg till
                        </Button>
                      </div>
                      {mealEntries.map((entry) => (
                        <article key={entry.id} className="flex flex-col gap-2 border-l-2 border-ink pl-3">
                          <div className="flex items-center justify-between gap-2">
                            <strong className="min-w-0 flex-1 wrap-anywhere">{entry.title}</strong>
                            <Button
                              variant="secondary"
                              className="shrink-0"
                              aria-label={`Ta bort ${entry.title}`}
                              disabled={removingId !== null}
                              onClick={() => void remove(entry.id)}
                            >
                              Ta bort
                            </Button>
                          </div>
                          {entry.missing.length > 0 && (
                            <p className="sk-small">Saknas: {entry.missing.join(', ')}</p>
                          )}
                          <MoveEntry
                            title={entry.title}
                            day={entry.day}
                            onMove={(day) => moveEntry(entry.id, day)}
                          />
                        </article>
                      ))}
                    </section>
                  );
                }) : <p className="sk-small m-0">Välj minst en måltid att visa.</p>}
              </section>
            );
          })}
        </div>
      )}

      {activeMeal && (
        <AddMealSheet
          day={activeMeal.day}
          meal={activeMeal.meal}
          recipes={recipes}
          onAdd={addToMeal}
          onClose={() => setActiveMeal(null)}
        />
      )}
    </InventoryFrame>
  );
}
