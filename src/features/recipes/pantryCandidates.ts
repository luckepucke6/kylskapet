import { assessDate } from '../../lib/dateRules';
import { isAvailable } from '../inventory/availability';
import type { Item, PlaceKind, Staple } from '../inventory/types';
import { namesMatch, onlyStrings, type PantryItem } from '../shopping/match';

export interface PantryCandidate {
  item: Item;
  reason: string;
  dateStatus: 'upcoming' | 'undated' | 'expired_best_before';
  needsReview: boolean;
}

const dateOrder: Record<PantryCandidate['dateStatus'], number> = {
  upcoming: 0,
  undated: 1,
  expired_best_before: 2,
};

function formOf(name: string) {
  const words = name.normalize('NFC').toLocaleLowerCase('sv').match(/[\p{L}\p{N}]+/gu) ?? [];
  if (words.some((word) => /^(torkad|torkade|torrt|torr)$/u.test(word))) return 'dried';
  if (words.some((word) => /^(färsk|färska|färskt)$/u.test(word))) return 'fresh';
  if (words.some((word) => /^(fryst|frysta)$/u.test(word))) return 'frozen';
  return null;
}

function quantity(item: Item): number {
  if (item.qty_type === 'level') return item.level ?? 0;
  if (item.qty_type === 'count') return item.count ?? 0;
  return item.amount ?? 0;
}

function nameWords(name: string): string[] {
  return name.toLocaleLowerCase('sv')
    .normalize('NFD')
    .replace(/a\u030a/gu, 'å')
    .replace(/a\u0308/gu, 'ä')
    .replace(/o\u0308/gu, 'ö')
    .replace(/\p{M}/gu, '')
    .normalize('NFC')
    .match(/[\p{L}\p{N}]+/gu) ?? [];
}

const DESCRIPTIVE_WORDS = [
  /^(färsk|torr|fryst|röd|grön|gul|vit|svart|stor|ekologisk|grekisk|hel|halv)[at]?$/u,
  /^(torkad|hackad|finhackad|grovhackad|skivad|rostad|skalad|pressad|krossad|strimlad)[e]?$/u,
  /^(kokt|stekt|rökt|grillat|malt)[a]?$/u,
  /^(riven|rivet|rivna|malen|mald|malda|små|liten|litet|fint|grovt)$/u,
];

function compareIds(left: string, right: string): number {
  return left < right ? -1 : left > right ? 1 : 0;
}

export function pantryCandidates(
  ingredientName: string,
  items: PantryItem[],
  staples: Staple[],
  now: Date = new Date(),
  placeKinds?: ReadonlyMap<string, PlaceKind>,
): PantryCandidate[] {
  const ingredientForm = formOf(ingredientName);
  const ingredientWords = nameWords(ingredientName);
  // Form och tillagning beskriver varan, men får inte räcka som namnträff.
  const head = ingredientWords.find((word) => !DESCRIPTIVE_WORDS.some((pattern) => pattern.test(word)));
  if (!head || staples.some(({ name }) => namesMatch(head, name))) return [];

  const normalizedIngredient = ingredientWords.join(' ');
  const entries = items.filter(isAvailable).flatMap((item) => {
    const itemWords = nameWords(item.name);
    const nameMatch = namesMatch(head, item.name);
    const aliasMatch = onlyStrings(item.searchTerms ?? item.search_terms).some((term) => namesMatch(head, term));
    if (!nameMatch && !aliasMatch) return [];

    const itemForm = formOf(item.name);
    if (ingredientForm && itemForm && ingredientForm !== itemForm) return [];

    // assessDate jämför kalenderdagar i Stockholm.
    const { daysLeft, excludeFromSuggestions } = assessDate({
      name: item.name, category: item.category, expiresOn: item.expires_on,
      placeKind: placeKinds?.get(item.place_id), dateKind: item.date_kind, now,
    });
    if (excludeFromSuggestions) return [];

    let dateStatus: PantryCandidate['dateStatus'] = 'undated';
    let reason = 'Inget datum';
    if (daysLeft !== null && daysLeft < 0) {
      if (item.date_kind !== 'best_before') return [];
      dateStatus = 'expired_best_before';
      reason = 'Bäst före passerat, bedöm själv';
    } else if (daysLeft !== null) {
      dateStatus = 'upcoming';
      reason = item.date_kind === 'best_before' ? 'Närmast bäst före' : 'Närmast datum';
    }

    const candidate: PantryCandidate = {
      item, reason, dateStatus, needsReview: dateStatus === 'expired_best_before',
    };
    // Namnträffar väger tyngre än träffar via alternativa sökord.
    const matchRank = normalizedIngredient === itemWords.join(' ') ? 3
      : itemWords.includes(head) ? 2
        : nameMatch ? 1 : 0;
    return [{ candidate, daysLeft, matchRank, formUnconfirmed: Boolean(ingredientForm) !== Boolean(itemForm) }];
  });

  entries.sort((left, right) => (
    right.matchRank - left.matchRank
    || dateOrder[left.candidate.dateStatus] - dateOrder[right.candidate.dateStatus]
    || (left.candidate.dateStatus === 'upcoming' ? (left.daysLeft ?? 0) - (right.daysLeft ?? 0) : 0)
    || compareIds(left.candidate.item.id, right.candidate.item.id)
  ));

  // Jämför mängd bara vid samma matchkvalitet, datum och mängdenhet.
  const quantityGroups = new Map<string, number[]>();
  entries.forEach(({ candidate: { item, dateStatus }, daysLeft, matchRank }, index) => {
    if (item.qty_type === 'weight' && item.unit === null) return;
    const key = `${matchRank}:${dateStatus}:${daysLeft}:${item.qty_type}:${item.qty_type === 'weight' ? item.unit : ''}`;
    const group = quantityGroups.get(key);
    if (group) group.push(index);
    else quantityGroups.set(key, [index]);
  });
  for (const indices of quantityGroups.values()) {
    if (indices.length < 2) continue;
    const group = indices.map((index) => entries[index]).sort((left, right) => (
      quantity(left.candidate.item) - quantity(right.candidate.item)
      || compareIds(left.candidate.item.id, right.candidate.item.id)
    ));
    const first = group[0].candidate;
    if (!first.needsReview && quantity(first.item) < quantity(group[group.length - 1].candidate.item)) {
      first.reason = first.item.qty_type === 'count' ? 'Minst antal kvar' : 'Minst kvar';
    }
    indices.forEach((index, groupIndex) => { entries[index] = group[groupIndex]; });
  }

  return entries.map(({ candidate, formUnconfirmed }) => (
    formUnconfirmed ? { ...candidate, reason: `${candidate.reason} · Form ej bekräftad` } : candidate
  ));
}

export function summarizeCandidates(cands: PantryCandidate[]): string {
  const usable = cands.filter(({ dateStatus }) => dateStatus !== 'expired_best_before');
  if (!usable.length) return '';
  return `${usable[0].item.name} · ${usable.length} ${usable.length === 1 ? 'förpackning' : 'förpackningar'}`;
}
