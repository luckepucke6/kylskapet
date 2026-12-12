import { afterEach, describe, expect, it, vi } from 'vitest';
import { assessDate, nextStockholmMidnight } from './dateRules';

// Fast "nu": 12 dec 2026 kl 12 svensk tid (CET)
const NOW = new Date('2026-12-12T11:00:00Z');

afterEach(() => vi.useRealTimers());

describe('assessDate: sista förbrukningsdag', () => {
  it('varnar och tas med i Ät snart idag till dag 3', () => {
    for (const [date, days] of [['2026-12-12', 0], ['2026-12-15', 3]] as const) {
      const a = assessDate({ name: 'Skinka', dateKind: 'use_by', expiresOn: date, now: NOW });
      expect(a.level).toBe('warn');
      expect(a.daysLeft).toBe(days);
      expect(a.includeInEatSoon).toBe(true);
      expect(a.term).toBe('Sista förbrukningsdag');
    }
  });
  it('dag 4 är bara datum, ingen varning och inte Ät snart', () => {
    const a = assessDate({ dateKind: 'use_by', expiresOn: '2026-12-16', now: NOW });
    expect(a.level).not.toBe('warn');
    expect(a.includeInEatSoon).toBe(false);
  });
  it('efter datum: passerad, utesluten ur Ät snart och förslag', () => {
    const a = assessDate({ dateKind: 'use_by', expiresOn: '2026-12-11', now: NOW });
    expect(a.level).toBe('expired_use_by');
    expect(a.label).toBe('Sista förbrukningsdag passerad');
    expect(a.includeInEatSoon).toBe(false);
    expect(a.excludeFromSuggestions).toBe(true);
  });
  it('gäller även felaktig kategori (dry/mjöl) och plats', () => {
    const a = assessDate({ name: 'Havregryn', category: 'dry', placeKind: 'pantry', dateKind: 'use_by', expiresOn: '2026-12-01', now: NOW });
    expect(a.level).toBe('expired_use_by');
    expect(a.excludeFromSuggestions).toBe(true);
  });
  it('sista förbrukningsdag utan datum: kontrollera, utesluten', () => {
    const a = assessDate({ dateKind: 'use_by', expiresOn: null, now: NOW });
    expect(a.level).toBe('check');
    expect(a.label).toBe('Kontrollera märkningen');
    expect(a.excludeFromSuggestions).toBe(true);
  });
  it('ogiltigt datum behandlas som saknat', () => {
    const a = assessDate({ dateKind: 'use_by', expiresOn: '2026-02-31', now: NOW });
    expect(a.daysLeft).toBeNull();
    expect(a.level).toBe('check');
  });
});

describe('assessDate: rå kyckling i kyl med okänd märkning', () => {
  const base = { name: 'Kycklingfilé', category: 'meat', placeKind: 'fridge' as const, dateKind: null };
  it.each(['2026-12-13', '2026-12-10'])('kontrollera märkningen, ej förslag (%s)', (d) => {
    const a = assessDate({ ...base, expiresOn: d, now: NOW });
    expect(a.level).toBe('check');
    expect(a.label).toBe('Kontrollera märkningen');
    expect(a.excludeFromSuggestions).toBe(true);
    expect(a.includeInEatSoon).toBe(false);
  });
  it('även utan datum', () => {
    const a = assessDate({ ...base, expiresOn: null, now: NOW });
    expect(a.level).toBe('check');
    expect(a.excludeFromSuggestions).toBe(true);
  });
  it('storage som alias för plats', () => {
    const a = assessDate({ name: 'Kyckling', storage: 'fridge', expiresOn: '2026-12-13', now: NOW });
    expect(a.level).toBe('check');
  });
  it('kycklingbuljong är inte rå kyckling', () => {
    const a = assessDate({ name: 'Kycklingbuljong', category: 'dry', placeKind: 'pantry', dateKind: 'best_before', expiresOn: '2026-12-11', now: NOW });
    expect(a.level).toBe('quiet');
    expect(a.excludeFromSuggestions).toBe(false);
  });
  it('kycklingbuljong i kyl utan märkning blir inte rå-kyckling-spärr', () => {
    const a = assessDate({ name: 'Kycklingbuljong', placeKind: 'fridge', dateKind: null, expiresOn: '2026-12-13', now: NOW });
    expect(a.excludeFromSuggestions).toBe(false);
  });
  it('tillagad kyckling är inte rå', () => {
    const a = assessDate({ name: 'Grillad kyckling', placeKind: 'fridge', dateKind: null, expiresOn: '2026-12-13', now: NOW });
    expect(a.excludeFromSuggestions).toBe(false);
  });
});

