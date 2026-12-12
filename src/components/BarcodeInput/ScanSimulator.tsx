import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useLocation } from 'react-router-dom';
import { Button } from '../Button';

const KNOWN_CODES = ['3017620422003', '5449000000996'];
// Interna testnummer för uppslag som ska kunna gå vidare som okända.
const UNKNOWN_CODES = ['0200000000004', '0200000000011'];
const BATCH_CODES = Array.from({ length: 10 }, (_, index) => [
  KNOWN_CODES[index % KNOWN_CODES.length],
  UNKNOWN_CODES[index % UNKNOWN_CODES.length],
]).flat();

export function ScanSimulator() {
  const { search } = useLocation();
  const visible = import.meta.env.DEV || new URLSearchParams(search).get('scandev') === '1';

  return visible ? <SimulatorPanel /> : null;
}

function SimulatorPanel() {
  const [code, setCode] = useState(KNOWN_CODES[0]);
  const [running, setRunning] = useState(false);
  const timer = useRef<number | undefined>(undefined);
  const summaryRef = useRef<HTMLElement>(null);

  useEffect(() => () => window.clearTimeout(timer.current), []);

  function simulate(codes: string[]) {
    if (timer.current !== undefined) return;

    // Flytta fokus från kodfältet så att skannerlyssnaren tar emot tangenterna.
    summaryRef.current?.focus();
    const keys = codes.flatMap((barcode) => [...barcode, 'Enter']);
    let index = 0;
    setRunning(true);

    function sendNextKey() {
      const target = document.activeElement ?? document.body;
      target.dispatchEvent(new KeyboardEvent('keydown', {
        key: keys[index],
        bubbles: true,
        cancelable: true,
      }));
      index += 1;

      if (index < keys.length) {
        timer.current = window.setTimeout(sendNextKey, 10);
      } else {
        timer.current = undefined;
        setRunning(false);
      }
    }

    timer.current = window.setTimeout(sendNextKey, 10);
  }

  function submitCode(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    simulate([code]);
  }

  return (
    <details className="sk-card fixed bottom-24 right-4 z-30">
      <summary ref={summaryRef} className="cursor-pointer text-ink">Skannersimulator</summary>
      <form className="mt-3 flex flex-col gap-2" onSubmit={submitCode}>
        <label className="flex flex-col gap-1">
          Streckkod
          <span className="sk-input">
            <input
              value={code}
              onChange={(event) => setCode(event.target.value)}
              inputMode="numeric"
              pattern="[0-9]{8,14}"
              required
            />
          </span>
        </label>
        <div className="flex flex-wrap gap-2">
          <Button type="submit" disabled={running}>Skanna kod</Button>
          <Button variant="secondary" disabled={running} onClick={() => simulate(BATCH_CODES)}>20 i rad</Button>
        </div>
      </form>
    </details>
  );
}
