import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { Button } from '../../components/Button';
import { ErrorMessage } from '../inventory/components/InventoryFrame';
import { keys } from '../../lib/queryKeys';
import { addSavedRecipe } from './saved';
import { fetchLibraryRecipeSteps } from './useLibraryRecipes';
import type { CandidateRecipe, RankedRecipe } from './libraryMatch';

type Hit = RankedRecipe & { recipe: CandidateRecipe & { steps?: string[] } };

interface LibraryHitsProps {
  hits: Hit[];
  householdId: string | null;
}

export function LibraryHits({ hits, householdId }: LibraryHitsProps) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [savingId, setSavingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function saveToMyRecipes(hit: Hit) {
    if (!householdId) {
      setError('Hushållet kunde inte hämtas.');
      return;
    }
    setSavingId(hit.recipe.id);
    setError(null);
    try {
      // Listningen innehåller inga steg för biblioteket: hämta dem för just detta recept
      const steps = hit.recipe.source === 'library'
        ? await fetchLibraryRecipeSteps(hit.recipe.id)
        : hit.recipe.steps ?? [];
      const saved = await addSavedRecipe({
        household_id: householdId,
        title: hit.recipe.title,
        category: hit.recipe.category,
        portions: hit.recipe.portions,
        minutes: hit.recipe.minutes,
        ingredients: hit.recipe.ingredients_parsed.map((ingredient) => ingredient.raw),
        ingredients_parsed: hit.recipe.ingredients_parsed,
        steps,
        source: 'manual',
        source_url: null,
        favorite: false,
      });
      await queryClient.invalidateQueries({ queryKey: keys.savedRecipes(householdId) });
      navigate(`/recept/${saved.id}/redigera`);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Kunde inte spara receptet.');
    } finally {
      setSavingId(null);
    }
  }

  return (
    <section aria-label="Träffar från dina recept och biblioteket" className="flex flex-col gap-4">
      {error && <ErrorMessage>{error}</ErrorMessage>}
      <h2 className="sk-title-2">Från dina recept och biblioteket</h2>
      <div className="flex flex-col gap-4">
        {hits.map((hit) => {
          const ingredientCount = hit.recipe.ingredients_parsed.length;
          return (
            <article key={`${hit.recipe.source}-${hit.recipe.id}`} className="sk-card flex flex-col gap-3">
              <header className="flex flex-wrap items-start justify-between gap-3">
                <h3 className="sk-title-2">{hit.recipe.title}</h3>
                <span className="sk-pill">{hit.recipe.source === 'saved' ? 'Mina recept' : 'Bibliotek'}</span>
              </header>
              <p className="m-0 sk-small">
                {hit.recipe.minutes} min · {hit.recipe.portions} portioner · Har {hit.score.haveCount} av {ingredientCount}
              </p>
              {hit.score.missing.length > 0 && (
                <p className="m-0">
                  <strong>Saknas:</strong> {hit.score.missing.join(', ')}
                </p>
              )}
              {hit.score.substitutions.length > 0 && (
                <ul className="m-0 flex list-disc flex-col gap-2 pl-5">
                  {hit.score.substitutions.map(({ from, to }) => (
                    <li key={`${from}-${to}`}>Byt {from} mot {to}</li>
                  ))}
                </ul>
              )}
              {hit.recipe.source === 'saved' ? (
                <Button
                  variant="soft"
                  className="min-h-12 self-start"
                  onClick={() => navigate(`/recept/${hit.recipe.id}/redigera`)}
                >
                  Öppna recept
                </Button>
              ) : (
                <Button
                  variant="soft"
                  className="min-h-12 self-start"
                  disabled={!householdId || savingId === hit.recipe.id}
                  onClick={() => void saveToMyRecipes(hit)}
                >
                  {savingId === hit.recipe.id ? 'Sparar…' : 'Spara i mina recept'}
                </Button>
              )}
            </article>
          );
        })}
      </div>
    </section>
  );
}
