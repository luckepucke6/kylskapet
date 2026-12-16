import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// Byggare som ser ut som supabase-kedjan och registrerar anropen.
const { from, selectSingle, updateSingle, insertSingle, update, insert } = vi.hoisted(() => {
  const selectSingle = vi.fn();
  const updateSingle = vi.fn();
  const insertSingle = vi.fn();
  const update = vi.fn();
  const insert = vi.fn();
  const from = vi.fn(() => ({
    select: () => ({ eq: () => ({ single: selectSingle }) }),
    update: (v: unknown) => {
      update(v);
      return { eq: () => ({ select: () => ({ single: updateSingle }) }) };
    },
    insert: (v: unknown) => {
      insert(v);
      return { select: () => ({ single: insertSingle }) };
    },
  }));
  return { from, selectSingle, updateSingle, insertSingle, update, insert };
});

vi.mock('../../lib/supabase', () => ({ supabase: { from } }));

import { addItem, updateItem } from './api';
import type { ItemInput } from './types';

const base = { household_id: 'h', place_id: 'p', name: 'Gryta', category: 'other', qty_type: 'level', level: 2 } as unknown as ItemInput;

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date('2026-12-12T11:00:00Z'));
  for (const m of [selectSingle, updateSingle, insertSingle, update, insert, from]) m.mockClear();
  insertSingle.mockResolvedValue({ data: { id: '1', name: 'Gryta' }, error: null });
  updateSingle.mockResolvedValue({ data: { id: '1', name: 'Gryta' }, error: null });
});
afterEach(() => vi.useRealTimers());

describe('is_cooked', () => {
  it('skickar is_cooked vidare vid insert och update utan tider', async () => {
    await addItem({ ...base, is_cooked: true });
    expect(insert).toHaveBeenCalledWith(expect.objectContaining({ is_cooked: true }));
    await updateItem('1', { is_cooked: true });
    expect(update).toHaveBeenCalledWith({ is_cooked: true });
  });
});

describe('addItem tidsvalidering', () => {
  it('sparar när alla tider är null', async () => {
    await expect(addItem({ ...base, cooked_at: null, chilled_at: null, reminder_on: null })).resolves.toBeTruthy();
    expect(insert).toHaveBeenCalledOnce();
  });

  it('sparar med okänd kyltid', async () => {
    await addItem({ ...base, cooked_at: '2026-12-12T08:00:00Z', chilled_at: null });
    expect(insert).toHaveBeenCalledOnce();
  });

  it('avvisar kyltid före tillagning utan att skriva till databasen', async () => {
    await expect(addItem({ ...base, cooked_at: '2026-12-12T08:00:00Z', chilled_at: '2026-12-12T07:00:00Z' })).rejects.toThrow(/Kyltiden/);
    expect(insert).not.toHaveBeenCalled();
  });

  it('avvisar tillagning i framtiden', async () => {
    await expect(addItem({ ...base, cooked_at: '2026-12-12T12:00:00Z' })).rejects.toThrow(/framtiden/);
    expect(insert).not.toHaveBeenCalled();
  });

  it('avvisar påminnelse före tillagningsdagen (svensk dag, sommartid)', async () => {
    vi.setSystemTime(new Date('2026-07-05T10:00:00Z'));
    await expect(addItem({ ...base, cooked_at: '2026-06-30T22:30:00Z', reminder_on: '2026-06-30' })).rejects.toThrow(/Påminnelsedagen/);
    await addItem({ ...base, cooked_at: '2026-06-30T22:30:00Z', reminder_on: '2026-07-01' });
    expect(insert).toHaveBeenCalledOnce();
  });

  it('vidarebefordrar databasens 22023-fel med dess meddelande', async () => {
    insertSingle.mockResolvedValue({ data: null, error: { code: '22023', message: 'Databasen säger nej' } });
    await expect(addItem(base)).rejects.toThrow(/^Databasen säger nej$/);
  });
});

describe('updateItem tidsvalidering', () => {
  it('hämtar inte sparade tider när ingen tid ändras', async () => {
    await updateItem('1', { name: 'Ny' });
    expect(selectSingle).not.toHaveBeenCalled();
    expect(update).toHaveBeenCalledWith({ name: 'Ny' });
  });

  it('validerar ändrad chilled_at mot sparad cooked_at', async () => {
    selectSingle.mockResolvedValue({ data: { cooked_at: '2026-12-12T08:00:00Z', chilled_at: null, reminder_on: null }, error: null });
    await expect(updateItem('1', { chilled_at: '2026-12-12T07:00:00Z' })).rejects.toThrow(/Kyltiden/);
    expect(update).not.toHaveBeenCalled();
    await updateItem('1', { chilled_at: '2026-12-12T09:00:00Z' });
    expect(update).toHaveBeenCalledOnce();
  });

  it('validerar ändrad reminder_on mot sparad cooked_at', async () => {
    selectSingle.mockResolvedValue({ data: { cooked_at: '2026-12-10T12:00:00Z', chilled_at: null, reminder_on: null }, error: null });
    await expect(updateItem('1', { reminder_on: '2026-12-09' })).rejects.toThrow(/Påminnelsedagen/);
  });

  it('hämtar inte sparade tider när alla tre skickas', async () => {
    await updateItem('1', { cooked_at: null, chilled_at: null, reminder_on: null });
    expect(selectSingle).not.toHaveBeenCalled();
    expect(update).toHaveBeenCalledOnce();
  });

  it('tillåter att rensa cooked_at även om sparad kyltid finns', async () => {
    selectSingle.mockResolvedValue({ data: { cooked_at: '2026-12-12T08:00:00Z', chilled_at: '2026-12-12T09:00:00Z', reminder_on: null }, error: null });
    await updateItem('1', { cooked_at: null });
    expect(update).toHaveBeenCalledOnce();
  });

  it('kastar när sparade tider inte kan hämtas', async () => {
    selectSingle.mockResolvedValue({ data: null, error: { message: 'x' } });
    await expect(updateItem('1', { chilled_at: '2026-12-12T09:00:00Z' })).rejects.toThrow(/hämta varans tider/);
    expect(update).not.toHaveBeenCalled();
  });
});
