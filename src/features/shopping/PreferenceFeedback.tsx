import type { ProductCheck } from './preferences';

// Gemensam visning av produktkontroll mot hushållets preferenser (används vid skanning och i varuformuläret).
// Grön text får aldrig tolkas som en säkerhetsgaranti.
export function PreferenceFeedback({
  check,
  hasPreferences,
}: {
  check: ProductCheck;
  hasPreferences: boolean;
}) {
  // Varning: produkten har träffar mot preferenserna
  if (check.status === 'warning') {
    return (
      <div role="alert" className="flex flex-col gap-1 rounded-lg bg-status-expired-bg p-4 text-status-expired">
        <p className="font-bold">Varning – produkten passar inte dina preferenser:</p>
        <ul className="list-disc pl-5">
          {check.reasons.map((reason) => <li key={reason}>{reason}</li>)}
        </ul>
        <p>Kontrollera alltid förpackningen.</p>
      </div>
    );
  }
  // Okänt: data saknas eller kan inte kontrolleras automatiskt
  if (check.status === 'unknown') {
    return (
      <div role="status" className="flex flex-col gap-1 rounded-lg bg-status-soon-bg p-4 text-status-soon">
        <p>Ingrediensinfo saknas eller kan inte kontrolleras helt – kontrollera förpackningen</p>
        {check.reasons.length > 0 && (
          <ul className="list-disc pl-5">
            {check.reasons.map((reason) => <li key={reason}>{reason}</li>)}
          </ul>
        )}
        <p>Kontrollera alltid förpackningen.</p>
      </div>
    );
  }
  // Ok: bara "inga träffar i produktdata", aldrig ett löfte om att produkten är säker
  if (hasPreferences) {
    return (
      <div className="flex flex-col gap-1">
        <p className="sk-pill sk-pill--ok self-start">Inga träffar i produktdata</p>
        <p className="sk-small">Kontrollera alltid förpackningen.</p>
      </div>
    );
  }
  return null;
}