describe('assessDate: kylmjölk och kylost med bäst före', () => {
  it.each(['Mjölk', 'Ost', 'Prästost'])('%s: lyfts idag till dag 3 och i Ät snart', (name) => {
    const a = assessDate({ name, category: 'dairy', placeKind: 'fridge', dateKind: 'best_before', expiresOn: '2026-12-14', now: NOW });
    expect(a.level).toBe('notice');
    expect(a.includeInEatSoon).toBe(true);
    expect(a.label).toBe('Bäst före om 2 dagar');
  });
  it('efter datum: notis med korrekt text, ej säkerhetsbedömning eller utesluten', () => {
    const a = assessDate({ name: 'Mjölk', placeKind: 'fridge', dateKind: 'best_before', expiresOn: '2026-12-11', now: NOW });
    expect(a.level).toBe('notice');
    expect(a.label).toBe('Bäst före igår');
    expect(a.includeInEatSoon).toBe(false);
    expect(a.excludeFromSuggestions).toBe(false);
  });
  it('mer än 3 dagar kvar: quiet', () => {
    const a = assessDate({ name: 'Ost', placeKind: 'fridge', dateKind: 'best_before', expiresOn: '2026-12-20', now: NOW });
    expect(a.level).toBe('quiet');
    expect(a.includeInEatSoon).toBe(false);
  });
  it('mjölkpulver är inte kylmjölk', () => {
    const a = assessDate({ name: 'Mjölkpulver', category: 'dry', placeKind: 'pantry', dateKind: 'best_before', expiresOn: '2026-12-11', now: NOW });
    expect(a.level).toBe('quiet');
    expect(a.includeInEatSoon).toBe(false);
  });
  it('mjölkpulver i kyl behandlas inte som kylmjölk', () => {
    const a = assessDate({ name: 'Mjölkpulver', placeKind: 'fridge', dateKind: 'best_before', expiresOn: '2026-12-13', now: NOW });
    expect(a.level).not.toBe('notice');
    expect(a.includeInEatSoon).toBe(false);
  });
});

describe('assessDate: torrvaror med bäst före', () => {
  it.each(['Vetemjöl', 'Havregryn'])('%s gårdagens datum: neutral, ingen Ät snart', (name) => {
    const a = assessDate({ name, category: 'dry', placeKind: 'pantry', dateKind: 'best_before', expiresOn: '2026-12-11', now: NOW });
    expect(a.level).toBe('quiet');
    expect(a.label).toBe('Bäst före igår');
    expect(a.includeInEatSoon).toBe(false);
    expect(a.excludeFromSuggestions).toBe(false);
  });
  it('quiet även idag till dag 3', () => {
    const a = assessDate({ name: 'Mjöl', placeKind: 'pantry', dateKind: 'best_before', expiresOn: '2026-12-13', now: NOW });
    expect(a.level).toBe('quiet');
    expect(a.includeInEatSoon).toBe(false);
  });
});

describe('assessDate: osäkra träffar och saknat datum', () => {
  it('okänd vara med bäst före: kontrollera märkningen', () => {
    const a = assessDate({ name: 'Mystisk burk', dateKind: 'best_before', expiresOn: '2026-12-13', now: NOW });
    expect(a.level).toBe('check');
    expect(a.label).toBe('Kontrollera märkningen');
  });
  it('okänd märkning på okänd vara: kontrollera', () => {
    const a = assessDate({ name: 'Sylt', dateKind: null, expiresOn: '2026-12-13', now: NOW });
    expect(a.level).toBe('check');
  });
  it('mjöl i kyl är inte torrvara-diskret', () => {
    const a = assessDate({ name: 'Mjöl', placeKind: 'fridge', dateKind: 'best_before', expiresOn: '2026-12-11', now: NOW });
    expect(a.level).toBe('check');
  });
  it('saknat datum utan use_by: none', () => {
    for (const expiresOn of [null, undefined, '']) {
      const a = assessDate({ name: 'Mjölk', placeKind: 'fridge', dateKind: 'best_before', expiresOn, now: NOW });
      expect(a.level).toBe('none');
      expect(a.daysLeft).toBeNull();
      expect(a.includeInEatSoon).toBe(false);
    }
  });
});

