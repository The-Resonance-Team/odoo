// Cases ported from odoo-old/addons/account/tests/test_taxes_computation.py (Odoo 20, 67611077d3ee).
// Tables keep Odoo's field names and shapes; `taxes_data` tuples are (base, tax_amount).
// Like `compare_taxes_computation_values`, every number is compared after `float_round` at 0.01.
//
// Ported (`round_per_line` sub-cases only): test_taxes_filtering (:49), test_taxes_ordering (:11),
//   test_random_case_1 to _9 (:66-:480) and test_fixed_tax_price_included_affect_base_on_0 (:530).
// Deferred, see docs/DIFF.md "Tax package groups and base propagation (#68, second slice)":
//   every `round_globally` sub-case and the special-mode symmetry checks, which Odoo runs only for
//   round_globally (#69, next slice).
//   test_random_case_10_reverse_charge (:496, #70); the l10n tests (:545-:1092, round_globally, #69);
//     test_adapt_price_unit_to_another_taxes (:1092, product and fiscal position, #71).
//   `_run_js_tests()`: the JS mirror is not executed.
import { describe, expect, test } from 'bun:test';

import { floatRound } from '@odoo/pkg-currency/float-round';
import { computeAll, type GroupTaxInput, type TaxInput } from '@odoo/pkg-tax';

interface OdooCase {
  name: string;
  // percent_tax / division_tax helpers: [id, amount, price_include_override]. Odoo gives every new tax a sequence of 1.
  taxes?: [id: number, amount: number, price_include_override?: 'tax_included'][];
  // Replaces `taxes` when the case needs sequences, include_base_amount, fixed taxes or groups.
  inputs?: readonly (TaxInput | GroupTaxInput)[];
  amount_type?: 'division';
  price_unit: number;
  quantity?: number;
  precision_rounding?: number;
  excluded_tax_ids?: number[];
  expected: {
    total_included: number;
    total_excluded: number;
    taxes_data: [base: number, tax_amount: number][];
  };
}

