// ADR 0011 date-versioned tax rates: intentional new behavior in this rewrite,
// not Odoo parity (Odoo has a single rate per tax). Expected values here come
// from the ADR 0011 rules confirmed for Wave 0, not from Odoo.
import { describe, expect, test } from 'bun:test';

import {
  TaxRateVersionError,
  selectTaxForDate,
  selectTaxRateVersion,
  type LeafTaxRateVersionInput,
} from '@odoo/pkg-tax/rate-version';
import { computeAll, type TaxInput } from '@odoo/pkg-tax';

const percent = (
  amount: number,
  effectiveFrom: string | null,
  effectiveTo: string | null,
): LeafTaxRateVersionInput => ({ amount, amountType: 'percent', effectiveFrom, effectiveTo });

describe('selectTaxForDate', () => {
  const versions = [
    percent(10, null, '2026-06-30'),
    percent(8, '2026-07-01', '2026-12-31'),
    percent(10, '2027-01-01', null),
  ];
  const tax = (extra: Partial<TaxInput> = {}): TaxInput => ({
    id: 42,
    sequence: 3,
    amount: 10,
    amountType: 'percent',
    includeBaseAmount: true,
    ...extra,
  });

  test('keeps shared tax configuration and swaps only amount and calculation type', () => {
    const repartitionLines = [
      {
        id: 7,
        factorPercent: 100,
        repartitionType: 'tax' as const,
        documentType: 'invoice' as const,
      },
    ];
    const shared = tax({
      formula: 'price * 0.1',
      repartitionLines,
      priceIncludeOverride: 'tax_included',
    });
    const selected = selectTaxForDate(
      shared,
      [{ amount: 2.5, amountType: 'fixed', effectiveFrom: null, effectiveTo: null }],
      '2026-03-01',
    );
    expect(selected).toEqual({ ...shared, amount: 2.5, amountType: 'fixed' });
    expect(selected.repartitionLines).toBe(repartitionLines);
    // The shared tax itself is not mutated.
    expect([shared.amount, shared.amountType]).toEqual([10, 'percent']);
  });

  test('each tax keeps its own identity and versions', () => {
    const a = selectTaxForDate(tax({ id: 1 }), versions, '2026-08-01');
    const b = selectTaxForDate(tax({ id: 2 }), [percent(20, null, null)], '2026-08-01');
    expect([a.id, a.amount]).toEqual([1, 8]);
    expect([b.id, b.amount]).toEqual([2, 20]);
  });

  test('the selected tax computes through the existing computeAll entry point', () => {
    const on = (documentDate: string) =>
      computeAll({
        priceUnit: 100,
        quantity: 1,
        roundingMethod: 'round_per_line',
        taxes: [selectTaxForDate(tax(), versions, documentDate)],
      });
    expect([on('2026-06-30').taxesData[0]?.taxAmount, on('2026-06-30').totalIncluded]).toEqual([
      10, 110,
    ]);
    expect([on('2026-07-01').taxesData[0]?.taxAmount, on('2026-07-01').totalIncluded]).toEqual([
      8, 108,
    ]);
    expect([on('2027-01-01').taxesData[0]?.taxAmount, on('2027-01-01').totalIncluded]).toEqual([
      10, 110,
    ]);
  });

  test('an uncovered date errors through selectTaxForDate too', () => {
    expect(() =>
      selectTaxForDate(tax(), [percent(5, '2026-01-01', '2026-01-31')], '2026-02-01'),
    ).toThrow(/no tax rate version covers document date 2026-02-01/);
  });
});

