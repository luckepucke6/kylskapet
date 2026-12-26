import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react';
import { Button } from '../../components/Button';
import { Stepper } from '../../components/Choice';
import { dateKindLabel, type Item } from '../inventory/types';
import type { PantryCandidate } from './pantryCandidates';
import { hasSufficientStock, mergeUsage, usageForItem, usageValue, type ItemUsage } from './usage';

interface CookUsageOption {
  key?: string;
  ingredientName?: string;
  amountNote: string;
  candidates: PantryCandidate[];
  requiresSelection?: boolean;
}

export interface CookConfirmDialogProps {
  titleId: string;
  initial: ItemUsage[];
  items: Item[];
  options?: Readonly<Record<string, CookUsageOption | readonly CookUsageOption[]>>;
  placeNames?: ReadonlyMap<string, string>;
  staleIds?: readonly string[];
  error?: string | null;
  busy: boolean;
  disabled?: boolean;
  onCancel: () => void;
  onConfirm: (usage: ItemUsage[]) => void | Promise<void>;
  dialogRef: RefObject<HTMLElement | null>;
}

interface UsageRow {
  key: string;
  ingredientName: string;
  hasOptions: boolean;
  selection: { entry: ItemUsage; item: Item; reviewed?: boolean } | null;
}

const touchTarget = 'min-h-14! min-w-12';
const numberFormat = new Intl.NumberFormat('sv-SE', { maximumFractionDigits: 12 });

function optionGroups(options: CookConfirmDialogProps['options']) {
  return Object.entries(options ?? {}).map(([id, value]) => {
    const group: readonly CookUsageOption[] = 'candidates' in value ? [value] : value;
    return [id, group.map((option, index) => ({ ...option, key: option.key ?? `${id}-${index}` }))] as const;
  });
}

function createRows(
  initial: ItemUsage[],
  items: Map<string, Item>,
  groups: ReturnType<typeof optionGroups>,
): UsageRow[] {
  const suggestedById = new Map(groups.map(([id, group]) => [
    id, group.filter(({ candidates: [first], requiresSelection }) => first && !first.needsReview && !requiresSelection),
  ]));
  const rows = initial.flatMap((entry, index) => {
    const item = items.get(entry.item_id);
    const option = suggestedById.get(entry.item_id)?.shift();
    return item ? [{
      key: option?.key ?? `initial-${index}`,
      ingredientName: option?.ingredientName ?? item.name,
      hasOptions: Boolean(option),
      selection: { entry, item },
    }] : [];
  });
  const unselectedRows = groups.flatMap(([, group]) => group.flatMap((option) => {
    const first = option.candidates[0];
    return option.requiresSelection || first?.needsReview ? [{
      key: option.key,
      ingredientName: option.ingredientName ?? first?.item.name ?? '',
      hasOptions: true,
      selection: null,
    }] : [];
  }));
  return [...rows, ...unselectedRows];
}

function needsQuantity(entry: ItemUsage): boolean {
  return usageValue(entry) === 0;
}

function amountUnit(item: Item): string {
  if (item.qty_type === 'level') return 'nivåsteg';
  if (item.qty_type === 'count') return 'st';
  return item.unit ?? '';
}

function stockDescription(item: Item): string {
  if (item.qty_type === 'level') return `Nivå ${item.level ?? 0} av 4`;
  const value = item.qty_type === 'count' ? item.count : item.amount;
  return `${numberFormat.format(value ?? 0)} ${amountUnit(item)}`.trim();
}

function packageDetails(item: Item, candidate?: PantryCandidate, placeNames?: ReadonlyMap<string, string>): string {
  const date = item.expires_on ? `${dateKindLabel(item.date_kind)} ${item.expires_on}` : 'Inget datum';
  return [placeNames?.get(item.place_id), date, candidate?.reason === date ? null : candidate?.reason]
    .filter(Boolean).join(' · ');
}

