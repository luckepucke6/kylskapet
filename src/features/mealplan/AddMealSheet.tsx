import { useState, type FormEvent } from 'react';
import { BottomSheet } from '../../components/Motion/BottomSheet';
import { SegmentedControl } from '../../components/Choice';
import { Button } from '../../components/Button';
import type { SavedRecipe } from '../recipes/saved';
import { capMealMissing } from './shoppingNames';
import type { Meal, MealPlanEntryInput } from './types';

type AddTab = 'favorites' | 'text';

export function AddMealSheet({
  day,
  meal,
  recipes,
  onAdd,
  onClose,
}: {
  day: string;
  meal: Meal;
  recipes: SavedRecipe[];
  onAdd: (input: MealPlanEntryInput) => Promise<boolean>;
  onClose: () => void;
}) {
  const [tab, setTab] = useState<AddTab>('favorites');
  const [title, setTitle] = useState('');
  const [missing, setMissing] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const favorites = recipes.filter(({ favorite }) => favorite);

  async function add(input: MealPlanEntryInput) {
    setBusy(true);
    setError(null);
    try {
      if (await onAdd(input)) onClose();
      else setError('Rätten kunde inte läggas till. Försök igen.');
    } finally {
      setBusy(false);
    }
  }

  function submitFreeText(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const cleanedTitle = title.trim();
    if (!cleanedTitle) {
      setError('Skriv vad rätten heter.');
      return;
    }
    void add({
      day,
      meal,
      title: cleanedTitle,
      // Kapas till databasens gränser (30 st, 200 tecken)
      missing: capMealMissing(missing.split(/[\n,]/)),
    });
  }

  return (
    <BottomSheet label="Lägg till rätt" onClose={onClose}>
      <div className="flex flex-col gap-4">
        <h2 className="sk-title-2 m-0">Lägg till rätt</h2>
        <SegmentedControl
          label="Välj hur du vill lägga till"
          options={[
            { value: 'favorites', label: 'Favoriter' },
            { value: 'text', label: 'Fri text' },
          ]}
          value={tab}
          onChange={setTab}
        />
        {error && <p role="alert" className="rounded-lg bg-status-expired-bg p-3 font-bold text-status-expired">{error}</p>}

        {tab === 'favorites' ? (
          <>
            {favorites.length ? (
              <ul className="m-0 flex list-none flex-col gap-2 p-0">
                {favorites.map((recipe) => {
                  return (
                    <li key={recipe.id}>
                      <Button
                        variant="secondary"
                        className="w-full justify-start text-left"
                        disabled={busy}
                        onClick={() => void add({
                          day,
                          meal,
                          title: recipe.title,
                          // Favoriter sparar inget: det som saknas räknas ut mot lagret när listan skapas
                          missing: [],
                          saved_recipe_id: recipe.id,
                        })}
                      >
                        ★ {recipe.title}
                      </Button>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="sk-small">Du har inga favoritrecept ännu.</p>
            )}
          </>
        ) : (
          <form className="flex flex-col gap-4" onSubmit={submitFreeText}>
            <label className="flex flex-col gap-2 font-bold">
              Rättens namn
              <input
                autoFocus
                required
                maxLength={200}
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                className="min-h-12 rounded-lg border border-border bg-surface px-3 text-ink"
              />
            </label>
            <label className="flex flex-col gap-2 font-bold">
              Saknas (valfritt, separera med komma eller ny rad)
              <textarea
                value={missing}
                onChange={(event) => setMissing(event.target.value)}
                rows={3}
                className="rounded-lg border border-border bg-surface p-3 text-ink"
              />
            </label>
            <Button type="submit" disabled={busy}>Lägg till</Button>
          </form>
        )}
      </div>
    </BottomSheet>
  );
}
