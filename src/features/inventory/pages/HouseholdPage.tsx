import { useState, type FormEvent } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { BackButton } from '../../../components/BackButton/BackButton';
import { Icon } from '../../../icons';
import { Button } from '../../../components/Button';
import { supabase } from '../../../lib/supabase';
import { resetHouseholdCache, useHousehold } from '../../auth/useHousehold';
import { useAuth } from '../../auth/AuthProvider';
import { keys } from '../../../lib/queryKeys';
import { ErrorMessage, InventoryFrame } from '../components/InventoryFrame';

function inviteError(reason: unknown): string {
  const text = reason && typeof reason === 'object' && 'message' in reason ? String((reason as { message: unknown }).message) : '';
  const code = reason && typeof reason === 'object' && 'code' in reason ? String((reason as { code: unknown }).code) : '';
  if (code === 'P0002' || text.includes('invalid or expired')) return 'Koden är fel, utgången eller redan använd.';
  if (code === 'P0003' || text.includes('not empty')) {
    return 'Ditt eget hushåll har varor, inköp, grundvaror, recept, kommande måltider eller fler medlemmar. Töm det först, annars skulle det raderas.';
  }
  if (code === '54000') return 'Du har för många aktiva koder. Vänta tills några gått ut eller använts.';
  return 'Något gick fel. Försök igen.';
}

export function HouseholdPage() {
  const queryClient = useQueryClient();
  const { session } = useAuth();
  const { householdId, error: householdError } = useHousehold();
  const [invite, setInvite] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [creating, setCreating] = useState(false);
  const [joinCode, setJoinCode] = useState('');
  const [joining, setJoining] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function createInvite() {
    setError(null);
    setCopied(false);
    setCreating(true);
    const { data, error: rpcError } = await supabase.rpc('create_invite');
    setCreating(false);
    if (rpcError) setError(inviteError(rpcError));
    else setInvite(data as string);
  }

  async function copy() {
    if (!invite) return;
    try {
      await navigator.clipboard.writeText(invite);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }

  async function join(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setJoining(true);
    const { error: rpcError } = await supabase.rpc('accept_invite', { invite_code: joinCode });
    setJoining(false);
    if (rpcError) {
      setError(inviteError(rpcError));
      return;
    }
    resetHouseholdCache();
    if (session?.user.id) {
      await queryClient.invalidateQueries({ queryKey: keys.household(session.user.id) });
    }
    window.location.assign(import.meta.env.BASE_URL);
  }

  return (
    <InventoryFrame
      title="Hushåll"
      active="home"
      hero={(
        <header className="sk-form-head sk-item-head sk-page-head">
          <BackButton className="sk-back-button--inline" />
          <h1>Hushåll</h1>
        </header>
      )}
    >
      {householdError && <ErrorMessage>{householdError}</ErrorMessage>}
      {error && <ErrorMessage>{error}</ErrorMessage>}
      <section className="sk-section flex flex-col gap-3">
        <h2 className="sk-title-2">Bjud in någon</h2>
        <p className="m-0 text-ink-muted">Skapa en kod och ge den till personen. Koden gäller i 7 dagar och kan användas en gång.</p>
        {invite && (
          <div className="flex flex-wrap items-center justify-between gap-3 border-y border-border py-2">
            <strong className="sk-title-1 tracking-widest!" aria-label="Inbjudningskod">{invite}</strong>
            <button type="button" onClick={() => void copy()} className="sk-round" aria-label="Kopiera kod">
              <Icon name="other" />
            </button>
          </div>
        )}
        {copied && <p role="status" className="sk-small self-start">Kopierad</p>}
        <Button variant="secondary" onClick={() => void createInvite()} disabled={creating || !householdId}>
          <Icon name="plus" />
          {creating ? 'Skapar…' : 'Skapa kod'}
        </Button>
      </section>
      <form className="sk-section flex flex-col gap-3" onSubmit={(event) => void join(event)}>
        <h2 className="sk-title-2">Gå med i ett hushåll</h2>
        <p className="m-0 text-ink-muted">
          Har du fått en kod? Skriv in den här. Ditt eget hushåll tas bort när du går med, så det måste vara tomt: inga varor, inköp, grundvaror, recept eller kommande måltider. Gamla måltider, allergier, inställningar och det appen minns om dina varor, även märkningen Basvara, följer inte med.
        </p>
        <input
          required
          aria-label="Kod"
          placeholder="Kod"
          maxLength={8}
          autoCapitalize="characters"
          value={joinCode}
          onChange={(event) => setJoinCode(event.target.value)}
          className="sk-add-form__input w-full flex-none"
        />
        <Button type="submit" disabled={joining}>{joining ? 'Går med…' : 'Gå med'}</Button>
      </form>
    </InventoryFrame>
  );
}