describe('assessDate: singular och kalenderdag', () => {
  it('"om 1 dag" i singular, "om 2 dagar" i plural', () => {
    expect(assessDate({ dateKind: 'use_by', expiresOn: '2026-12-13', now: NOW }).label).toBe('Sista förbrukningsdag om 1 dag');
    expect(assessDate({ dateKind: 'use_by', expiresOn: '2026-12-14', now: NOW }).label).toBe('Sista förbrukningsdag om 2 dagar');
  });
  it('idag och för flera dagar sedan', () => {
    expect(assessDate({ name: 'Mjölk', placeKind: 'fridge', dateKind: 'best_before', expiresOn: '2026-12-12', now: NOW }).label).toBe('Bäst före idag');
    expect(assessDate({ name: 'Mjölk', placeKind: 'fridge', dateKind: 'best_before', expiresOn: '2026-12-09', now: NOW }).label).toBe('Bäst före för 3 dagar sedan');
  });
  it('midnatt: 23:59 och 00:00 svensk tid ger olika dag (vinter)', () => {
    // 23:59 svensk tid = 22:59Z, 00:00 nästa dag = 23:00Z
    vi.setSystemTime(new Date('2026-12-12T22:59:00Z'));
    expect(assessDate({ dateKind: 'use_by', expiresOn: '2026-12-13' }).daysLeft).toBe(1);
    vi.setSystemTime(new Date('2026-12-12T23:00:00Z'));
    expect(assessDate({ dateKind: 'use_by', expiresOn: '2026-12-13' }).daysLeft).toBe(0);
  });
  it('midnatt sommartid (CEST, UTC+2)', () => {
    vi.setSystemTime(new Date('2026-07-01T21:59:00Z'));
    expect(assessDate({ dateKind: 'use_by', expiresOn: '2026-07-02' }).daysLeft).toBe(1);
    vi.setSystemTime(new Date('2026-07-01T22:00:00Z'));
    expect(assessDate({ dateKind: 'use_by', expiresOn: '2026-07-02' }).daysLeft).toBe(0);
  });
  it('UTC-datum skiljer sig från svenskt datum', () => {
    const a = assessDate({ dateKind: 'use_by', expiresOn: '2026-12-13', now: new Date('2026-12-12T23:30:00Z') });
    expect(a.daysLeft).toBe(0);
  });
  it('Date som expiresOn tolkas i svensk kalenderdag', () => {
    const a = assessDate({ dateKind: 'use_by', expiresOn: new Date('2026-12-12T23:30:00Z'), now: NOW });
    expect(a.daysLeft).toBe(1);
  });
});

describe('nextStockholmMidnight', () => {
  it('vinter: nästa midnatt = 23:00Z', () => {
    expect(nextStockholmMidnight(new Date('2026-12-12T11:00:00Z')).toISOString()).toBe('2026-12-12T23:00:00.000Z');
  });
  it('sommar: nästa midnatt = 22:00Z', () => {
    expect(nextStockholmMidnight(new Date('2026-07-01T10:00:00Z')).toISOString()).toBe('2026-07-01T22:00:00.000Z');
  });
  it('precis före och exakt vid midnatt', () => {
    expect(nextStockholmMidnight(new Date('2026-12-12T22:59:59Z')).toISOString()).toBe('2026-12-12T23:00:00.000Z');
    expect(nextStockholmMidnight(new Date('2026-12-12T23:00:00Z')).toISOString()).toBe('2026-12-13T23:00:00.000Z');
  });
  it('sommartidsbyte vår (29 mars 2026): dygnet är 23 h', () => {
    // Midnatt 29/3 = 28/3 23:00Z, midnatt 30/3 = 29/3 22:00Z (CEST)
    expect(nextStockholmMidnight(new Date('2026-03-29T10:00:00Z')).toISOString()).toBe('2026-03-29T22:00:00.000Z');
    expect(nextStockholmMidnight(new Date('2026-03-28T23:30:00Z')).toISOString()).toBe('2026-03-29T22:00:00.000Z');
  });
  it('sommartidsbyte höst (25 okt 2026): dygnet är 25 h', () => {
    // Midnatt 26/10 = 25/10 23:00Z (CET)
    expect(nextStockholmMidnight(new Date('2026-10-25T10:00:00Z')).toISOString()).toBe('2026-10-25T23:00:00.000Z');
    expect(nextStockholmMidnight(new Date('2026-10-24T22:30:00Z')).toISOString()).toBe('2026-10-25T23:00:00.000Z');
  });
  it('ogiltigt datum ger ogiltigt datum', () => {
    expect(Number.isNaN(nextStockholmMidnight(new Date(NaN)).getTime())).toBe(true);
  });
});