describe('supported date domain', () => {
  const unbounded = [percent(10, null, null)];
  const code = (fn: () => unknown): string => {
    try {
      fn();
    } catch (error) {
      if (error instanceof TaxRateVersionError) return error.code;
      throw error;
    }
    return 'no error';
  };

  test('year 0000, BC years and five-digit years are invalid_date at this seam', () => {
    // PostgreSQL Gregorian dates have no year zero (PostgreSQL 19 docs), and
    // this YYYY-MM-DD contract covers AD years 0001..9999 only; null is the
    // only unbounded marker, never a literal minimum date.
    for (const badDate of [
      '0000-01-01',
      '0000-02-29',
      '0001-01-01 BC',
      '-0001-01-01',
      '10000-01-01',
    ]) {
      expect(code(() => selectTaxRateVersion(unbounded, badDate))).toBe('invalid_date');
    }
    expect(code(() => selectTaxRateVersion([percent(10, '0000-01-01', null)], '2026-01-01'))).toBe(
      'invalid_date',
    );
    expect(code(() => selectTaxRateVersion([percent(10, null, '0000-12-31')], '2026-01-01'))).toBe(
      'invalid_date',
    );
  });

  test('the first and last supported AD days are accepted', () => {
    expect(selectTaxRateVersion(unbounded, '0001-01-01').amount).toBe(10);
    expect(selectTaxRateVersion(unbounded, '0004-02-29').amount).toBe(10);
    expect(selectTaxRateVersion(unbounded, '9999-12-31').amount).toBe(10);
    expect(
      selectTaxRateVersion([percent(3, '0001-01-01', '0001-01-01')], '0001-01-01').amount,
    ).toBe(3);
  });
});

describe('calculation type changes keep shared-formula behavior', () => {
  const compute = (tax: TaxInput) =>
    computeAll({ priceUnit: 100, quantity: 1, roundingMethod: 'round_per_line', taxes: [tax] });
  const codeVersion = (
    amount: number,
    effectiveFrom: string | null,
    effectiveTo: string | null,
  ): LeafTaxRateVersionInput => ({ amount, amountType: 'code', effectiveFrom, effectiveTo });

  test('percent to code with no shared formula computes Odoo 0.0, with no new guard', () => {
    // Existing pkg-tax behavior: an absent or empty formula of a code tax is
    // Odoo's 0.0 (lib/types.ts, lib/formula/check.ts, formula-compute-all tests).
    // The version amount is inert for a code tax; the shared formula decides.
    const tax: TaxInput = {
      id: 42,
      sequence: 1,
      amount: 10,
      amountType: 'percent',
      includeBaseAmount: false,
    };
    const versions: LeafTaxRateVersionInput[] = [
      percent(10, null, '2026-06-30'),
      codeVersion(3, '2026-07-01', null),
    ];
    const june = selectTaxForDate(tax, versions, '2026-06-30');
    expect([june.amountType, compute(june).taxesData[0]?.taxAmount]).toEqual(['percent', 10]);
    const july = selectTaxForDate(tax, versions, '2026-07-01');
    expect([july.amountType, july.amount, july.formula]).toEqual(['code', 3, undefined]);
    expect([compute(july).taxesData[0]?.taxAmount, compute(july).totalIncluded]).toEqual([0, 100]);
  });

  test('percent to code with a shared formula uses that shared formula', () => {
    const tax: TaxInput = {
      id: 42,
      sequence: 1,
      amount: 10,
      amountType: 'percent',
      formula: 'base * 0.5',
      includeBaseAmount: false,
    };
    const selected = selectTaxForDate(tax, [codeVersion(3, null, null)], '2026-07-01');
    expect(selected.amountType).toBe('code');
    expect(compute(selected).taxesData[0]?.taxAmount).toBe(50);
  });

  test('code to percent keeps the shared formula on the tax and computes by percent amount', () => {
    const tax: TaxInput = {
      id: 42,
      sequence: 1,
      amount: 0,
      amountType: 'code',
      formula: 'base * 0.5',
      includeBaseAmount: false,
    };
    const versions: LeafTaxRateVersionInput[] = [
      codeVersion(0, null, '2026-06-30'),
      percent(20, '2026-07-01', null),
    ];
    const june = selectTaxForDate(tax, versions, '2026-06-30');
    expect([june.amountType, compute(june).taxesData[0]?.taxAmount]).toEqual(['code', 50]);
    const july = selectTaxForDate(tax, versions, '2026-07-01');
    expect([july.amountType, july.amount, july.formula]).toEqual(['percent', 20, 'base * 0.5']);
    expect([compute(july).taxesData[0]?.taxAmount, compute(july).totalIncluded]).toEqual([20, 120]);
  });
});
