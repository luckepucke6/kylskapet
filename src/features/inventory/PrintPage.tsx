import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { BackButton } from '../../components/BackButton/BackButton';
import { SegmentedControl } from '../../components/Choice';
import { Button } from '../../components/Button';
import { Skeleton } from '../../components/Skeleton/Skeleton';
import { useDelayedFlag } from '../../components/Skeleton/useDelayedFlag';
import { useHousehold } from '../auth/useHousehold';
import { keys } from '../../lib/queryKeys';
import { fetchPlaces } from './api';
import { ErrorMessage, InventoryFrame } from './components/InventoryFrame';
import { formatInventoryJson, formatInventoryText } from './exportInventory';
import { useItems, useStaples } from './hooks';

type ExportFormat = 'text' | 'json';

async function copyText(text: string): Promise<void> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return;
    }
  } catch {
    // Om Clipboard API inte fungerar försöker vi kopiera via ett dolt textfält.
  }

  const textarea = document.createElement('textarea');
  textarea.value = text;
  textarea.setAttribute('readonly', '');
  textarea.style.position = 'fixed';
  textarea.style.opacity = '0';
  document.body.appendChild(textarea);
  textarea.select();
  try {
    if (!document.execCommand('copy')) throw new Error('Kopieringen misslyckades.');
  } finally {
    textarea.remove();
  }
}

function dateStamp(): string {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${now.getFullYear()}-${month}-${day}`;
}

export function PrintPage() {
  const { householdId, loading: householdLoading, error: householdError } = useHousehold();
  const { items, loading: itemsLoading, error: itemsError } = useItems(householdId);
  // Använd en egen cachenyckel för hela listan, inklusive tomma kryddplatser.
  const placesQuery = useQuery({
    queryKey: [...keys.places(householdId ?? ''), 'all'],
    queryFn: () => fetchPlaces(householdId!, { hideEmptySpice: false }),
    enabled: Boolean(householdId),
  });
  const { staples, loading: staplesLoading, error: staplesError } = useStaples(householdId);
  const [format, setFormat] = useState<ExportFormat>('text');
  const [feedback, setFeedback] = useState('');
  const places = placesQuery.data ?? [];
  // Dölj tomma platser i förhandsvisningen, men behåll dem i filen och utskriften.
  const occupiedPlaceIds = new Set(items.map((item) => item.place_id));
  const visiblePlaces = places.filter((place) => occupiedPlaceIds.has(place.id));
  const formatInventory = format === 'text' ? formatInventoryText : formatInventoryJson;
  const now = new Date();
  const preview = formatInventory(visiblePlaces, items, staples, now);
  const exportContent = formatInventory(places, items, staples, now);
  const loading = householdLoading || itemsLoading || (Boolean(householdId) && placesQuery.isPending) || staplesLoading;
  const canExport = Boolean(householdId) && !loading && !householdError && !itemsError && !placesQuery.error && !staplesError;
  const showSkeleton = useDelayedFlag(loading);

  async function handleCopy() {
    setFeedback('');
    try {
      await copyText(exportContent);
      setFeedback('Kopierat!');
    } catch {
      setFeedback('Kunde inte kopiera texten.');
    }
  }

  function handleDownload() {
    const extension = format === 'text' ? 'txt' : 'json';
    const mimeType = format === 'text' ? 'text/plain;charset=utf-8' : 'application/json;charset=utf-8';
    const blob = new Blob([exportContent], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `lager-${dateStamp()}.${extension}`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 0);
  }

  return (
    <InventoryFrame
      title="Skriv ut lager"
      active="pantry"
      hero={(
        <header className="sk-form-head sk-item-head sk-page-head">
          <BackButton className="sk-back-button--inline" />
          <h1>Skriv ut lager</h1>
        </header>
      )}
    >
      {householdError && <ErrorMessage>{householdError}</ErrorMessage>}
      {itemsError && <ErrorMessage>{itemsError}</ErrorMessage>}
      {placesQuery.error && <ErrorMessage>{placesQuery.error.message}</ErrorMessage>}
      {staplesError && <ErrorMessage>{staplesError}</ErrorMessage>}
      <section className="sk-print flex flex-col gap-4">
        <SegmentedControl
          label="Format"
          value={format}
          onChange={(next) => {
            setFormat(next);
            setFeedback('');
          }}
          options={[
            { value: 'text', label: 'Text' },
            { value: 'json', label: 'JSON' },
          ]}
        />
        <pre className="inventory-print-preview sk-section min-h-48 whitespace-pre-wrap font-sans wrap-anywhere">
          {loading
            ? <Skeleton visible={showSkeleton} width="100%" height={192} className="block" />
            : preview}
        </pre>
        {canExport && <pre className="inventory-print-content" aria-hidden="true">{exportContent}</pre>}
        <div className="print-controls sk-section grid gap-3 sm:grid-cols-3">
          <Button variant="secondary" disabled={!canExport} onClick={() => void handleCopy()}>Kopiera</Button>
          <Button variant="secondary" disabled={!canExport} onClick={handleDownload}>Ladda ner</Button>
          <Button disabled={!canExport} onClick={() => window.print()}>Skriv ut</Button>
        </div>
        {feedback && <p role="status" className="sk-small m-0">{feedback}</p>}
      </section>
      <style>{`
        @media screen {
          .inventory-print-content { display: none; }
        }
        @media print {
          body * { visibility: hidden !important; }
          .inventory-print-content {
            visibility: visible !important;
            /* Statiskt flöde så att flersidiga utskrifter inte klipps */
            position: static;
            width: 100%;
            margin: 0;
            padding: 0;
            overflow: visible;
            color: #000;
            background: #fff;
            font: 10pt/1.4 var(--font-sans);
            overflow-wrap: anywhere;
            white-space: pre-wrap;
          }
          /* Ta bort sidans marginaler och kontroller vid utskrift. */
          main:has(.sk-print) {
            min-height: 0;
            max-width: none;
            padding: 0;
          }
          .sk-print { display: block; }
          .sk-page-head,
          .sk-nav,
          .sk-print > :not(.inventory-print-content) { display: none !important; }
        }
      `}</style>
    </InventoryFrame>
  );
}
