import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Button } from '../../components/Button';
import { fetchStaples } from '../inventory/api';
import { isAvailable } from '../inventory/availability';
import type { Item } from '../inventory/types';
import { addShoppingItem, fetchShoppingItems } from './api';
import { shouldAskRestock } from './match';
import { keys } from '../../lib/queryKeys';

// Liten dialog: "X är slut – lägg på inköpslistan?" (Ja/Nej).
export function RestockPrompt({
  name,
  busy,
  onAnswer,
}: {
  name: string;
  busy: boolean;
  onAnswer: (yes: boolean) => void;
}) {
  const uid = useId();
  const titleId = `${uid}-title`;
  const descId = `${uid}-desc`;
  const sectionRef = useRef<HTMLElement | null>(null);

  // Flytta fokus till första knappen vid öppning och återställ det vid stängning.
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    sectionRef.current?.querySelector('button')?.focus();
    return () => previous?.focus?.();
  }, []);

  // Esc = Nej
  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key === 'Escape' && !busy) onAnswer(false);
    }
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [busy, onAnswer]);

  return (
    // Klick utanför rutan = Nej
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-ink/50 p-5"
      onClick={(event) => {
        if (event.target === event.currentTarget && !busy) onAnswer(false);
      }}
    >
      <section
        ref={sectionRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={descId}
        className="w-full max-w-md rounded-lg bg-bg p-5 shadow-card"
      >
        <h2 id={titleId} className="sk-title-2">{name} är slut</h2>
        <p id={descId}>Vill du lägga {name} på inköpslistan?</p>
        <div className="flex flex-wrap justify-end gap-3">
          <Button variant="secondary" onClick={() => onAnswer(false)} disabled={busy}>Nej</Button>
          <Button onClick={() => onAnswer(true)} disabled={busy}>{busy ? 'Lägger till…' : 'Ja'}</Button>
        </div>
      </section>
    </div>
  );
}

// Hook: hittar varor som blivit slut och frågar en i taget. askRestock resolvar när alla är besvarade.
export function useRestockPrompt(householdId: string | null) {
  const queryClient = useQueryClient();
  const [current, setCurrent] = useState<Item | null>(null);
  const [busy, setBusy] = useState(false);
  const resolver = useRef<((yes: boolean) => void) | null>(null);
  // Kö: samtidiga askRestock-anrop körs ett i taget så att resolvern inte skrivs över.
  const queue = useRef<Promise<void>>(Promise.resolve());
  const unmounted = useRef(false);

  // Vid unmount: besvara ett väntande löfte med Nej så att askRestock inte hänger.
  useEffect(() => {
    unmounted.current = false;
    return () => {
      unmounted.current = true;
      resolver.current?.(false);
      resolver.current = null;
    };
  }, []);

  // `before` = lager före, `after` = lager efter ändringen.
  const run = useCallback(async (before: Item[], after: Item[]) => {
    if (!householdId || unmounted.current) return;
    const afterById = new Map(after.map((item) => [item.id, item]));
    // Varor som gick från tillgängliga till slut.
    const removedItems = before
      .filter(isAvailable)
      .map((item) => afterById.get(item.id))
      .filter((item): item is Item => Boolean(item) && !isAvailable(item!));
    if (!removedItems.length) return;

    try {
      const [staples, shopping] = await Promise.all([
        queryClient.ensureQueryData({
          queryKey: keys.staples(householdId),
          queryFn: () => fetchStaples(householdId),
          revalidateIfStale: true,
        }),
        queryClient.ensureQueryData({
          queryKey: keys.shopping(householdId),
          queryFn: () => fetchShoppingItems(householdId),
          revalidateIfStale: true,
        }),
      ]);
      // Bara orockade rader räknas som redan på listan.
      const shoppingNames = shopping.filter(({ done }) => !done).map(({ name }) => name);
      // Fråga högst en gång per varunamn.
      const askedNames = new Set<string>();
      for (const removed of removedItems) {
        if (unmounted.current) break;
        const key = removed.name.trim().toLocaleLowerCase('sv');
        if (askedNames.has(key)) continue;
        askedNames.add(key);
        // Kolla igen mot listan så att vi inte frågar om dubbletter.
        if (!shouldAskRestock(removed, after, staples, shoppingNames)) continue;
        if (unmounted.current) break;
        const yes = await new Promise<boolean>((resolve) => {
          resolver.current = resolve;
          setCurrent(removed);
        });
        if (yes && !unmounted.current) {
          setBusy(true);
          try {
            await addShoppingItem(householdId, removed.name, { itemId: removed.id });
            void queryClient.invalidateQueries({ queryKey: keys.shopping(householdId) });
            shoppingNames.push(removed.name);
          } catch {
            // Fel för en vara ska inte stoppa frågorna för resten.
          } finally {
            setBusy(false);
          }
        }
        setCurrent(null);
      }
    } catch {
      // Frågan är ett extra stöd – fel här ska inte stoppa sparandet.
      setCurrent(null);
      setBusy(false);
    }
  }, [householdId, queryClient]);

  // Lägger anropet sist i kön; kön bryts aldrig av fel.
  const askRestock = useCallback((before: Item[], after: Item[]) => {
    const next = queue.current.then(() => run(before, after));
    queue.current = next.catch(() => undefined);
    return next;
  }, [run]);

  const answer = useCallback((yes: boolean) => {
    resolver.current?.(yes);
    resolver.current = null;
  }, []);

  const dialog = current
    ? <RestockPrompt name={current.name} busy={busy} onAnswer={answer} />
    : null;

  return { askRestock, dialog };
}
