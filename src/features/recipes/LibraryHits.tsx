import { useState, type ReactNode } from 'react';
import { track } from '../../lib/track';
import { useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { Button } from '../../components/Button';
import { ErrorMessage } from '../inventory/components/InventoryFrame';
import { keys } from '../../lib/queryKeys';
import { addSavedRecipe } from './saved';
import { fetchLibraryRecipeSteps } from './useLibraryRecipes';
import { RecipeView, fromLibrary } from './RecipeView';
import { formatMacros, type RecipeMacros } from './macros';
import type { CandidateRecipe, RankedRecipe } from './libraryMatch';

type Hit = RankedRecipe & { recipe: CandidateRecipe & { steps?: string[] } };

// macrosById: makron per biblioteksrecept (id -> makron), valfritt
interface LibraryHitsProps {
  macrosById?: ReadonlyMap<string, RecipeMacros | null>;
  hits: Hit[];
  householdId: string | null;
  showIngredientBreakdown?: boolean;
}

function IngredientBreakdown({ recipe, score }: RankedRecipe) {
  const missing = new Set(score.missing);
  const substituted = new Set(score.substitutions.map(({ from }) => from));
  const have: string[] = [];
  const need: string[] = [];

  // Matchningen kontrollerar varans namn. Visa ingen exakt lagermängd i kortet.
  for (const { name, amount } of recipe.ingredients_parsed) {
    if (substituted.has(name)) continue;
    const label = Number.isFinite(amount) ? name : `${name} (osäker mängd)`;
    (missing.has(name) ? need : have).push(label);
  }

  return (
    <>
      <p className="m-0"><strong>Har hemma:</strong> {have.join(', ') || 'Inga träffar i lagret'}</p>
      <p className="m-0"><strong>Saknas:</strong> {need.join(', ') || 'Inga övriga ingredienser'}</p>
      {score.substitutions.length > 0 && (
        <p className="m-0">
          <strong>Kan bytas:</strong> {score.substitutions.map(({ from, to }) => `${from} mot ${to}`).join(', ')}
        </p>
      )}
    </>
  );
}

// Visar ett biblioteksrecept med gemensam receptvy. Stegen hämtas först när du öppnar det,
// och receptet kan lagas direkt utan att sparas.
function LibraryRecipeOpener({ hit, macros, actionClassName, children }: {
  hit: Hit;
  macros?: RecipeMacros | null;
  actionClassName: string;
  children: ReactNode;
}) {
  const [steps, setSteps] = useState<string[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function open() {
    setLoading(true);
    setError(null);
    try {
      setSteps(await fetchLibraryRecipeSteps(hit.recipe.id));
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Kunde inte hämta receptet.');
    } finally {
      setLoading(false);
    }
  }

  if (steps === null) {
    return (
      <>
        {error && <ErrorMessage>{error}</ErrorMessage>}
        <div className="flex flex-wrap gap-3">
          <Button variant="soft" className={actionClassName} disabled={loading} onClick={() => void open()}>
            {loading ? 'Hämtar…' : 'Visa recept'}
          </Button>
          {children}
        </div>
      </>
    );
  }
  return (
    <RecipeView model={fromLibrary(hit, steps, macros)} compact>
      <Button variant="secondary" className={actionClassName} onClick={() => setSteps(null)}>Dölj recept</Button>
      {children}
    </RecipeView>
  );
}

export function LibraryHits({ hits, householdId, macrosById, showIngredientBreakdown = false }: LibraryHitsProps) {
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
        macros: macrosById?.get(hit.recipe.id) ?? null,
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
      {!showIngredientBreakdown && <h2 className="sk-title-2">Från dina recept och biblioteket</h2>}
      <div className="flex flex-col gap-4">
        {hits.map((hit) => {
          const ingredientCount = hit.recipe.ingredients_parsed.length;
          const actionClassName = showIngredientBreakdown ? 'min-h-14! min-w-12 self-start' : 'min-h-12 self-start';
          return (
            <article key={`${hit.recipe.source}-${hit.recipe.id}`} className="sk-card flex flex-col gap-3">
              <header className="flex flex-wrap items-start justify-between gap-3">
                <h3 className="sk-title-2">{hit.recipe.title}</h3>
                <span className="sk-pill">{hit.recipe.source === 'saved' ? 'Mina recept' : 'Bibliotek'}</span>
              </header>
              <p className="m-0 sk-small">
                {hit.recipe.minutes} min · {hit.recipe.portions} portioner · Har {hit.score.haveCount} av {ingredientCount}
              </p>
              {/* Makron per portion, bara när data finns */}
              {macrosById?.get(hit.recipe.id) && (
                <p className="m-0 sk-small">Per portion: {formatMacros(macrosById.get(hit.recipe.id)!)}</p>
              )}
              {showIngredientBreakdown && <IngredientBreakdown recipe={hit.recipe} score={hit.score} />}
              {!showIngredientBreakdown && hit.score.missing.length > 0 && (
                <p className="m-0">
                  <strong>Saknas:</strong> {hit.score.missing.join(', ')}
                </p>
              )}
              {!showIngredientBreakdown && hit.score.substitutions.length > 0 && (
                <ul className="m-0 flex list-disc flex-col gap-2 pl-5">
                  {hit.score.substitutions.map(({ from, to }) => (
                    <li key={`${from}-${to}`}>Byt {from} mot {to}</li>
                  ))}
                </ul>
              )}
              {hit.recipe.source === 'saved' ? (
                <Button
                  variant="soft"
                  className={actionClassName}
                  onClick={() => {
                    track('recipe_opened');
                    navigate(`/recept/${hit.recipe.id}/redigera`);
                  }}
                >
                  Öppna recept
                </Button>
              ) : (
                <LibraryRecipeOpener hit={hit} macros={macrosById?.get(hit.recipe.id) ?? null} actionClassName={actionClassName}>
                  <Button
                    variant="soft"
                    className={actionClassName}
                    disabled={!householdId || savingId === hit.recipe.id}
                    onClick={() => void saveToMyRecipes(hit)}
                  >
                    {savingId === hit.recipe.id ? 'Sparar…' : 'Spara i mina recept'}
                  </Button>
                </LibraryRecipeOpener>
              )}
            </article>
          );
        })}
      </div>
    </section>
  );
}
