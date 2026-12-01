// Data of the `round_globally` sub-cases of odoo-old/addons/account/tests/test_taxes_computation.py
// (Odoo 20, 67611077d3ee), test_division_taxes_for_l10n_br (:783) and test_fixed_taxes_for_l10n_be (:831). Taxes are snapshots taken when the test calls `assert_taxes_computation`
// (the l10n tests mutate their taxes between calls; `test_division_taxes_for_l10n_br` sets
// `price_include_override` on the whole recordset before its second call). Tuples are (base_amount, tax_amount).
import { leaf, type RoundGloballyCase } from './odoo-ported-round-globally-case';

export const l10nBeBrCases: RoundGloballyCase[] = [
  {
    name: 'test_division_taxes_for_l10n_br (round globally 1)',
    taxes: [
      leaf(1, 'division', 5.0),
      leaf(2, 'division', 3.0),
      leaf(3, 'division', 0.65),
      leaf(4, 'division', 9.0),
      leaf(5, 'division', 15.0),
    ],
    priceUnit: 32.33,
    expected: {
      totalIncluded: 48.00297,
      totalExcluded: 32.33,
      taxesData: [
        [32.33, 2.400148],
        [32.33, 1.440089],
        [32.33, 0.312019],
        [32.33, 4.320267],
        [32.33, 7.200445],
      ],
    },
  },
  {
    name: 'test_division_taxes_for_l10n_br (round globally 2)',
    taxes: [
      leaf(1, 'division', 5.0, { priceIncludeOverride: 'tax_included' }),
      leaf(2, 'division', 3.0, { priceIncludeOverride: 'tax_included' }),
      leaf(3, 'division', 0.65, { priceIncludeOverride: 'tax_included' }),
      leaf(4, 'division', 9.0, { priceIncludeOverride: 'tax_included' }),
      leaf(5, 'division', 15.0, { priceIncludeOverride: 'tax_included' }),
    ],
    priceUnit: 48.0,
    expected: {
      totalIncluded: 48.0,
      totalExcluded: 32.328,
      taxesData: [
        [32.328, 2.4],
        [32.328, 1.44],
        [32.328, 0.312],
        [32.328, 4.32],
        [32.328, 7.2],
      ],
    },
  },
  {
    name: 'test_fixed_taxes_for_l10n_be (round globally 1)',
    taxes: [leaf(1, 'fixed', 1.0), leaf(2, 'percent', 21.0), leaf(3, 'fixed', 2.0)],
    priceUnit: 20.0,
    quantity: 5.0,
    expected: {
      totalIncluded: 136.0,
      totalExcluded: 100.0,
      taxesData: [
        [100.0, 5.0],
        [100.0, 21.0],
        [100.0, 10.0],
      ],
    },
  },
  {
    name: 'test_fixed_taxes_for_l10n_be (round globally 2)',
    taxes: [
      leaf(1, 'fixed', 1.0, { includeBaseAmount: true }),
      leaf(2, 'percent', 21.0),
      leaf(3, 'fixed', 2.0),
    ],
    priceUnit: 19.0,
    quantity: 5.0,
    expected: {
      totalIncluded: 131.0,
      totalExcluded: 95.0,
      taxesData: [
        [95.0, 5.0],
        [100.0, 21.0],
        [100.0, 10.0],
      ],
    },
  },
  {
    name: 'test_fixed_taxes_for_l10n_be (round globally 3)',
    taxes: [
      leaf(1, 'fixed', 1.0, { includeBaseAmount: true }),
      leaf(2, 'percent', 21.0, { priceIncludeOverride: 'tax_included' }),
      leaf(3, 'fixed', 2.0),
    ],
    priceUnit: 120.0,
    expected: {
      totalIncluded: 123.0,
      totalExcluded: 99.0,
      taxesData: [
        [99.0, 1.0],
        [100.0, 21.0],
        [100.0, 2.0],
      ],
    },
  },
  {
    name: 'test_fixed_taxes_for_l10n_be (round globally 4)',
    taxes: [
      leaf(1, 'fixed', 1.0, { includeBaseAmount: true }),
      leaf(2, 'percent', 21.0, { priceIncludeOverride: 'tax_included', includeBaseAmount: true }),
      leaf(3, 'fixed', 2.0),
    ],
    priceUnit: 120.0,
    expected: {
      totalIncluded: 123.0,
      totalExcluded: 99.0,
      taxesData: [
        [99.0, 1.0],
        [100.0, 21.0],
        [121.0, 2.0],
      ],
    },
  },
  {
    name: 'test_fixed_taxes_for_l10n_be (round globally 5)',
    taxes: [
      leaf(1, 'fixed', 1.0),
      leaf(2, 'percent', 21.0, { priceIncludeOverride: 'tax_included', includeBaseAmount: true }),
      leaf(3, 'fixed', 2.0),
    ],
    priceUnit: 121.0,
    expected: {
      totalIncluded: 124.0,
      totalExcluded: 100.0,
      taxesData: [
        [100.0, 1.0],
        [100.0, 21.0],
        [121.0, 2.0],
      ],
    },
  },
  {
    name: 'test_fixed_taxes_for_l10n_be (round globally 6)',
    taxes: [
      leaf(1, 'fixed', 1.0),
      leaf(2, 'percent', 21.0, { priceIncludeOverride: 'tax_excluded', includeBaseAmount: true }),
      leaf(3, 'fixed', 2.0),
    ],
    priceUnit: 100.0,
    expected: {
      totalIncluded: 124.0,
      totalExcluded: 100.0,
      taxesData: [
        [100.0, 1.0],
        [100.0, 21.0],
        [121.0, 2.0],
      ],
    },
  },
  {
    name: 'test_fixed_taxes_for_l10n_be (round globally 7)',
    taxes: [
      leaf(1, 'fixed', 1.0, { priceIncludeOverride: 'tax_included' }),
      leaf(2, 'percent', 21.0, { priceIncludeOverride: 'tax_included', includeBaseAmount: true }),
      leaf(3, 'fixed', 2.0),
    ],
    priceUnit: 122.0,
    expected: {
      totalIncluded: 124.0,
      totalExcluded: 100.0,
      taxesData: [
        [100.0, 1.0],
        [100.0, 21.0],
        [121.0, 2.0],
      ],
    },
  },
  {
    name: 'test_fixed_taxes_for_l10n_be (round globally 8)',
    taxes: [
      leaf(1, 'fixed', 1.0, { priceIncludeOverride: 'tax_included' }),
      leaf(2, 'percent', 21.0, { priceIncludeOverride: 'tax_included' }),
      leaf(3, 'fixed', 2.0),
    ],
    priceUnit: 122.0,
    expected: {
      totalIncluded: 124.0,
      totalExcluded: 100.0,
      taxesData: [
        [100.0, 1.0],
        [100.0, 21.0],
        [100.0, 2.0],
      ],
    },
  },
  {
    name: 'test_fixed_taxes_for_l10n_be (round globally 9)',
    taxes: [
      leaf(1, 'fixed', 1.0, { priceIncludeOverride: 'tax_included', includeBaseAmount: true }),
      leaf(2, 'percent', 21.0, { priceIncludeOverride: 'tax_included', includeBaseAmount: true }),
      leaf(3, 'fixed', 2.0),
    ],
    priceUnit: 121.0,
    expected: {
      totalIncluded: 123.0,
      totalExcluded: 99.0,
      taxesData: [
        [99.0, 1.0],
        [100.0, 21.0],
        [121.0, 2.0],
      ],
    },
  },
  {
    name: 'test_fixed_taxes_for_l10n_be (round globally 10)',
    taxes: [leaf(1, 'fixed', 1.0)],
    priceUnit: -10.0,
    quantity: -2.0,
    expected: { totalIncluded: 22.0, totalExcluded: 20.0, taxesData: [[20.0, 2.0]] },
  },
  {
    name: 'test_fixed_taxes_for_l10n_be (round globally 11)',
    taxes: [leaf(1, 'fixed', 1.0)],
    priceUnit: -10.0,
    quantity: 2.0,
    expected: { totalIncluded: -22.0, totalExcluded: -20.0, taxesData: [[-20.0, -2.0]] },
  },
  {
    name: 'test_fixed_taxes_for_l10n_be (round globally 12)',
    taxes: [leaf(1, 'fixed', 1.0)],
    priceUnit: 0.0,
    quantity: -1.0,
    expected: { totalIncluded: -1.0, totalExcluded: 0.0, taxesData: [[0.0, -1.0]] },
  },
  {
    name: 'test_fixed_taxes_for_l10n_be (round globally 13)',
    taxes: [leaf(1, 'fixed', 1.0)],
    priceUnit: 0.0,
    expected: { totalIncluded: 1.0, totalExcluded: 0.0, taxesData: [[0.0, 1.0]] },
  },
];