export function CookConfirmDialog({
  titleId,
  initial,
  items,
  options,
  placeNames,
  staleIds,
  error,
  busy,
  disabled = false,
  onCancel,
  onConfirm,
  dialogRef,
}: CookConfirmDialogProps) {
  const itemsById = new Map(items.map((item) => [item.id, item]));
  const groups = optionGroups(options);
  const optionsByKey = new Map(groups.flatMap(([, group]) => group.map((option) => [option.key, option] as const)));
  const [rows, setRows] = useState(() => createRows(initial, itemsById, groups));
  const [openKey, setOpenKey] = useState<string | null>(null);
  const [review, setReview] = useState<{ rowKey: string; item: Item } | null>(null);
  const confirming = useRef(false);
  const restoreSwapFocus = useRef<string | null>(null);
  const openCandidateCount = openKey === null ? 0 : optionsByKey.get(openKey)?.candidates.length ?? 0;
  const pickerKey = openCandidateCount >= 2 ? openKey : null;

  useLayoutEffect(() => {
    if (openKey !== null || restoreSwapFocus.current === null) return;
    const buttons = dialogRef.current?.querySelectorAll<HTMLButtonElement>('[data-swap-key]');
    Array.from(buttons ?? []).find((button) => button.dataset.swapKey === restoreSwapFocus.current)
      ?.focus({ preventScroll: true });
    restoreSwapFocus.current = null;
  }, [dialogRef, openKey, rows]);

  useEffect(() => {
    if (openKey === null || pickerKey !== null) return;
    // Stäng Byt när alternativen försvinner vid omläsning och behåll radens mängd.
    setOpenKey(null);
    setReview(null);
  }, [openKey, pickerKey]);

  useEffect(() => {
    if (!staleIds?.length) return;
    setRows((current) => current.map((row) => (
      row.selection && staleIds.includes(row.selection.item.id) ? { ...row, selection: null } : row
    )));
    setReview(null);
  }, [staleIds]);

  const displayedRows = rows.map((row) => {
    const option = optionsByKey.get(row.key);
    const candidates = option?.candidates ?? [];
    const selected = row.selection;
    const item = selected && itemsById.get(selected.item.id);
    const candidate = candidates.find(({ item: match }) => match.id === item?.id);
    // Vid en lagerändring måste den här raden väljas om även om id:t finns kvar.
    const selection = selected && item && item.updated_at === selected.item.updated_at
      && item.qty_type === selected.item.qty_type && item.unit === selected.item.unit
      && (!row.hasOptions || (candidate && (!candidate.needsReview || selected.reviewed)))
      ? selected : null;
    const removeName = selection?.item.name ?? row.ingredientName;
    return { ...row, selection, candidates, candidate, removeName, amountNote: option?.amountNote ?? '' };
  });
  const positiveUsage = displayedRows.flatMap(({ selection }) => (
    selection && usageValue(selection.entry) > 0 ? [selection.entry] : []
  ));
  // Behåll ingredienserna var för sig i dialogen, men kontrollera deras sammanlagda avdrag.
  let mergedUsage: ItemUsage[] = [];
  let usageError: string | null = null;
  try {
    mergedUsage = mergeUsage(positiveUsage);
  } catch {
    usageError = 'Samma förpackning har avdrag i olika enheter. Byt förpackning eller ta bort en av raderna.';
  }
  const insufficientIds = new Set(mergedUsage.filter((entry) => (
    !hasSufficientStock(itemsById.get(entry.item_id)!, entry)
  )).map(({ item_id }) => item_id));
  const needsCorrection = displayedRows.some(({ selection }) => (
    !selection || usageValue(selection.entry) < 0 || !Number.isFinite(usageValue(selection.entry))
    || needsQuantity(selection.entry)
  ));
  const cannotConfirm = busy || disabled || Boolean(usageError) || needsCorrection || insufficientIds.size > 0
    || mergedUsage.length === 0 || pickerKey !== null;

  function updateSelection(key: string, selection: UsageRow['selection']) {
    setRows((current) => current.map((row) => row.key === key ? { ...row, selection } : row));
  }

  function selectCandidate(
    key: string, candidate: PantryCandidate, amountNote: string, ingredientName: string, previous: UsageRow['selection'],
  ) {
    const item = itemsById.get(candidate.item.id);
    if (!item || item.updated_at !== candidate.item.updated_at) return;

    // Samma mängd kan användas direkt när enheten är densamma.
    const entry = previous && item.qty_type === previous.item.qty_type && item.unit === previous.item.unit
      ? { ...previous.entry, item_id: item.id }
      : usageForItem(item, amountNote, ingredientName);
    updateSelection(key, { item, entry, reviewed: candidate.needsReview });
    closePicker(key);
  }

  function closePicker(key: string) {
    restoreSwapFocus.current = key;
    setOpenKey(null);
    setReview(null);
  }

  async function confirm() {
    if (cannotConfirm || confirming.current) return;
    confirming.current = true;
    try {
      await onConfirm(mergedUsage);
    } finally {
      confirming.current = false;
    }
  }

  return (
    <div
      className="fixed inset-0 z-20 flex items-center justify-center bg-ink/50 p-5"
      onClick={(event) => {
        if (event.target === event.currentTarget && !busy && !confirming.current) onCancel();
      }}
    >
      <section
        ref={dialogRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="w-full max-w-md max-h-[85vh] overflow-y-auto rounded-lg bg-bg p-5 shadow-card"
        onKeyDown={(event) => {
          if (event.key !== 'Escape' || pickerKey === null) return;
          event.preventDefault();
          event.stopPropagation();
          closePicker(pickerKey);
        }}
      >
        <h2 id={titleId} className="sk-title-2">Bekräfta tillagning</h2>
        <p>Ändra mängden eller ta bort varor du inte använde.</p>
        {error && <p role="alert" className="rounded-lg bg-status-soon-bg p-3">{error}</p>}
        {usageError && <p role="alert" className="rounded-lg bg-status-soon-bg p-3">{usageError}</p>}
        <fieldset disabled={busy || disabled} className="m-0 min-w-0 border-0 p-0">
          <ul className="m-0 flex list-none flex-col gap-3 p-0">
            {displayedRows.map(({ key, ingredientName, selection, candidates, candidate, removeName, amountNote }, index) => {
              const item = selection?.item;
              const picking = !selection || pickerKey === key;
              const packageCount = candidates.length || (item ? 1 : 0);
              // Radnumret skiljer knapparna åt när namnen är likadana.
              const rowNumber = ` (rad ${index + 1})`;
              const swapLabel = displayedRows.some((row) => row.key !== key && row.ingredientName === ingredientName)
                ? `${ingredientName}${rowNumber}` : ingredientName;
              const removeLabel = displayedRows.some((row) => row.key !== key && row.removeName === removeName)
                ? `${removeName}${rowNumber}` : removeName;

              return (
                <li key={key} className="flex flex-col gap-2 rounded-lg border border-border bg-surface p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-medium">
                      {item?.name ?? ingredientName}
                      {packageCount > 0 && ` · ${packageCount} ${packageCount === 1 ? 'förpackning' : 'förpackningar'}`}
                    </span>
                    <div className="flex gap-2">
                      {selection && candidates.length >= 2 && (
                        <Button
                          variant="secondary"
                          className={touchTarget}
                          aria-label={`Byt förpackning för ${swapLabel}`}
                          aria-expanded={picking}
                          data-swap-key={key}
                          onClick={() => {
                            if (picking) closePicker(key);
                            else {
                              setReview(null);
                              setOpenKey(key);
                            }
                          }}
                        >
                          Byt
                        </Button>
                      )}
                      <Button
                        variant="secondary"
                        className={touchTarget}
                        aria-label={`Ta bort ${removeLabel}`}
                        onClick={() => {
                          setRows((current) => current.filter((row) => row.key !== key));
                          if (openKey === key) closePicker(key);
                        }}
                      >
                        Ta bort
                      </Button>
                    </div>
                  </div>
                  {selection && (
                    <>
                      <p className="sk-small m-0 text-ink-muted">{packageDetails(selection.item, candidate, placeNames)}</p>
                      <p className="sk-small m-0 text-ink-muted">Finns i lagret: {stockDescription(selection.item)}</p>
                      {!needsQuantity(selection.entry) && (
                        <p className="m-0 font-medium">
                          Avdrag: {numberFormat.format(usageValue(selection.entry))} {amountUnit(selection.item)}
                        </p>
                      )}
                      <div className="[&_button]:min-h-14! [&_button]:min-w-12! [&_input]:min-h-14! [&_input]:min-w-12!">
                        <Stepper
                          key={selection.item.id}
                          value={usageValue(selection.entry)}
                          onChange={(value) => {
                            const { entry } = selection;
                            const next = 'steps' in entry ? { ...entry, steps: value }
                              : 'count' in entry ? { ...entry, count: value }
                                : { ...entry, amount: value };
                            updateSelection(key, { ...selection, entry: next });
                          }}
                          min={0}
                          step={'amount' in selection.entry ? 10 : 1}
                          decimal={!('steps' in selection.entry)}
                          unit={amountUnit(selection.item)}
                          label={`Mängd ${selection.item.name}`}
                        />
                      </div>
                      {needsQuantity(selection.entry) && (
                        <p className="sk-small m-0" role="status">
                          Ange själv hur mycket du använde, eller ta bort raden.
                        </p>
                      )}
                      {insufficientIds.has(selection.item.id) && (
                        <p className="sk-small m-0" role="status">
                          Räcker inte, välj annan förpackning eller minska avdraget
                        </p>
                      )}
                    </>
                  )}
                  {picking && (
                    <div className="flex flex-col gap-2">
                      {candidates.length === 0 && <p className="sk-small m-0">Inga förpackningar kvar att välja.</p>}
                      {candidates.length > 0 && <p className="m-0 font-medium">Välj förpackning</p>}
                      {[false, true].map((needsReview) => {
                        const choices = candidates.filter((choice) => choice.needsReview === needsReview);
                        if (!choices.length) return null;
                        return (
                          <div key={String(needsReview)} className="flex flex-col gap-2">
                            {needsReview && <p className="sk-small m-0">Bäst före passerat, bedöm själv</p>}
                            {choices.map((choice) => (
                              <div key={choice.item.id} className="flex flex-col gap-2">
                                <Button
                                  variant="secondary"
                                  className={`${touchTarget} flex-col items-start! px-3! py-2 text-left`}
                                  onClick={() => {
                                    if (choice.needsReview) setReview({ rowKey: key, item: choice.item });
                                    else selectCandidate(key, choice, amountNote, ingredientName, selection);
                                  }}
                                >
                                  <span>{choice.item.name} · {stockDescription(choice.item)}</span>
                                  <span className="sk-small text-ink-muted">{packageDetails(choice.item, choice, placeNames)}</span>
                                </Button>
                                {needsReview && review?.rowKey === key && review.item.id === choice.item.id
                                  && review.item.updated_at === choice.item.updated_at && (
                                  <Button className={touchTarget} onClick={() => selectCandidate(key, choice, amountNote, ingredientName, selection)}>
                                    Jag har bedömt varan, välj förpackningen
                                  </Button>
                                )}
                              </div>
                            ))}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        </fieldset>
        {positiveUsage.length === 0 && <p>Inget dras från lagret.</p>}
        <div className="mt-4 flex flex-wrap justify-end gap-3">
          <Button
            variant="secondary"
            className={touchTarget}
            onClick={() => { if (!confirming.current) onCancel(); }}
            disabled={busy}
          >
            Avbryt
          </Button>
          <Button className={touchTarget} onClick={() => void confirm()} disabled={cannotConfirm}>
            {busy ? 'Uppdaterar lagret…' : 'Bekräfta'}
          </Button>
        </div>
      </section>
    </div>
  );
}
