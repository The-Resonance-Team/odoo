// Port of `test_formula` of `account_tax_python/tests/test_taxes_computation.py:13`: the 11 computations of
// `assert_python_taxes_computation` (`round_per_line`, rounding 0.01, quantity 1). The final `_run_js_tests()`
// of the Odoo test (Odoo's JavaScript suite in a browser) is not ported (docs/DIFF.md).
import { describe, expect, test } from 'bun:test';

import { computeAll, type TaxMode } from '@odoo/pkg-tax';

import type { FormulaFieldMap } from '../formula';

const floats = (values: Record<string, number>): FormulaFieldMap =>
  Object.fromEntries(
    Object.entries(values).map(([name, value]) => [name, { type: 'float', value }]),
  );

interface Case {
  formula: string;
  priceUnit: number;
  expected: {
    totalIncluded: number;
    totalExcluded: number;
    taxes: [base: number, amount: number][];
  };
  product?: Record<string, number>;
  uom?: Record<string, number>;
  override?: TaxMode;
}

const MAX = 'max(quantity * price_unit * 0.21, quantity * 4.17)';
const cases: Case[] = [
  {
    formula: MAX,
    priceUnit: 130,
    expected: { totalIncluded: 157.3, totalExcluded: 130, taxes: [[130, 27.3]] },
  },
  {
    formula: MAX,
    priceUnit: 130,
    override: 'tax_included',
    expected: { totalIncluded: 130, totalExcluded: 102.7, taxes: [[102.7, 27.3]] },
  },
  {
    formula: 'product.volume * quantity * 0.35',
    priceUnit: 100,
    product: { volume: 100 },
    expected: { totalIncluded: 135, totalExcluded: 100, taxes: [[100, 35]] },
  },
  {
    formula: 'product["volume"] > 100 and 10 or 5',
    priceUnit: 100,
    product: { volume: 105 },
    expected: { totalIncluded: 110, totalExcluded: 100, taxes: [[100, 10]] },
  },
  {
    formula: "product['volume'] > 100 and 10 or 5",
    priceUnit: 100,
    product: { volume: 50 },
    expected: { totalIncluded: 105, totalExcluded: 100, taxes: [[100, 5]] },
  },
  {
    formula: 'product.volume > 100 and 5 or None',
    priceUnit: 100,
    product: { volume: 50 },
    expected: { totalIncluded: 100, totalExcluded: 100, taxes: [] },
  },
  {
    formula: '(product.volume or 5.0) and 0.0 or 10.0',
    priceUnit: 100,
    product: { volume: 0 },
    expected: { totalIncluded: 110, totalExcluded: 100, taxes: [[100, 10]] },
  },
  {
    formula: 'max(product.volume, 5.0) + 0.0 + -.0',
    priceUnit: 100,
    product: { volume: 0 },
    expected: { totalIncluded: 105, totalExcluded: 100, taxes: [[100, 5]] },
  },
  {
    formula: '(max(product.volume, 5.0) + base * 0.05) and None',
    priceUnit: 100,
    product: { volume: 0 },
    expected: { totalIncluded: 100, totalExcluded: 100, taxes: [] },
  },
  {
    formula:
      "min(max(price_unit, quantity), base) * 0.10 + (5 < product['volume'] < 10 and 1.0 or 0.0)",
    priceUnit: 20,
    product: { volume: 7 },
    expected: { totalIncluded: 23, totalExcluded: 20, taxes: [[20, 3]] },
  },
  {
    formula: 'uom.relative_factor',
    priceUnit: 100,
    uom: { relative_factor: 42 },
    expected: { totalIncluded: 142, totalExcluded: 100, taxes: [[100, 42]] },
  },
];

describe('test_formula (account_tax_python)', () => {
  cases.forEach((c, i) => {
    test(`${i + 1}: ${c.formula}`, () => {
      const result = computeAll({
        priceUnit: c.priceUnit,
        quantity: 1,
        roundingMethod: 'round_per_line',
        precisionRounding: 0.01,
        taxes: [
          {
            id: 1,
            sequence: 1,
            amount: 0,
            amountType: 'code',
            formula: c.formula,
            priceIncludeOverride: c.override ?? 'tax_excluded',
            includeBaseAmount: false,
          },
        ],
        ...(c.product ? { product: floats(c.product) } : {}),
        ...(c.uom ? { productUom: floats(c.uom) } : {}),
      });
      expect(result.totalIncluded).toBe(c.expected.totalIncluded);
      expect(result.totalExcluded).toBe(c.expected.totalExcluded);
      expect(result.taxesData.map((t) => [t.baseAmount, t.taxAmount])).toEqual(c.expected.taxes);
    });
  });
});
