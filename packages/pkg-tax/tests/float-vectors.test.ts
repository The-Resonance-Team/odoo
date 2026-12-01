// Floating-point vectors: expected values come from running Odoo 20's float_round and the
// operation order of `_get_tax_details` / `compute_all` in Python (see
// fixtures/generate-float-vectors.py). Equality is bit-exact, including the sign of zero.
import { describe, expect, test } from 'bun:test';

import { computeAll, type TaxInput } from '@odoo/pkg-tax';

import vectors from './fixtures/float-vectors.json';

describe('float vectors from Odoo Python', () => {
  test('vector file is non-empty', () => {
    expect(vectors.length).toBeGreaterThan(40);
  });

  for (const v of vectors) {
    test(v.name, () => {
      const taxes: TaxInput[] = v.taxes.map((t) => ({
        ...t,
        amountType: 'percent',
        includeBaseAmount: false,
      }));
      const result = computeAll({
        roundingMethod: 'round_per_line',
        priceUnit: v.priceUnit,
        quantity: v.quantity,
        taxes,
        precisionRounding: v.precisionRounding,
        excludedTaxIds: v.excludedTaxIds,
      });
      expect(Object.is(result.totalExcluded, v.expected.totalExcluded)).toBe(true);
      expect(Object.is(result.totalIncluded, v.expected.totalIncluded)).toBe(true);
      expect(result.taxesData.length).toBe(v.expected.taxesData.length);
      result.taxesData.forEach((data, i) => {
        const want = v.expected.taxesData[i]!;
        expect(data.taxId).toBe(want.taxId);
        expect(Object.is(data.baseAmount, want.baseAmount)).toBe(true);
        expect(Object.is(data.taxAmount, want.taxAmount)).toBe(true);
      });
    });
  }
});

// Named pitfalls with their expected value spelled out, so a reader sees the point without the JSON.
describe('floating-point pitfalls', () => {
  const tax = (amount: number): TaxInput => ({
    id: 1,
    sequence: 1,
    amount,
    amountType: 'percent',
    includeBaseAmount: false,
  });

  test('1.005 rounds half up to 1.01 (toFixed and Math.round give 1.00)', () => {
    const r = computeAll({
      roundingMethod: 'round_per_line',
      priceUnit: 1.005,
      quantity: 1,
      taxes: [],
    });
    expect(r.totalExcluded).toBe(1.01);
  });

  test('2.675 rounds half up to 2.68 (toFixed gives 2.67)', () => {
    const r = computeAll({
      roundingMethod: 'round_per_line',
      priceUnit: 2.675,
      quantity: 1,
      taxes: [],
    });
    expect(r.totalExcluded).toBe(2.68);
  });

  test('0.1 + 0.2 as price stays on the cent grid', () => {
    const r = computeAll({
      roundingMethod: 'round_per_line',
      priceUnit: 0.1 + 0.2,
      quantity: 1,
      taxes: [tax(10)],
    });
    expect(r.totalExcluded).toBe(0.3);
    expect(r.totalIncluded).toBe(0.33);
  });

  test('a base that rounds to zero from below is not -0 as the total', () => {
    const r = computeAll({
      roundingMethod: 'round_per_line',
      priceUnit: -0.004,
      quantity: 1,
      taxes: [],
    });
    expect(Object.is(r.totalExcluded, 0)).toBe(true);
  });

  test('negative amounts round half away from zero', () => {
    const r = computeAll({
      roundingMethod: 'round_per_line',
      priceUnit: -2.675,
      quantity: 1,
      taxes: [],
    });
    expect(r.totalExcluded).toBe(-2.68);
  });
});
