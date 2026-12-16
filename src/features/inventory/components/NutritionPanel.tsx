import { assessNutrition } from '../nutrition';
import type { Nutrition } from '../types';
import { baseFromNutrition, NUTRITION_UNCERTAIN_TEXT, nutritionStatus } from '../../products/nutritionStatus';
import type { NutritionStatus } from '../../products/types';

const nutrientLabels: {
  key: keyof Nutrition['per100'];
  label: string;
  unit: 'kcal' | 'g';
}[] = [
  { key: 'energyKcal', label: 'Energi', unit: 'kcal' },
  { key: 'fat', label: 'Fett', unit: 'g' },
  { key: 'saturatedFat', label: 'varav mättat', unit: 'g' },
  { key: 'carbs', label: 'Kolhydrater', unit: 'g' },
  { key: 'sugars', label: 'varav socker', unit: 'g' },
  { key: 'fiber', label: 'Fibrer', unit: 'g' },
  { key: 'protein', label: 'Protein', unit: 'g' },
  { key: 'salt', label: 'Salt', unit: 'g' },
];

const verdictLabels = {
  good: 'Bra val',
  ok: 'Helt okej',
  bad: 'Mindre bra val',
} as const;

function formatValue(value: number): string {
  return new Intl.NumberFormat('sv-SE', { maximumFractionDigits: 2 }).format(value);
}

export function NutritionPanel({
  nutrition,
  status,
}: {
  nutrition: Nutrition;
  status?: NutritionStatus;
}) {
  const resolvedStatus = status ?? nutritionStatus(baseFromNutrition(nutrition));
  const uncertain = resolvedStatus === 'suspect' || resolvedStatus === 'incomplete';
  const assessment = uncertain ? null : assessNutrition(nutrition);

  return (
    <section className="rounded-lg border border-border bg-surface p-4 text-ink">
      <h2 className="sk-title-3 mb-3">Näringsvärden per 100 g</h2>
      {uncertain ? (
        <p className="sk-small">{NUTRITION_UNCERTAIN_TEXT}</p>
      ) : (
        <>
          <ul className="grid grid-cols-2 gap-x-4 gap-y-1">
            {nutrientLabels.map(({ key, label, unit }) => {
              const value = nutrition.per100[key];
              if (value === null) return null;
              return (
                <li key={key} className="sk-small flex justify-between gap-2">
                  <span>{label}</span>
                  <span>{formatValue(value)} {unit}</span>
                </li>
              );
            })}
          </ul>

          <div className="mt-3 flex flex-wrap gap-2">
            {nutrition.nutriscore !== null && (
              <span className="sk-quick-chip border border-border bg-surface text-ink">
                Nutri-Score {nutrition.nutriscore.toUpperCase()}
              </span>
            )}
            {nutrition.nova !== null && (
              <span className="sk-quick-chip border border-border bg-surface text-ink">
                NOVA {nutrition.nova}
              </span>
            )}
          </div>

          {assessment && (
            <div className="mt-3">
              <p className="font-bold">{verdictLabels[assessment.verdict]}</p>
              {assessment.reasons.length > 0 && (
                <ul className="mt-1 flex flex-col gap-1">
                  {assessment.reasons.map((reason, index) => (
                    <li key={`${reason.text}-${index}`} className="sk-small">
                      {reason.good ? '✓' : '!'} {reason.text}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </>
      )}
      <p className="sk-small mt-3 text-ink-muted">
        Riktvärden från Open Food Facts, inte medicinsk rådgivning.
      </p>
    </section>
  );
}
