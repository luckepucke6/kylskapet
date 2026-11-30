import { useState, type FormEvent } from 'react';
import { SignIn, UserPlus } from '@phosphor-icons/react';
import { supabase } from '../../lib/supabase';

/** Översätter Supabase-fel till svenska, helst via felkod. */
function swedishError(message: string, code?: string, status?: number): string {
  const m = message.toLowerCase();
  const c = code ?? '';
  if (c === 'invalid_credentials' || m.includes('invalid login')) return 'Fel e-post eller lösenord.';
  if (c === 'user_already_exists' || c === 'email_exists' || m.includes('already registered')) {
    return 'Det finns redan ett konto med den e-postadressen. Prova att logga in.';
  }
  if (c === 'weak_password' || (m.includes('password') && (m.includes('6') || m.includes('weak') || m.includes('short')))) {
    return 'Lösenordet är för svagt. Använd minst 6 tecken.';
  }
  if (c === 'email_not_confirmed' || m.includes('email not confirmed')) return 'Bekräfta din e-post först, kolla din inkorg.';
  if (c === 'validation_failed' || c === 'email_address_invalid' || m.includes('valid email') || m.includes('invalid email')) {
    return 'Ange en giltig e-postadress.';
  }
  if (c === 'signup_disabled') return 'Det går inte att skapa nya konton just nu.';
  if (c === 'over_request_rate_limit' || c === 'over_email_send_rate_limit' || status === 429) {
    return 'För många försök. Vänta en stund och försök igen.';
  }
  if (status !== undefined && status >= 500) return 'Servern har problem just nu. Försök igen om en stund.';
  if (m.includes('fetch') || m.includes('network')) return 'Ingen kontakt med servern. Kontrollera din uppkoppling.';
  return 'Något gick fel. Försök igen.';
}

export function LoginPage() {
  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  const isLogin = mode === 'login';
  const Icon = isLogin ? SignIn : UserPlus;

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setInfo(null);
    try {
      if (isLogin) {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) setError(swedishError(error.message, error.code, error.status));
      } else {
        const { data, error } = await supabase.auth.signUp({ email, password });
        if (error) setError(swedishError(error.message, error.code, error.status));
        else if (!data.session) setInfo('Konto skapat! Bekräfta din e-post och logga sedan in.');
      }
    } catch (err) {
      setError(swedishError(err instanceof Error ? err.message : ''));
    } finally {
      setBusy(false);
    }
  }

  const inputClass =
    'h-14 w-full rounded-md border border-border bg-surface px-4 text-ink placeholder:text-ink-muted';

  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-5 py-8">
      <form onSubmit={onSubmit} className="flex flex-col gap-4 rounded-lg bg-surface p-5 shadow-card">
        <h1 className="text-[length:var(--text-title-1-size)] leading-[var(--text-title-1-line)] font-extrabold tracking-[var(--text-title-1-tracking)] text-ink">
          {isLogin ? 'Logga in' : 'Skapa konto'}
        </h1>
        <input
          type="email"
          required
          autoComplete="email"
          placeholder="E-post"
          aria-label="E-post"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className={inputClass}
        />
        <input
          type="password"
          required
          minLength={6}
          autoComplete={isLogin ? 'current-password' : 'new-password'}
          placeholder="Lösenord"
          aria-label="Lösenord"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className={inputClass}
        />
        {error && (
          <p role="alert" className="text-status-expired">
            {error}
          </p>
        )}
        {info && <p className="text-ink-muted">{info}</p>}
        <button
          type="submit"
          disabled={busy}
          className="flex h-14 w-full items-center justify-center gap-2 rounded-pill bg-ink font-bold text-on-ink disabled:opacity-60"
        >
          <Icon weight="bold" size={22} />
          {busy ? 'Vänta…' : isLogin ? 'Logga in' : 'Skapa konto'}
        </button>
        <button
          type="button"
          onClick={() => {
            setMode(isLogin ? 'signup' : 'login');
            setError(null);
            setInfo(null);
          }}
          className="h-12 text-ink-muted underline"
        >
          {isLogin ? 'Ny här? Skapa konto' : 'Har du konto? Logga in'}
        </button>
      </form>
    </main>
  );
}
