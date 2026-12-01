import { useState } from 'react';
import { BackButton } from '../../components/BackButton/BackButton';
import { SegmentedControl } from '../../components/Choice';
import { Button } from '../../components/Button';
import { Skeleton } from '../../components/Skeleton/Skeleton';
import { useDelayedFlag } from '../../components/Skeleton/useDelayedFlag';
import { useHousehold } from '../auth/useHousehold';
import { ErrorMessage, InventoryFrame } from './components/InventoryFrame';
import { formatInventoryJson, formatInventoryText } from './exportInventory';
import { useItems, usePlaces, useStaples } from './hooks';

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
  const { places, loading: placesLoading, error: placesError } = usePlaces(householdId);
  const { staples, loading: staplesLoading, error: staplesError } = useStaples(householdId);
  const [format, setFormat] = useState<ExportFormat>('text');
  const [feedback, setFeedback] = useState('');
  const preview = format === 'text'
    ? formatInventoryText(places, items, staples)
    : formatInventoryJson(places, items, staples);
  const loading = householdLoading || itemsLoading || placesLoading || staplesLoading;
  const showSkeleton = useDelayedFlag(loading);

  async function handleCopy() {
    setFeedback('');
    try {
      await copyText(preview);
      setFeedback('Kopierat!');
    } catch {
      setFeedback('Kunde inte kopiera texten.');
    }
  }

  function handleDownload() {
    const extension = format === 'text' ? 'txt' : 'json';
    const mimeType = format === 'text' ? 'text/plain;charset=utf-8' : 'application/json;charset=utf-8';
    const blob = new Blob([preview], { type: mimeType });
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
    <InventoryFrame back title="Skriv ut lager" active="pantry">
      <BackButton />
      {householdError && <ErrorMessage>{householdError}</ErrorMessage>}
      {itemsError && <ErrorMessage>{itemsError}</ErrorMessage>}
      {placesError && <ErrorMessage>{placesError}</ErrorMessage>}
      {staplesError && <ErrorMessage>{staplesError}</ErrorMessage>}
      <section className="sk-card flex flex-col gap-4">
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
        <pre className="inventory-print-preview m-0 min-h-48 overflow-x-auto whitespace-pre-wrap break-words font-mono text-sm">
          {loading
            ? <Skeleton visible={showSkeleton} width="100%" height={192} className="block" />
            : preview}
        </pre>
        <div className="print-controls flex flex-wrap gap-3">
          <Button variant="soft" onClick={() => void handleCopy()}>Kopiera</Button>
          <Button variant="soft" onClick={handleDownload}>Ladda ner</Button>
          <Button variant="soft" onClick={() => window.print()}>Skriv ut</Button>
        </div>
        {feedback && <p role="status" className="sk-small m-0">{feedback}</p>}
      </section>
      <style>{`
        @media print {
          body * { visibility: hidden !important; }
          .inventory-print-preview,
          .inventory-print-preview * { visibility: visible !important; }
          .inventory-print-preview {
            /* Statiskt flöde så att flersidiga utskrifter inte klipps */
            position: static;
            width: 100%;
            margin: 0;
            padding: 0;
            overflow: visible;
            color: #000;
            background: #fff;
            font: 10pt/1.4 monospace;
            white-space: pre-wrap;
          }
          .sk-nav,
          .print-controls { display: none !important; }
        }
      `}</style>
    </InventoryFrame>
  );
}
