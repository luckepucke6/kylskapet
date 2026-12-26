import { useId, useRef, useState } from 'react';
import { Button } from '../../components/Button';
import { Icon } from '../../icons';
import { normText } from './allergens';
import { CRAVING_SUGGESTIONS, expandCravingTerms, rankCravingHits } from './cravingSearch';
import type { RecipeMacros } from './macros';
import type { Place } from '../inventory/types';
import { LibraryHits } from './LibraryHits';
import { DEFAULT_LIMIT, type CandidateRecipe, type Pantry, type Profile } from './libraryMatch';

interface CravingSearchProps {
  candidates: CandidateRecipe[];
  places?: Place[];
  pantry: Pantry;
  profile: Profile;
  maxMissing: number;
  householdId: string | null;
  // Makron per recept-id (valfritt)
  macrosById?: ReadonlyMap<string, RecipeMacros | null>;
}

export function CravingSearch({ candidates, places = [], pantry, profile, maxMissing, householdId, macrosById }: CravingSearchProps) {
  const headingId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState('');
  const [showMore, setShowMore] = useState(false);
  const result = expandCravingTerms(query).length > 0
    ? rankCravingHits(candidates, query, pantry, profile, { maxMissing, showMore })
    : null;

  function updateQuery(value: string) {
    setQuery(value);
    setShowMore(false);
  }

  return (
    <section aria-labelledby={headingId} className="flex flex-col gap-2">
      <h2 id={headingId} className="sk-title-2">Vad är du sugen på?</h2>
      <div className="sk-stock-search">
        <div className="sk-input">
          <Icon name="search" />
          <input
            ref={inputRef}
            type="search"
            enterKeyHint="search"
            aria-label="Sök recept"
            placeholder="Rätt, tagg eller ingrediens"
            className="[&::-webkit-search-cancel-button]:hidden"
            value={query}
            onChange={(event) => updateQuery(event.target.value)}
          />
          {query && (
            <Button
              variant="icon"
              className="sk-stock-clear shrink-0"
              aria-label="Rensa sökning"
              onClick={() => {
                updateQuery('');
                inputRef.current?.focus();
              }}
            >
              <Icon name="close" />
            </Button>
          )}
        </div>
      </div>
      <div className="sk-recipe-suggestions" role="group" aria-label="Sökförslag">
        {CRAVING_SUGGESTIONS.map((suggestion) => {
          const pressed = normText(query.trim()) === normText(suggestion);
          return (
            <button
              key={suggestion}
              type="button"
              className="flex items-center justify-center gap-1"
              aria-pressed={pressed}
              onClick={() => updateQuery(pressed ? '' : suggestion)}
            >
              {pressed && <Icon name="check" size={16} />}
              {suggestion}
            </button>
          );
        })}
      </div>

      <div role="status" className={result?.hits.length === 0 ? undefined : 'sr-only'}>
        {result?.matched === 0 && (
          <>
            <h3 className="sk-title-3">Inga recept hittades</h3>
            <p className="sk-small m-0">Sökningen gav inga träffar i dina sparade recept eller i biblioteket med din aktuella profil. Ingen AI-sökning görs automatiskt.</p>
          </>
        )}
        {result && result.matched > 0 && result.hits.length === 0 && (
          <h3 className="sk-title-3">Fler ingredienser saknas än du valt</h3>
        )}
        {result && result.hits.length > 0 && (
          <p>Visar {result.hits.length} {result.hits.length === 1 ? 'receptträff' : 'receptträffar'}</p>
        )}
      </div>
      {result && result.hits.length > 0 && (
        <LibraryHits places={places} hits={result.hits} householdId={householdId} macrosById={macrosById} showIngredientBreakdown />
      )}
      {result && result.hiddenByMissing > 0 && result.hits.length < DEFAULT_LIMIT && (
        <Button
          variant="secondary"
          className="self-start"
          onClick={() => setShowMore(true)}
        >
          Visa fler
        </Button>
      )}
    </section>
  );
}
