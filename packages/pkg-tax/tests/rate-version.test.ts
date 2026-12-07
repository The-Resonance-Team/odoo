// ADR 0011 date-versioned tax rates: intentional new behavior in this rewrite,
// not Odoo parity (Odoo has a single rate per tax). Expected values here come
// from the ADR 0011 rules confirmed for Wave 0, not from Odoo.
import { describe, expect, test } from 'bun:test';

import {
  TaxRateVersionError,
  selectTaxRateVersion,
  type GroupTaxRateVersionInput,
  type LeafTaxRateVersionInput,
  type TaxRateVersionInput,
} from '@odoo/pkg-tax/rate-version';

const percent = (
  amount: number,
  effectiveFrom: string | null,
  effectiveTo: string | null,
): LeafTaxRateVersionInput => ({ amount, amountType: 'percent', effectiveFrom, effectiveTo });

const groupVersion = (
  amount: number,
  effectiveFrom: string | null,
  effectiveTo: string | null,
): GroupTaxRateVersionInput => ({
  amount,
  amountType: 'group',
  effectiveFrom,
  effectiveTo,
});

describe('selectTaxRateVersion', () => {
  test('an unbounded version covers every document date', () => {
    const versions = [percent(10, null, null)];
    expect(selectTaxRateVersion(versions, '1999-01-01').amount).toBe(10);
    expect(selectTaxRateVersion(versions, '2026-07-15').amount).toBe(10);
    expect(selectTaxRateVersion(versions, '2099-12-31').amount).toBe(10);
  });

  test('start and end are inclusive, so changeover days pick the new/old version exactly', () => {
    // ADR 0011 split example (Wave 0): one all-time 10% tax gains an 8%
    // version for 2026-07-01..2026-12-31, leaving 10% before and after.
    const versions = [
      percent(10, null, '2026-06-30'),
      percent(8, '2026-07-01', '2026-12-31'),
      percent(10, '2027-01-01', null),
    ];
    expect(selectTaxRateVersion(versions, '2026-06-30').amount).toBe(10);
    expect(selectTaxRateVersion(versions, '2026-07-01').amount).toBe(8);
    expect(selectTaxRateVersion(versions, '2026-12-31').amount).toBe(8);
    expect(selectTaxRateVersion(versions, '2027-01-01').amount).toBe(10);
    expect(selectTaxRateVersion(versions, '2026-06-29').amount).toBe(10);
    expect(selectTaxRateVersion(versions, '2026-08-15').amount).toBe(8);
  });

  test('a date in a gap errors instead of falling back to a nearest or current rate', () => {
    const versions = [percent(10, '2026-01-01', '2026-06-30'), percent(8, '2026-08-01', null)];
    expect(() => selectTaxRateVersion(versions, '2026-07-15')).toThrow(TaxRateVersionError);
    expect(() => selectTaxRateVersion(versions, '2026-07-15')).toThrow(
      /no tax rate version covers document date 2026-07-15/,
    );
    try {
      selectTaxRateVersion(versions, '2025-12-31');
      throw new Error('expected selectTaxRateVersion to throw');
    } catch (error) {
      expect(error).toBeInstanceOf(TaxRateVersionError);
      expect((error as TaxRateVersionError).code).toBe('no_version_for_date');
    }
  });

  test('empty versions error instead of selecting anything', () => {
    try {
      selectTaxRateVersion([], '2026-07-01');
      throw new Error('expected selectTaxRateVersion to throw');
    } catch (error) {
      expect(error).toBeInstanceOf(TaxRateVersionError);
      expect((error as TaxRateVersionError).code).toBe('no_versions');
    }
  });

  test('overlapping versions are ambiguous and error instead of silently picking one', () => {
    const versions = [percent(10, null, '2026-12-31'), percent(8, '2026-07-01', null)];
    try {
      selectTaxRateVersion(versions, '2026-08-01');
      throw new Error('expected selectTaxRateVersion to throw');
    } catch (error) {
      expect(error).toBeInstanceOf(TaxRateVersionError);
      expect((error as TaxRateVersionError).code).toBe('overlapping_versions');
    }
    // Overlap elsewhere in the set also errors: the whole list must be unambiguous.
    expect(() => selectTaxRateVersion(versions, '2027-06-01')).toThrow(TaxRateVersionError);
    // Two identical unbounded versions overlap everywhere.
    expect(() =>
      selectTaxRateVersion([percent(10, null, null), percent(10, null, null)], '2026-01-01'),
    ).toThrow(/overlap/);
  });

  test('an inverted version range errors', () => {
    expect(() =>
      selectTaxRateVersion([percent(10, '2026-12-31', '2026-01-01')], '2026-06-01'),
    ).toThrow(TaxRateVersionError);
  });

  test('malformed or impossible document dates error', () => {
    const versions = [percent(10, null, null)];
    for (const badDate of [
      '2026-02-30',
      '2026-02-29',
      '2026-13-01',
      '2026-00-10',
      '15/07/2026',
      '',
      '2026-07-01T00:00:00Z',
      '2026-7-1',
    ]) {
      expect(() => selectTaxRateVersion(versions, badDate)).toThrow(TaxRateVersionError);
    }
    expect(() => selectTaxRateVersion(versions, 20260701 as unknown as string)).toThrow(
      TaxRateVersionError,
    );
    // A real leap day is accepted.
    expect(selectTaxRateVersion(versions, '2024-02-29').amount).toBe(10);
  });

  test('malformed versions error: bad bounds, non-finite amount, unknown calculation type', () => {
    expect(() => selectTaxRateVersion([percent(10, '2026-02-30', null)], '2026-03-01')).toThrow(
      TaxRateVersionError,
    );
    expect(() => selectTaxRateVersion([percent(Number.NaN, null, null)], '2026-03-01')).toThrow(
      TaxRateVersionError,
    );
    expect(() => selectTaxRateVersion([percent(Infinity, null, null)], '2026-03-01')).toThrow(
      TaxRateVersionError,
    );
    expect(() =>
      selectTaxRateVersion(
        [
          {
            amount: 10,
            amountType: 'bogus',
            effectiveFrom: null,
            effectiveTo: null,
          } as unknown as TaxRateVersionInput,
        ],
        '2026-03-01',
      ),
    ).toThrow(TaxRateVersionError);
    expect(() =>
      selectTaxRateVersion([null as unknown as TaxRateVersionInput], '2026-03-01'),
    ).toThrow(TaxRateVersionError);
  });

  test('version order in the list does not matter', () => {
    const versions = [
      percent(10, '2027-01-01', null),
      percent(8, '2026-07-01', '2026-12-31'),
      percent(10, null, '2026-06-30'),
    ];
    expect(selectTaxRateVersion(versions, '2026-07-01').amount).toBe(8);
    expect(selectTaxRateVersion(versions, '2026-01-15').amount).toBe(10);
  });
  test('group version metadata is selectable and retains the stored amount', () => {
    const versions = [groupVersion(999, null, '2026-06-30'), groupVersion(0, '2026-07-01', null)];
    expect(selectTaxRateVersion(versions, '2026-06-30')).toEqual(
      groupVersion(999, null, '2026-06-30'),
    );
    expect(selectTaxRateVersion(versions, '2026-07-01')).toEqual(
      groupVersion(0, '2026-07-01', null),
    );
    expect(selectTaxRateVersion([groupVersion(0, null, null)], '1999-01-01').amountType).toBe(
      'group',
    );
  });

  test('mixed group and leaf versions of one tax select by date without overlap', () => {
    const versions: TaxRateVersionInput[] = [
      groupVersion(0, null, '2026-06-30'),
      percent(8, '2026-07-01', null),
    ];
    expect(selectTaxRateVersion(versions, '2026-06-30').amountType).toBe('group');
    expect(selectTaxRateVersion(versions, '2026-07-01').amountType).toBe('percent');
    // A shared boundary day across types still overlaps.
    expect(() =>
      selectTaxRateVersion(
        [groupVersion(0, null, '2026-06-30'), percent(8, '2026-06-30', null)],
        '2026-06-30',
      ),
    ).toThrow(TaxRateVersionError);
  });
});