// percent_tax / division_tax / fixed_tax / group_of_taxes helpers: every new tax has sequence 1.
const leaf = (
  id: number,
  amountType: TaxInput['amountType'],
  amount: number,
  extra: Partial<TaxInput> = {},
): TaxInput => ({ id, sequence: 1, amount, amountType, includeBaseAmount: false, ...extra });
const INCLUDED = { priceIncludeOverride: 'tax_included' } as const;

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
  {
    name: 'test_random_case_1',
    taxes: [
      [1, 8.0, 'tax_included'],
      [2, 0.0, 'tax_included'],
    ],
    price_unit: 124.4,
    expected: {
      total_included: 124.4,
      total_excluded: 115.19,
      taxes_data: [
        [115.19, 9.21],
        [115.19, 0.0],
      ],
    },
  },
  ...[
    [5.0, 4.75, 0.25],
    [10.0, 9.5, 0.5],
    [50.0, 47.6, 2.4],
  ].map(([price, excluded, tax], i): OdooCase => ({
    name: `test_random_case_2 (per line ${i + 1})`,
    taxes: [[1, 5.0, 'tax_included']],
    price_unit: price!,
    precision_rounding: 0.05,
    expected: {
      total_included: price!,
      total_excluded: excluded!,
      taxes_data: [[excluded!, tax!]],
    },
  })),
  {
    name: 'test_random_case_3',
    taxes: [
      [1, 15.0],
      [2, 5.5, 'tax_included'],
    ],
    price_unit: 2300.0,
    expected: {
      total_included: 2627.01,
      total_excluded: 2180.09,
      taxes_data: [
        [2180.09, 327.01],
        [2180.09, 119.91],
      ],
    },
  },
  {
    name: 'test_random_case_4',
    taxes: [[1, 12.0, 'tax_included']],
    price_unit: 52.5,
    expected: { total_included: 52.5, total_excluded: 46.87, taxes_data: [[46.87, 5.63]] },
  },
  {
    name: 'test_random_case_5 (19% excluded, 22689)',
    taxes: [[1, 19.0]],
    price_unit: 22689.0,
    precision_rounding: 1.0,
    expected: { total_included: 27000.0, total_excluded: 22689.0, taxes_data: [[22689, 4311]] },
  },
  {
    name: 'test_random_case_5 (19% excluded, 9176)',
    taxes: [[1, 19.0]],
    price_unit: 9176.0,
    precision_rounding: 1.0,
    expected: { total_included: 10919.0, total_excluded: 9176.0, taxes_data: [[9176, 1743]] },
  },
  {
    name: 'test_random_case_5 (19% included, 27000)',
    taxes: [[1, 19.0, 'tax_included']],
    price_unit: 27000.0,
    precision_rounding: 1.0,
    expected: { total_included: 27000.0, total_excluded: 22689.0, taxes_data: [[22689.0, 4311.0]] },
  },
  {
    name: 'test_random_case_5 (19% included, 10920)',
    taxes: [[1, 19.0, 'tax_included']],
    price_unit: 10920.0,
    precision_rounding: 1.0,
    expected: { total_included: 10920.0, total_excluded: 9176.0, taxes_data: [[9176.0, 1744.0]] },
  },
  {
    name: 'test_random_case_6 (per line)',
    taxes: [[1, 20.0, 'tax_included']],
    price_unit: 399.999999,
    precision_rounding: 0.000001,
    expected: {
      total_included: 399.999999,
      total_excluded: 333.333332,
      // 399.999999 / 1.20 * 0.20 ~= 66.666667; 399.999999 - 66.666667 = 333.333332
      taxes_data: [[333.333332, 66.666667]],
    },
  },
  {
    name: 'test_random_case_7 (11.90)',
    taxes: [[1, 21.0, 'tax_included']],
    price_unit: 11.9,
    expected: { total_included: 11.9, total_excluded: 9.83, taxes_data: [[9.83, 2.07]] },
  },
  {
    name: 'test_random_case_7 (2.80)',
    taxes: [[1, 21.0, 'tax_included']],
    price_unit: 2.8,
    expected: { total_included: 2.8, total_excluded: 2.31, taxes_data: [[2.31, 0.49]] },
  },
  {
    name: 'test_random_case_7 (7.0, 6 decimals)',
    taxes: [[1, 21.0, 'tax_included']],
    price_unit: 7.0,
    precision_rounding: 0.000001,
    expected: {
      total_included: 7.0,
      total_excluded: 5.785124,
      taxes_data: [[5.785124, 1.214876]],
    },
  },
  {
    name: 'test_random_case_9',
    amount_type: 'division',
    taxes: [[1, 100.0, 'tax_included']],
    price_unit: 100.0,
    expected: { total_included: 100.0, total_excluded: 0.0, taxes_data: [[0.0, 100.0]] },
  },
  {
    name: 'test_taxes_ordering (group and division)',
    inputs: [
      {
        id: 4,
        sequence: 4,
        amountType: 'group',
        children: [
          leaf(2, 'fixed', 10.0, { sequence: 2 }),
          leaf(3, 'percent', 10.0, { sequence: 3 }),
        ],
      },
      leaf(1, 'division', 10.0),
    ],
    price_unit: 200.0,
    expected: {
      total_included: 252.22,
      total_excluded: 200.0,
      taxes_data: [
        [200.0, 22.22],
        [200.0, 10.0],
        [200.0, 20.0],
      ],
    },
  },
  {
    name: 'test_taxes_ordering (two groups, price included)',
    inputs: [
      {
        id: 3,
        sequence: 5,
        amountType: 'group',
        children: [leaf(1, 'percent', 0.0, INCLUDED)],
      },
      {
        id: 4,
        sequence: 6,
        amountType: 'group',
        children: [leaf(2, 'percent', 8.0, INCLUDED)],
      },
    ],
    price_unit: 124.4,
    expected: {
      total_included: 124.4,
      total_excluded: 115.19,
      taxes_data: [
        [115.19, 0.0],
        [115.19, 9.21],
      ],
    },
  },
  {
    name: 'test_random_case_8',
    inputs: [
      leaf(1, 'percent', -20.0),
      leaf(2, 'percent', 4.0, { includeBaseAmount: true }),
      leaf(3, 'percent', 22.0),
    ],
    price_unit: 50.0,
    expected: {
      total_included: 53.44,
      total_excluded: 50.0,
      taxes_data: [
        [50.0, -10.0],
        [50.0, 2.0],
        [52.0, 11.44],
      ],
    },
  },
  {
    name: 'test_fixed_tax_price_included_affect_base_on_0',
    inputs: [leaf(1, 'fixed', 0.05, { ...INCLUDED, includeBaseAmount: true })],
    price_unit: 0.0,
    expected: { total_included: 0.0, total_excluded: -0.05, taxes_data: [[-0.05, 0.05]] },
  },
];

describe('ported from account/tests/test_taxes_computation.py', () => {
  for (const c of cases) {
    test(c.name, () => {
      const result = computeAll({
        priceUnit: c.price_unit,
        quantity: c.quantity ?? 1,
        taxes:
          c.inputs ??
          (c.taxes ?? []).map(([id, amount, override]) =>
            leaf(id, c.amount_type ?? 'percent', amount, { priceIncludeOverride: override }),
          ),
        precisionRounding: c.precision_rounding,
        roundingMethod: 'round_per_line',
        excludedTaxIds: c.excluded_tax_ids,
      });
      const r = (value: number): number => floatRound(value, { precisionRounding: 0.01 });
      expect(r(result.totalIncluded)).toBe(r(c.expected.total_included));
      expect(r(result.totalExcluded)).toBe(r(c.expected.total_excluded));
      expect(result.taxesData.map((d) => [r(d.baseAmount), r(d.taxAmount)])).toEqual(
        c.expected.taxes_data.map(([base, taxAmount]) => [r(base), r(taxAmount)]),
      );
    });
  }
});
