// Regression tests for malformed external group children (runtime plain
// data beyond the TypeScript types): they must fail with the package typed
// TaxRateVersionError, never a raw TypeError from property access.
import { describe, expect, test } from 'bun:test';

import {
  TaxRateVersionError,
  selectGroupTaxForDate,
  type GroupTaxRateVersionInput,
  type LeafTaxRateVersionInput,
} from '@odoo/pkg-tax/rate-version';
import type { GroupTaxInput, TaxInput } from '@odoo/pkg-tax';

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

describe('malformed group children', () => {
  const groupWith = (children: unknown[]): GroupTaxInput =>
    ({ id: 9, sequence: 4, amountType: 'group', children }) as unknown as GroupTaxInput;
  const versionsById = () =>
    new Map<number, readonly LeafTaxRateVersionInput[]>([[1, [percent(8, null, null)]]]);
  const codeOf = (fn: () => unknown): string => {
    try {
      fn();
    } catch (error) {
      if (error instanceof TaxRateVersionError) return error.code;
      throw error;
    }
    return 'no error';
  };

  test('null and other non-object children throw a typed insufficient_tax_shape error, not a TypeError', () => {
    for (const badChild of [null, undefined, 42, 'tax']) {
      const supplied = groupWith([badChild]);
      expect(
        codeOf(() =>
          selectGroupTaxForDate(
            supplied,
            [groupVersion(0, null, null)],
            versionsById(),
            '2026-07-01',
          ),
        ),
      ).toBe('insufficient_tax_shape');
      expect(() =>
        selectGroupTaxForDate(
          supplied,
          [groupVersion(0, null, null)],
          versionsById(),
          '2026-07-01',
        ),
      ).toThrow(/group 9/);
      expect(() =>
        selectGroupTaxForDate(
          supplied,
          [groupVersion(0, null, null)],
          versionsById(),
          '2026-07-01',
        ),
      ).toThrow(/not a tax object/);
    }
  });

  test('a malformed child after a valid child still fails the whole call with its index', () => {
    const valid: TaxInput = {
      id: 1,
      sequence: 1,
      amount: 10,
      amountType: 'percent',
      includeBaseAmount: false,
    };
    const supplied = groupWith([valid, null]);
    expect(() =>
      selectGroupTaxForDate(supplied, [groupVersion(0, null, null)], versionsById(), '2026-07-01'),
    ).toThrow(/index 1/);
    expect(valid.amount).toBe(10);
  });
});
