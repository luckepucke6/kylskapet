import { useEffect, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useNavigate } from 'react-router-dom';
import { Button } from '../../components/Button';
import { Icon } from '../../icons';
import { BackButton } from '../../components/BackButton/BackButton';
import { Skeleton } from '../../components/Skeleton/Skeleton';
import { useDelayedFlag } from '../../components/Skeleton/useDelayedFlag';
import { useHousehold } from '../auth/useHousehold';
import { fetchPlaces } from '../inventory/api';
import { ErrorMessage, InventoryFrame } from '../inventory/components/InventoryFrame';
import { useItems, useStaples } from '../inventory/hooks';
import { getLastReset, restoreInventoryReset } from '../inventory/resetApi';
import { ResetInventoryDialog } from './ResetInventoryDialog';
import { MAX_ITEMS_ERROR } from './api';
import { useSettings } from './hooks';
import { ShortcutSettings } from './ShortcutSettings';
import { EMPTY_SETTINGS, type HouseholdSettings } from './types';
import { keys } from '../../lib/queryKeys';
import { useRecipeMode, type RecipeMode } from '../../lib/recipeMode';
import { SegmentedControl } from '../../components/Choice';

const profileLists = [
  {
    key: 'allergies',
    label: 'Allergier',
    quickOptions: ['Laktos', 'Mjölk', 'Gluten', 'Ägg', 'Nötter', 'Jordnötter', 'Soja', 'Fisk', 'Skaldjur'],
  },
  {
    key: 'diets',
    label: 'Kost',
    quickOptions: ['Vegetarisk', 'Vegan', 'Pescetarisk'],
  },
  {
    key: 'dislikes',
    label: 'Ogillar',
    quickOptions: ['Koriander', 'Svamp', 'Oliver', 'Lök'],
  },
] as const;

const toolOptions = [
  'Spis', 'Ugn', 'Mikro', 'Airfryer', 'Stavmixer', 'Mixer', 'Matberedare', 'Köksmaskin', 'Elvisp', 'Riskokare',
  'Wok', 'Grill', 'Smörgåsgrill', 'Ångkokare', 'Slowcooker', 'Tryckkokare', 'Sous vide', 'Gjutjärnsgryta',
  'Våffeljärn', 'Brödrost', 'Minihackare', 'Mortel', 'Kaffekvarn', 'Pizzasten', 'Pastamaskin', 'Spiralizer',
  'Glassmaskin', 'Bakmaskin', 'Fritös', 'Rökugn', 'Stektermometer',
];

function SettingsList({
  label,
  values,
  quickOptions,
  hint,
  onChange,
}: {
  label: string;
  values: string[];
  quickOptions: string[];
  hint?: string;
  onChange: (values: string[]) => void;
}) {
  const [input, setInput] = useState('');
  const [limitError, setLimitError] = useState(false);

  function add(value: string) {
    const clean = value.trim().slice(0, 60).trim();
    if (!clean || values.some((item) => item.toLocaleLowerCase('sv') === clean.toLocaleLowerCase('sv'))) return;
    // Visa fel i stället för att tyst kapa listan
    if (values.length >= 30) {
      setLimitError(true);
      return;
    }
    setLimitError(false);
    onChange([...values, clean]);
    setInput('');
  }

  function remove(value: string) {
    setLimitError(false);
    onChange(values.filter((item) => item !== value));
  }

  return (
    <div className="flex flex-col gap-3">
      <h3 className="sk-title-3 m-0 text-ink">{label}</h3>
      {values.length > 0 && (
        <div className="sk-chips" role="group" aria-label={`${label}, valda`}>
          {values.map((value) => (
            <button
              key={value}
              type="button"
              className="sk-chip sk-chip--plain on"
              aria-label={`Ta bort ${value}`}
              onClick={() => remove(value)}
            >
              {value}
              <Icon name="close" size={16} />
            </button>
          ))}
        </div>
      )}
      {hint && <p className="m-0 text-sm text-ink-muted">{hint}</p>}
      {quickOptions.length > 0 && (
        <div className="flex flex-col gap-2">
          <p className="m-0 text-sm text-ink-muted">Snabbval</p>
          <div className="sk-chips sk-chips--scroll" role="group" aria-label={`Snabbval för ${label}`}>
            {quickOptions.map((option) => {
              // Redan valt värde: knappen är intryckt och ett nytt klick tar bort det
              const chosen = values.find((item) => item.toLocaleLowerCase('sv') === option.toLocaleLowerCase('sv'));
              return (
                <button
                  key={option}
                  type="button"
                  aria-pressed={chosen !== undefined}
                  className={`sk-chip sk-chip--plain${chosen !== undefined ? ' on' : ''}`}
                  onClick={() => (chosen !== undefined ? remove(chosen) : add(option))}
                >
                  {option}
                </button>
              );
            })}
          </div>
        </div>
      )}
      {limitError && <p role="alert" className="m-0 text-sm text-status-expired">{MAX_ITEMS_ERROR}</p>}
      <form
        className="flex gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          add(input);
        }}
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

