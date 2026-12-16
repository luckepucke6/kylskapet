import { useState, type ReactNode } from 'react';
import { Button } from '../../../components/Button';
import { Icon } from '../../../icons';
import { CookingModeModal } from '../CookingModeModal';
import { formatMacros } from '../macros';
import { categoryLabels, type RecipeViewIngredient, type RecipeViewModel } from './types';

interface RecipeViewProps {
  model: RecipeViewModel;
  // Sidan visar redan titel och meta själv: visa bara märke, makron, ingredienser och steg
  compact?: boolean;
  // Sidan har egen "Saknas"-ruta
  hideMissing?: boolean;
  // Lagerstatus kan inte visas just nu
  statusUnavailable?: boolean;
  // Extra innehåll efter en ingrediens (t.ex. lagerförslag)
  ingredientExtra?: (ingredient: RecipeViewIngredient, index: number) => ReactNode;
  // Anropas när matlagningsläget öppnas (sidan avgör själv om det ska spåras)
  onCook?: () => void;
  // Extra knappar bredvid "Matlagningsläge"
  children?: ReactNode;
}

// Har hemma / Saknas som liten pill
function StatusPill({ ingredient }: { ingredient: RecipeViewIngredient }) {
  if (ingredient.have === undefined) return null;
  return (
    <span className={`sk-pill ml-2 ${ingredient.have ? 'sk-pill--ok' : ''}`}>
      {ingredient.have ? 'Har hemma' : 'Saknas'}
    </span>
  );
}

export function RecipeView({
  model, compact = false, hideMissing = false, statusUnavailable = false, ingredientExtra, onCook, children,
}: RecipeViewProps) {
  const [cooking, setCooking] = useState(false);
  const meta = `${categoryLabels[model.category]} · ${model.portions} portioner · ${model.minutes} min`;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-2">
        <span className="sk-pill">{model.badge}</span>
        {!compact && <span className="sk-small">{meta}</span>}
      </div>
      {!compact && <h3 className="sk-title-2 m-0">{model.title}</h3>}
      {/* Makron per portion, dolt när de saknas */}
      {model.macros && <p className="sk-small m-0">Per portion: {formatMacros(model.macros)}</p>}

      <div className="grid grid-cols-1 gap-6 md:grid-cols-2 md:items-start">
        <section aria-label="Ingredienser" className="flex flex-col gap-2">
          <h3 className="sk-title-3">Ingredienser</h3>
          {model.ingredients.length ? (
            <ul className="flex list-disc flex-col gap-2 pl-5">
              {model.ingredients.map((ingredient, index) => (
                <li key={`${index}-${ingredient.text}`} className="pl-1">
                  <span className="break-words [overflow-wrap:anywhere]">{ingredient.text}</span>
                  {statusUnavailable ? (
                    <span className="sk-pill ml-2">Status ej tillgänglig</span>
                  ) : (
                    <StatusPill ingredient={ingredient} />
                  )}
                  {ingredient.substituted && <span className="sk-small"> · kan bytas</span>}
                  {ingredientExtra?.(ingredient, index)}
                </li>
              ))}
            </ul>
          ) : (
            <p className="sk-small">Inga ingredienser angivna.</p>
          )}
          {!hideMissing && model.missing.length > 0 && (
            <p className="m-0 font-medium">Saknas: {model.missing.join(', ')}</p>
          )}
        </section>

        <section aria-label="Steg för steg" className="flex flex-col gap-2">
          <h3 className="sk-title-3">Steg</h3>
          {model.steps.length ? (
            <ol className="flex list-decimal flex-col gap-2 pl-5">
              {model.steps.map((step, index) => <li key={`${index}-${step}`}>{step}</li>)}
            </ol>
          ) : (
            <p className="sk-small">Inga steg angivna.</p>
          )}
        </section>
      </div>

      <div className="flex flex-wrap gap-3">
        {/* Matlagningsläge kräver inget sparat recept: modellen räcker */}
        <Button variant="soft" onClick={() => { setCooking(true); onCook?.(); }}>
          <Icon name="pot" />
          Matlagningsläge
        </Button>
        {children}
      </div>

      {cooking && (
        <CookingModeModal
          title={model.title}
          meta={meta}
          steps={model.steps}
          onClose={() => setCooking(false)}
          ingredients={model.ingredients.length ? (
            <div className="flex flex-col gap-4">
              <ul className="flex list-disc flex-col gap-2 pl-5">
                {model.ingredients.map((ingredient, index) => (
                  <li key={`${index}-${ingredient.text}`}>{ingredient.text}</li>
                ))}
              </ul>
              {model.missing.length > 0 && (
                <p className="m-0 rounded-lg bg-status-soon-bg p-3 text-base font-medium">
                  Saknas: {model.missing.join(', ')}
                </p>
              )}
            </div>
          ) : <p className="sk-small">Inga ingredienser angivna.</p>}
        />
      )}
    </div>
  );
}
