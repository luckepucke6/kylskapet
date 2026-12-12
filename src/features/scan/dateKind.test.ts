// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';

const { rpc } = vi.hoisted(() => ({ rpc: vi.fn() }));
vi.mock('../../lib/supabase', () => ({ supabase: { rpc } }));

import { addScannedItems, scannedItemPayload, type ScannedItemInput } from './api';
import {
  isBatchEntryDetails, loadBatchQueue, reduceBatchQueue, saveBatchQueue,
  type BatchEntryDetails, type BatchQueueState, type BatchRow,
} from './batchQueue';
import { detailsSummary, expirySummary } from './scanDetails';

const barcode = '7312345678901';
const requestId = 'c88ed568-6ace-4d54-aa4e-4e295b88116c';
const base: BatchEntryDetails = {
  placeId: 'p1', category: 'dry', qtyType: 'count', count: 1,
  level: 4, amount: null, unit: null, expiresOn: '2026-12-20',
};
const item: ScannedItemInput = {
  householdId: 'hh-1', barcode, placeId: 'p1', name: 'Ris', category: 'dry', imageUrl: null,
  scans: 1, qtyType: 'count', count: 1, level: 4, amount: null, unit: null, expiresOn: '2026-12-20',
};

describe('datumtyp: nyttolast och summering', () => {
  beforeEach(() => rpc.mockReset().mockResolvedValue({ error: null }));

  it('skickar date_kind per rad så att samma kod och datum hålls isär', async () => {
    await addScannedItems([
      { ...item, dateKind: 'best_before' },
      { ...item, dateKind: 'use_by' },
      { ...item, dateKind: null },
    ], requestId);

    const sent = rpc.mock.calls[0][1].scanned_items as Array<Record<string, unknown>>;
    expect(sent.map((row) => row.date_kind)).toEqual(['best_before', 'use_by', null]);
    expect(sent.every((row) => row.expires_on === '2026-12-20' && row.barcode === barcode)).toBe(true);
  });

  it('utelämnar date_kind för gamla försök utan märkning', () => {
    expect(scannedItemPayload(item, requestId)).not.toHaveProperty('date_kind');
  });

  it('summeringen använder rätt märkning, och Datum när den är okänd', () => {
    const date = new Date('2026-12-20T00:00:00').toLocaleDateString('sv-SE', { day: 'numeric', month: 'short' });
    expect(expirySummary({ ...base, dateKind: 'best_before' })).toBe(` · Bäst före ${date}`);
    expect(expirySummary({ ...base, dateKind: 'use_by' })).toBe(` · Sista förbrukningsdag ${date}`);
    expect(expirySummary({ ...base, dateKind: null })).toBe(` · Datum ${date}`);
    expect(expirySummary(base)).toBe(` · Datum ${date}`);
    expect(expirySummary({ ...base, expiresOn: null, dateKind: null })).toBe('');
    expect(detailsSummary({ ...base, dateKind: 'use_by' }, [])).toContain('Sista förbrukningsdag');
  });
});

describe('datumtyp: kö', () => {
  const key = 'skafferi-scan-batch:hh-1';
  const row = (id: string, details: BatchEntryDetails): BatchRow => ({ id, barcode, count: 1, quick: 'done', details });
  beforeEach(() => window.localStorage.clear());

  it('bevarar olika märkning för samma kod och datum genom spara och läsa', () => {
    const state: BatchQueueState = {
      rows: [row('a', { ...base, dateKind: 'best_before' }), row('b', { ...base, dateKind: 'use_by' }), row('c', { ...base, dateKind: null })],
      lookups: {},
    };
    expect(saveBatchQueue('hh-1', state)).toBeNull();
    const loaded = loadBatchQueue('hh-1');
    expect(loaded.error).toBeNull();
    expect(loaded.state.rows.map((r) => r.details?.dateKind)).toEqual(['best_before', 'use_by', null]);
  });

  it('läser in en gammal kö utan dateKind som okänd och kan spara den igen', () => {
    const old = { version: 2, rows: [row('a', base)], lookups: {} };
    window.localStorage.setItem(key, JSON.stringify(old));
    const loaded = loadBatchQueue('hh-1');
    expect(loaded.error).toBeNull();
    expect(loaded.state.rows[0].details?.dateKind ?? null).toBeNull();
    expect(saveBatchQueue('hh-1', loaded.state)).toBeNull();
    expect(loadBatchQueue('hh-1').state.rows[0].details).toMatchObject({ expiresOn: '2026-12-20' });
  });

  it('avvisar ogiltig märkning och märkning utan datum', () => {
    expect(isBatchEntryDetails({ ...base, dateKind: 'use_by' })).toBe(true);
    expect(isBatchEntryDetails({ ...base, dateKind: null })).toBe(true);
    expect(isBatchEntryDetails(base)).toBe(true);
    expect(isBatchEntryDetails({ ...base, dateKind: 'bogus' })).toBe(false);
    expect(isBatchEntryDetails({ ...base, expiresOn: null, dateKind: 'use_by' })).toBe(false);
  });

  it('avvisar felaktigt datum', () => {
    expect(isBatchEntryDetails({ ...base, expiresOn: '2026-02-31', dateKind: 'use_by' })).toBe(false);
    expect(isBatchEntryDetails({ ...base, expiresOn: 'imorgon' })).toBe(false);
  });

  it('läser inte in en ogiltig märkning från lagrad kö', () => {
    window.localStorage.setItem(key, JSON.stringify({ version: 2, rows: [row('a', { ...base, dateKind: 'bogus' as never })], lookups: {} }));
    const loaded = loadBatchQueue('hh-1');
    const kinds = loaded.state.rows.map((r) => r.details?.dateKind);
    expect(kinds).not.toContain('bogus');
  });

  it('hoppa över datum rensar märkningen men datumval behåller den', () => {
    const state: BatchQueueState = { rows: [{ ...row('a', { ...base, dateKind: 'use_by' }), quick: 'expiry' }], lookups: {} };
    const dated = reduceBatchQueue(state, { type: 'quickExpiry', id: 'a', date: '2026-12-21' });
    expect(dated.rows[0].details).toMatchObject({ expiresOn: '2026-12-21', dateKind: 'use_by' });
    const skipped = reduceBatchQueue(state, { type: 'quickSkipExpiry', id: 'a' });
    expect(skipped.rows[0].details).toMatchObject({ expiresOn: null, dateKind: null });
  });
});
