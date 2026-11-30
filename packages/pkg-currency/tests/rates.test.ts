import { describe, expect, it } from 'bun:test';

import { convertUnrounded, selectRate } from '../index';

// Synthetic canonical identities. Generated BigInt ids are not Odoo int4 ids.
const AAA = 1n;
const BBB = 2n;
const CCC = 3n;
const ROOT = 10n;
const CHILD = 11n;
const DAY = '2026-06-15';

function row(currency: bigint, company: bigint | null, day: string, rate: number | null) {
  return { currency, company, day, rate };
}

describe('rate selection (oracle cases A-E, G)', () => {
  it('A: excludes a same-day rate from the before candidate', () => {
    const rows = [row(AAA, null, '2026-06-14', 2), row(AAA, null, DAY, 9)];
    expect(selectRate(rows, AAA, ROOT, DAY)).toEqual({
      rate: 2,
      day: '2026-06-14',
    });
  });

  it('A: uses a same-day rate only through the earliest fallback', () => {
    const rows = [row(AAA, null, DAY, 9)];
    expect(selectRate(rows, AAA, ROOT, DAY)).toEqual({ rate: 9, day: DAY });
  });

  it('B: a company row beats a newer global row', () => {
    const rows = [row(AAA, null, '2026-06-14', 2), row(AAA, ROOT, '2026-06-10', 3)];
    expect(selectRate(rows, AAA, ROOT, DAY)).toEqual({
      rate: 3,
      day: '2026-06-10',
    });
  });

  it('C: a child-company row is outside the root-company domain', () => {
    const rows = [row(AAA, null, '2026-06-14', 2), row(AAA, CHILD, '2026-06-14', 4)];
    expect(selectRate(rows, AAA, ROOT, DAY)).toEqual({
      rate: 2,
      day: '2026-06-14',
    });
  });

  it('C: a child-only rate falls back to 1.0 with no date', () => {
    const rows = [row(AAA, CHILD, '2026-06-14', 4)];
    expect(selectRate(rows, AAA, ROOT, DAY)).toEqual({ rate: 1, day: null });
  });

  it('D: uses the earliest rate when every rate is after the day', () => {
    const rows = [row(AAA, null, '2026-06-25', 7), row(AAA, null, '2026-06-20', 5)];
    expect(selectRate(rows, AAA, ROOT, DAY)).toEqual({
      rate: 5,
      day: '2026-06-20',
    });
  });

  it('D2: the earliest fallback prefers a company row', () => {
    const rows = [row(AAA, null, '2026-06-25', 4), row(AAA, ROOT, '2026-06-20', 3)];
    expect(selectRate(rows, AAA, ROOT, DAY)).toEqual({
      rate: 3,
      day: '2026-06-20',
    });
  });

  it('E: a missing rate yields 1.0 with no date', () => {
    const rows = [row(AAA, null, '2026-06-14', 2)];
    expect(selectRate(rows, CCC, ROOT, DAY)).toEqual({ rate: 1, day: null });
  });

  it('G: a null before-rate borrows the earliest value but keeps its date', () => {
    const rows = [row(AAA, null, '2026-06-14', null), row(AAA, null, '2026-06-01', 5)];
    expect(selectRate(rows, AAA, ROOT, DAY)).toEqual({
      rate: 5,
      day: '2026-06-14',
    });
  });

  it('G: a null-only rate yields 1.0 with the row date', () => {
    const rows = [row(AAA, null, '2026-06-14', null)];
    expect(selectRate(rows, AAA, ROOT, DAY)).toEqual({
      rate: 1,
      day: '2026-06-14',
    });
  });

  it('selects by bigint identity, including an id beyond the safe-integer range', () => {
    const large = 9007199254740993n;
    const rows = [row(large, null, '2026-06-14', 2), row(large + 1n, null, '2026-06-14', 9)];
    expect(selectRate(rows, large, ROOT, DAY)).toEqual({
      rate: 2,
      day: '2026-06-14',
    });
  });
});

describe('conversion (oracle case F)', () => {
  const rows = [row(AAA, null, '2026-06-14', 1), row(BBB, null, '2026-06-14', 2)];

  it('multiplies by to-rate over from-rate in both directions', () => {
    expect(convertUnrounded(100, AAA, BBB, rows, ROOT, DAY)).toBe(200);
    expect(convertUnrounded(100, BBB, AAA, rows, ROOT, DAY)).toBe(50);
  });

  it('uses the 1.0 fallback for a currency with no rows', () => {
    expect(convertUnrounded(100, CCC, BBB, rows, ROOT, DAY)).toBe(200);
    expect(convertUnrounded(100, BBB, CCC, rows, ROOT, DAY)).toBe(50);
  });

  it('short-circuits identical currencies and zero amounts', () => {
    expect(convertUnrounded(100, AAA, AAA, rows, ROOT, DAY)).toBe(100);
    expect(convertUnrounded(0, AAA, BBB, rows, ROOT, DAY)).toBe(0);
  });

  it('converts through distinct bigint identities', () => {
    const large = 9007199254740993n;
    const withLarge = [row(large, ROOT, '2026-06-14', 1), ...rows];
    expect(convertUnrounded(10, large, BBB, withLarge, ROOT, DAY)).toBe(20);
  });
});

describe('guards', () => {
  it('fails closed on duplicate currency/company/day rows', () => {
    const rows = [row(AAA, null, '2026-06-14', 2), row(AAA, null, '2026-06-14', 3)];
    expect(() => selectRate(rows, AAA, ROOT, DAY)).toThrow('duplicate rate');
  });

  it('fails closed on duplicate root-company rows for the same day', () => {
    const rows = [row(AAA, ROOT, '2026-06-14', 2), row(AAA, ROOT, '2026-06-14', 3)];
    expect(() => selectRate(rows, AAA, ROOT, DAY)).toThrow('duplicate rate');
  });
});
