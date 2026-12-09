import { useState } from 'react';
import { Button } from '../../components/Button';
import { Icon } from '../../icons';
import type { HouseholdSettings } from '../settings/types';
import { isAllergyLikeDiet, isDraftChanged, type ProfileDraft } from './profileOverride';

// Lista med chips och fritextfält (samma utseende som i Inställningar)
function ChipList({ label, values, onChange, locked = [] }: {
  label: string;
  values: string[];
  onChange: (values: string[]) => void;
  locked?: string[]; // visas som låsta, kan inte tas bort här
}) {
  const [input, setInput] = useState('');

  // Lägger till ett värde (trimmat, max 60 tecken, max 30 st, inga dubbletter)
  function add(value: string) {
    const clean = value.trim().slice(0, 60).trim();
    const lower = clean.toLocaleLowerCase('sv');
    if (!clean || values.length + locked.length >= 30) return;
    if ([...values, ...locked].some((v) => v.toLocaleLowerCase('sv') === lower)) return;
    onChange([...values, clean]);
    setInput('');
  }

  return (
    <div className="flex flex-col gap-2">
      <h4 className="m-0 font-bold text-ink">{label}</h4>
      {(locked.length > 0 || values.length > 0) && (
        <div className="sk-chips" role="group" aria-label={`${label}, valda`}>
          {locked.map((value) => (
            <span key={`l-${value}`} className="sk-chip sk-chip--plain on" aria-label={`${value}, låst`}>{value}</span>
          ))}
          {values.map((value) => (
            <button
              key={value}
              type="button"
              className="sk-chip sk-chip--plain on"
              aria-label={`Ta bort ${value}`}
              onClick={() => onChange(values.filter((v) => v !== value))}
            >
              {value}
              <Icon name="close" size={16} />
            </button>
          ))}
        </div>
      )}
      {locked.length > 0 && <p className="m-0 text-sm text-ink-muted">Ändras i Inställningar</p>}
      <form
        className="flex gap-2"
        onSubmit={(event) => { event.preventDefault(); add(input); }}
      >
        <input
          aria-label={`Lägg till ${label.toLocaleLowerCase('sv')}`}
          placeholder={`Lägg till ${label.toLocaleLowerCase('sv')}…`}
          maxLength={60}
          value={input}
          onChange={(event) => setInput(event.target.value)}
          className="min-h-12 min-w-0 flex-1 rounded-lg border border-border bg-surface px-4 text-ink"
        />
        <Button type="submit" variant="soft" disabled={!input.trim()}>
          <Icon name="plus" />
          Lägg till
        </Button>
      </form>
    </div>
  );
}

// Profilen som förval för en sökning. Ändringar är lokala och sparas inte.
export function ProfileOverrideEditor({ profile, draft, onChange, onReset }: {
  profile: HouseholdSettings;
  draft: ProfileDraft;
  onChange: (draft: ProfileDraft) => void;
  onReset: () => void;
}) {
  const lockedDiets = profile.diets.filter(isAllergyLikeDiet);
  return (
    <section aria-label="Din profil för den här sökningen" className="flex flex-col gap-4">
      <h3 className="sk-field-label m-0">Din profil för den här sökningen</h3>
      <p className="m-0 text-sm text-ink-muted">
        Ändringar gäller bara den här sökningen och sparas inte i Inställningar.
      </p>
      <ChipList label="Redskap" values={draft.tools} onChange={(tools) => onChange({ ...draft, tools })} />
      {/* Allergiliknande kost (t.ex. glutenfri) är låst och kan inte strykas */}
      <ChipList
        label="Kost"
        locked={lockedDiets}
        values={draft.diets.filter((d) => !lockedDiets.some((l) => l.toLocaleLowerCase('sv') === d.toLocaleLowerCase('sv')))}
        onChange={(diets) => onChange({ ...draft, diets: [...lockedDiets, ...diets] })}
      />
      <ChipList label="Ogillar" values={draft.dislikes} onChange={(dislikes) => onChange({ ...draft, dislikes })} />
      <ChipList
        label="Allergier"
        locked={profile.allergies}
        values={draft.allergiesAdd}
        onChange={(allergiesAdd) => onChange({ ...draft, allergiesAdd })}
      />
      {isDraftChanged(profile, draft) && (
        <Button type="button" variant="soft" onClick={onReset}>Återställ till profilen</Button>
      )}
    </section>
  );
}
