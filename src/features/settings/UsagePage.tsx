import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { BackButton } from '../../components/BackButton/BackButton';
import { useHousehold } from '../auth/useHousehold';
import { ErrorMessage, InventoryFrame } from '../inventory/components/InventoryFrame';
import { fetchUsageEvents, summarizeUsage, type UsageRow } from './usage';

function Table({ title, rows, empty }: { title: string; rows: UsageRow[]; empty: string }) {
  return (
    <section className="sk-section flex flex-col gap-3">
      <h2 className="sk-title-2 m-0">{title}</h2>
      {rows.length === 0 ? <p className="sk-small m-0">{empty}</p> : (
        <table className="sk-usage">
          <thead>
            <tr className="sk-small"><th scope="col">Funktion</th><th scope="col">30 dagar</th><th scope="col">90 dagar</th></tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.key}><th scope="row" className="font-normal">{row.key}</th><td>{row.d30}</td><td>{row.d90}</td></tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}

export function UsagePage() {
  const { householdId, loading: householdLoading, error: householdError } = useHousehold();
  const { data, error, isLoading } = useQuery({
    queryKey: ['usage', householdId],
    queryFn: () => fetchUsageEvents(householdId!),
    enabled: Boolean(householdId),
  });
  const summary = useMemo(() => (data ? summarizeUsage(data) : null), [data]);

  return (
    <InventoryFrame
      title="Användning"
      active="home"
      hero={(
        <header className="sk-form-head sk-item-head sk-page-head">
          <BackButton className="sk-back-button--inline" />
          <h1>Användning</h1>
        </header>
      )}
    >
      {householdError && <ErrorMessage>{householdError}</ErrorMessage>}
      {error && <ErrorMessage>{error.message}</ErrorMessage>}
      {(householdLoading || isLoading) && <p className="sk-small" aria-busy="true">Hämtar användning…</p>}
      {summary && (
        <>
          <Table title="Sidor" rows={summary.pages} empty="Inga sidbesök än." />
          <Table title="Handlingar" rows={summary.actions} empty="Inga handlingar än." />
          <section className="sk-section flex flex-col gap-3">
            <h2 className="sk-title-2 m-0">Används inte</h2>
            <p className="sk-small m-0">Sidor utan besök på 60 dagar.</p>
            {summary.unusedPages.length === 0 ? <p className="m-0">Alla sidor har använts.</p> : (
              <ul className="list-disc pl-5">{summary.unusedPages.map((p) => <li key={p}>{p}</li>)}</ul>
            )}
          </section>
          <section className="sk-section flex flex-col gap-3">
            <h2 className="sk-title-2 m-0">Tas bort oftast</h2>
            {summary.topRemoved.length === 0 ? <p className="sk-small m-0">Inga borttagna varor än.</p> : (
              <ol className="list-decimal pl-5">{summary.topRemoved.map((r) => <li key={r.name}>{r.name} ({r.count})</li>)}</ol>
            )}
          </section>
        </>
      )}
    </InventoryFrame>
  );
}