export function SettingsPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { householdId, loading: householdLoading, error: householdError } = useHousehold();
  const { settings, loading, saving, error, ready, save } = useSettings(householdId);
  const { items, loading: itemsLoading, error: itemsError } = useItems(householdId);
  // Säkerhetskopian behöver alla platser, även tomma kryddplatser.
  const placesQuery = useQuery({
    queryKey: [...keys.places(householdId ?? ''), 'all'],
    queryFn: () => fetchPlaces(householdId!, { hideEmptySpice: false }),
    enabled: Boolean(householdId),
  });
  const { staples, loading: staplesLoading, error: staplesError } = useStaples(householdId);
  const lastResetQuery = useQuery({
    queryKey: ['inventory-reset', householdId ?? ''],
    queryFn: () => getLastReset(householdId!),
    enabled: Boolean(householdId),
    retry: false,
  });
  const showSkeletons = useDelayedFlag(householdLoading || loading);
  const [draft, setDraft] = useState<HouseholdSettings>(EMPTY_SETTINGS);
  const [savedMessage, setSavedMessage] = useState<string | null>(null);
  const [showAllTools, setShowAllTools] = useState(false);
  const [showResetDialog, setShowResetDialog] = useState(false);
  const [restoreBusy, setRestoreBusy] = useState(false);
  const [resetMessage, setResetMessage] = useState<string | null>(null);
  const [resetError, setResetError] = useState<string | null>(null);

  // Håll utkastet synkroniserat när inställningarna hämtas från hushållet.
  useEffect(() => {
    if (!loading) setDraft(settings);
  }, [loading, settings]);

  function updateList(key: keyof HouseholdSettings, values: string[]) {
    setDraft((current) => ({ ...current, [key]: values }));
    setSavedMessage(null);
  }

  async function saveDraft() {
    if (!ready) return;
    const success = await save(draft);
    setSavedMessage(success ? 'Inställningarna har sparats.' : null);
  }

  async function restoreLastReset() {
    if (!householdId || restoreBusy) return;
    setRestoreBusy(true);
    setResetError(null);
    setResetMessage(null);
    try {
      // Servern återställer från sin kopia och kontrollerar alla sparade plats-id:n.
      const result = await restoreInventoryReset(householdId, lastResetQuery.data?.created_at);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: keys.itemMemory(householdId) }),
        queryClient.invalidateQueries({ queryKey: keys.items(householdId) }),
        queryClient.invalidateQueries({ queryKey: keys.places(householdId) }),
        queryClient.invalidateQueries({ queryKey: ['inventory-reset', householdId] }),
      ]);
      setResetMessage(
        `${result.restored} varor återställdes${result.skipped ? `, ${result.skipped} kunde inte återställas` : ''}.`,
      );
    } catch (reason) {
      setResetError(reason instanceof Error ? reason.message : 'Återställningen misslyckades. Försök igen.');
    } finally {
      setRestoreBusy(false);
    }
  }

  return (
    <InventoryFrame back title="Inställningar" active="home">
      <BackButton />
      {householdError && <ErrorMessage>{householdError}</ErrorMessage>}
      {error && <ErrorMessage>{error}</ErrorMessage>}
      {(householdLoading || loading) && (
        <div className="flex flex-col gap-5" aria-busy="true">
          <section className="sk-card flex flex-col gap-5">
            <h2 className="sk-title-2">Profil</h2>
            {[0, 1, 2].map((index) => (
              <div key={index} className="flex flex-col gap-3">
                <Skeleton variant="line" width={100} height={18} visible={showSkeletons} />
                <div className="flex gap-2">
                  {[0, 1, 2].map((chip) => <Skeleton key={chip} width={72} height={42} className="rounded-pill" visible={showSkeletons} />)}
                </div>
              </div>
            ))}
          </section>
          <section className="sk-card flex flex-col gap-4">
            <h2 className="sk-title-2">Redskap hemma</h2>
            <Skeleton variant="line" width="55%" height={18} visible={showSkeletons} />
            <Skeleton width="100%" height={48} visible={showSkeletons} />
          </section>
        </div>
      )}
      {/* Misslyckad hämtning: visa inget formulär så att sparade allergier aldrig skrivs över med tomt */}
      {!householdLoading && !loading && !ready && (
        <ErrorMessage>Inställningarna kunde inte hämtas, så de går inte att ändra just nu. Ladda om sidan och försök igen.</ErrorMessage>
      )}
      {!householdLoading && !loading && ready && (
        <>
          <Button type="button" variant="soft" onClick={() => navigate('/', { state: { startGuide: true } })}>
            Visa guiden
          </Button>
          <section className="sk-card flex flex-col gap-5" aria-labelledby="settings-profile">
            <h2 className="sk-title-2" id="settings-profile">Profil</h2>
            {profileLists.map(({ key, label, quickOptions }) => (
              <div key={key} className="flex flex-col gap-2">
                <SettingsList
                  label={label}
                  values={draft[key]}
                  quickOptions={[...quickOptions]}
                  hint={key === 'allergies' ? 'Allergier är ett stöd, kontrollera alltid förpackningen.' : undefined}
                  onChange={(values) => updateList(key, values)}
                />
              </div>
            ))}
          </section>
          <section className="sk-card flex flex-col gap-4" aria-labelledby="settings-tools">
            <h2 className="sk-title-2" id="settings-tools">Redskap hemma</h2>
            <SettingsList
              label="Redskap"
              values={draft.tools}
              quickOptions={showAllTools ? toolOptions : toolOptions.slice(0, 10)}
              onChange={(values) => updateList('tools', values)}
            />
            <button
              type="button"
              className="self-start text-sm font-bold text-ink"
              aria-expanded={showAllTools}
              onClick={() => setShowAllTools((current) => !current)}
            >
              {showAllTools ? 'Visa färre' : 'Visa fler'}
            </button>
          </section>
          <Button type="button" disabled={saving || !householdId || !ready} onClick={() => void saveDraft()}>
            {saving ? 'Sparar…' : 'Spara inställningar'}
          </Button>
          {savedMessage && <p role="status" className="sk-pill sk-pill--ok self-start">{savedMessage}</p>}
        </>
      )}
      <RecipeModeSettings />
      <ShortcutSettings />
      <div className="flex flex-col gap-3">
        <Link className="sk-card flex items-center justify-between font-bold text-ink" to="/hushall">
          <span className="flex items-center gap-3"><Icon name="household" />Hushåll</span>
          <Icon name="chevron-right" />
        </Link>
        <Link className="sk-card flex items-center justify-between font-bold text-ink" to="/lager/utskrift">
          <span className="flex items-center gap-3"><Icon name="receipt" />Skriv ut lager</span>
          <Icon name="chevron-right" />
        </Link>
        <Link className="sk-card flex items-center justify-between font-bold text-ink" to="/installningar/anvandning">
          <span className="flex items-center gap-3"><Icon name="receipt" />Användning</span>
          <Icon name="chevron-right" />
        </Link>
      </div>
      <section className="sk-card flex flex-col gap-4" aria-labelledby="settings-reset-inventory">
        <h2 className="sk-title-2 m-0" id="settings-reset-inventory">Börja om med lagret</h2>
        {itemsLoading ? (
          <p className="m-0 text-ink-muted">Hämtar antal varor…</p>
        ) : itemsError ? (
          <p role="alert" className="m-0 text-sm text-status-expired">{itemsError}</p>
        ) : (
          <p className="m-0">
            Tar bort alla {items.length} varor i lagret. Produkter, platser, recept, matsedel och inköpslista ligger kvar.
          </p>
        )}
        {lastResetQuery.error && (
          <p role="alert" className="m-0 text-sm text-status-expired">
            {lastResetQuery.error instanceof Error
              ? lastResetQuery.error.message
              : 'Kunde inte hämta senaste nollställningen.'}
          </p>
        )}
        {resetError && <p role="alert" className="m-0 text-sm text-status-expired">{resetError}</p>}
        {resetMessage && <p role="status" className="sk-pill sk-pill--ok self-start">{resetMessage}</p>}
        <Button
          type="button"
          variant="secondary"
          className="min-h-12 self-start"
          disabled={
            !householdId ||
            itemsLoading ||
            Boolean(itemsError) ||
            placesQuery.isPending ||
            Boolean(placesQuery.error) ||
            staplesLoading ||
            Boolean(staplesError)
          }
          onClick={() => {
            setResetError(null);
            setResetMessage(null);
            setShowResetDialog(true);
          }}
        >
          Nollställ lagret…
        </Button>
        {lastResetQuery.data && (
          <Button
            type="button"
            variant="soft"
            className="min-h-12 h-auto justify-start whitespace-normal py-3 text-left"
            disabled={restoreBusy || !householdId}
            onClick={() => void restoreLastReset()}
          >
            {restoreBusy ? 'Återställer…' : `Ångra senaste nollställning (${lastResetQuery.data.item_count} varor, ${new Date(lastResetQuery.data.created_at).toLocaleDateString('sv-SE')})`}
          </Button>
        )}
      </section>
      {showResetDialog && householdId && (
        <ResetInventoryDialog
          householdId={householdId}
          items={items}
          places={placesQuery.data ?? []}
          staples={staples}
          onClose={() => {
            setShowResetDialog(false);
            void lastResetQuery.refetch();
          }}
        />
      )}
    </InventoryFrame>
  );
}

// Val av receptläge, sparas på den här enheten
export function RecipeModeSettings() {
  const [mode, setMode] = useRecipeMode();
  return (
    <section className="sk-card flex flex-col gap-3" aria-labelledby="settings-recipe-mode">
      <h2 className="sk-title-2" id="settings-recipe-mode">Receptläge</h2>
      <p className="sk-small m-0">
        Kopiera prompt ger en färdig text att klistra in i en annan chatt. Sparas på den här enheten.
      </p>
      <SegmentedControl<RecipeMode>
        label="Receptläge"
        value={mode}
        onChange={setMode}
        options={[
          { value: 'prompt', label: 'Kopiera prompt' },
          { value: 'ai', label: 'Vad kan jag laga?' },
        ]}
      />
    </section>
  );
}
