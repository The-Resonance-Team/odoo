// Cases ported from odoo-old/addons/account/tests/test_taxes_computation.py (Odoo 20, 67611077d3ee).
// Tables keep Odoo's field names and shapes; `taxes_data` tuples are (base, tax_amount).
//
// Ported: test_taxes_filtering (:49).
// Deferred, see docs/DIFF.md "Tax package tracer":
//   test_taxes_ordering (:11) first case uses division, fixed and group taxes (#68); second case is
//     price included (#68).
//   test_random_case_1 (:66) is price included (#68) and also runs round_globally (#69).
import { describe, expect, test } from 'bun:test';

import { computeAll, type PercentTax } from '@odoo/pkg-tax';

interface OdooCase {
  name: string;
  // percent_tax(amount, sequence=...) helpers: [id, amount]. Odoo gives every new tax a sequence of 1.
  taxes: [id: number, amount: number][];
  price_unit: number;
  quantity?: number;
  precision_rounding?: number;
  rounding_method?: 'round_per_line';
  excluded_tax_ids?: number[];
  expected: {
    total_included: number;
    total_excluded: number;
    taxes_data: [base: number, tax_amount: number][];
  };
}

const percentTax = (id: number, amount: number): PercentTax => ({
  id,
  sequence: 1,
  amount,
  amountType: 'percent',
  priceInclude: false,
  includeBaseAmount: false,
});

const cases: OdooCase[] = [
  {
    name: 'test_taxes_filtering',
    taxes: [
      [1, 10.0],
      [2, 20.0],
    ],
    price_unit: 100.0,
    excluded_tax_ids: [2],
    expected: {
      total_included: 110.0,
      total_excluded: 100.0,
      taxes_data: [[100.0, 10.0]],
    },
  },
];

describe('ported from account/tests/test_taxes_computation.py', () => {
  for (const c of cases) {
    test(c.name, () => {
      const result = computeAll({
        priceUnit: c.price_unit,
        quantity: c.quantity ?? 1,
        taxes: c.taxes.map(([id, amount]) => percentTax(id, amount)),
        precisionRounding: c.precision_rounding,
        roundingMethod: c.rounding_method ?? 'round_per_line',
        excludedTaxIds: c.excluded_tax_ids,
      });
      expect(result.totalIncluded).toBe(c.expected.total_included);
      expect(result.totalExcluded).toBe(c.expected.total_excluded);
      expect(result.taxesData.map((d) => [d.baseAmount, d.taxAmount])).toEqual(
        c.expected.taxes_data,
      );
    });
  }
});
