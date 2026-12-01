// Data of the `round_globally` sub-cases of odoo-old/addons/account/tests/test_taxes_computation.py
// (Odoo 20, 67611077d3ee), test_percent_taxes_for_l10n_in (:545). Taxes are snapshots taken when the test calls `assert_taxes_computation`
// (the l10n tests mutate their taxes between calls; `test_division_taxes_for_l10n_br` sets
// `price_include_override` on the whole recordset before its second call). Tuples are (base_amount, tax_amount).
import { leaf, type RoundGloballyCase } from './odoo-ported-round-globally-case';

export const l10nInCases: RoundGloballyCase[] = [
  {
    name: 'test_percent_taxes_for_l10n_in (round globally 1)',
    taxes: [leaf(1, 'percent', 6.0), leaf(2, 'percent', 6.0), leaf(3, 'percent', 3.0)],
    priceUnit: 100.0,
    expected: {
      totalIncluded: 115.0,
      totalExcluded: 100.0,
      taxesData: [
        [100.0, 6.0],
        [100.0, 6.0],
        [100.0, 3.0],
      ],
    },
  },
  {
    name: 'test_percent_taxes_for_l10n_in (round globally 2)',
    taxes: [
      leaf(1, 'percent', 6.0, { includeBaseAmount: true }),
      leaf(2, 'percent', 6.0),
      leaf(3, 'percent', 3.0),
    ],
    priceUnit: 100.0,
    expected: {
      totalIncluded: 115.54,
      totalExcluded: 100.0,
      taxesData: [
        [100.0, 6.0],
        [106.0, 6.36],
        [106.0, 3.18],
      ],
    },
  },
  {
    name: 'test_percent_taxes_for_l10n_in (round globally 3)',
    taxes: [
      leaf(1, 'percent', 6.0, { includeBaseAmount: true }),
      leaf(2, 'percent', 6.0, { isBaseAffected: false }),
      leaf(3, 'percent', 3.0),
    ],
    priceUnit: 100.0,
    excludedSpecialModes: ['total_included'],
    expected: {
      totalIncluded: 115.18,
      totalExcluded: 100.0,
      taxesData: [
        [100.0, 6.0],
        [100.0, 6.0],
        [106.0, 3.18],
      ],
    },
  },
  {
    name: 'test_percent_taxes_for_l10n_in (round globally 4)',
    taxes: [
      leaf(1, 'percent', 6.0, { includeBaseAmount: true }),
      leaf(2, 'percent', 6.0, { includeBaseAmount: true }),
      leaf(3, 'percent', 3.0),
    ],
    priceUnit: 100.0,
    excludedSpecialModes: ['total_included'],
    expected: {
      totalIncluded: 115.7308,
      totalExcluded: 100.0,
      taxesData: [
        [100.0, 6.0],
        [106.0, 6.36],
        [112.36, 3.3708],
      ],
    },
  },
  {
    name: 'test_percent_taxes_for_l10n_in (round globally 5)',
    taxes: [
      leaf(1, 'percent', 6.0, { includeBaseAmount: true }),
      leaf(2, 'percent', 6.0, { includeBaseAmount: true, isBaseAffected: false }),
      leaf(3, 'percent', 3.0),
    ],
    priceUnit: 100.0,
    expected: {
      totalIncluded: 115.36,
      totalExcluded: 100.0,
      taxesData: [
        [100.0, 6.0],
        [100.0, 6.0],
        [112.0, 3.36],
      ],
    },
  },
  {
    name: 'test_percent_taxes_for_l10n_in (round globally 6)',
    taxes: [
      leaf(1, 'percent', 6.0, { priceIncludeOverride: 'tax_included', includeBaseAmount: true }),
      leaf(2, 'percent', 6.0, {
        priceIncludeOverride: 'tax_included',
        includeBaseAmount: true,
        isBaseAffected: false,
      }),
      leaf(3, 'percent', 3.0),
    ],
    priceUnit: 112.0,
    expected: {
      totalIncluded: 115.36,
      totalExcluded: 100.0,
      taxesData: [
        [100.0, 6.0],
        [100.0, 6.0],
        [112.0, 3.36],
      ],
    },
  },
  {
    name: 'test_percent_taxes_for_l10n_in (round globally 7)',
    taxes: [
      leaf(1, 'percent', 6.0, { priceIncludeOverride: 'tax_included', includeBaseAmount: true }),
      leaf(2, 'percent', 6.0, {
        priceIncludeOverride: 'tax_included',
        includeBaseAmount: true,
        isBaseAffected: false,
      }),
    ],
    priceUnit: 17.79,
    expected: {
      totalIncluded: 17.79,
      totalExcluded: 15.883929,
      taxesData: [
        [15.883929, 0.953036],
        [15.883929, 0.953036],
      ],
    },
  },
  {
    name: 'test_percent_taxes_for_l10n_in (round globally 8)',
    taxes: [
      leaf(1, 'percent', 6.0, {
        priceIncludeOverride: 'tax_included',
        includeBaseAmount: true,
        isBaseAffected: false,
      }),
      leaf(2, 'percent', 6.0, {
        priceIncludeOverride: 'tax_included',
        includeBaseAmount: true,
        isBaseAffected: false,
      }),
    ],
    priceUnit: 200.0,
    expected: {
      totalIncluded: 200.0,
      totalExcluded: 178.571429,
      taxesData: [
        [178.571429, 10.714286],
        [178.571429, 10.714286],
      ],
    },
  },
  {
    name: 'test_percent_taxes_for_l10n_in (round globally 9)',
    taxes: [
      leaf(1, 'percent', 6.0, { priceIncludeOverride: 'tax_included', includeBaseAmount: true }),
      leaf(2, 'percent', 6.0, { priceIncludeOverride: 'tax_excluded', isBaseAffected: false }),
      leaf(3, 'percent', 3.0),
    ],
    priceUnit: 106.0,
    excludedSpecialModes: ['total_included'],
    expected: {
      totalIncluded: 115.18,
      totalExcluded: 100.0,
      taxesData: [
        [100.0, 6.0],
        [100.0, 6.0],
        [106.0, 3.18],
      ],
    },
  },
  {
    name: 'test_percent_taxes_for_l10n_in (round globally 10)',
    taxes: [
      leaf(1, 'percent', 6.0, { priceIncludeOverride: 'tax_included', includeBaseAmount: true }),
      leaf(2, 'percent', 6.0, { priceIncludeOverride: 'tax_excluded' }),
      leaf(3, 'percent', 3.0),
    ],
    priceUnit: 106.0,
    expected: {
      totalIncluded: 115.54,
      totalExcluded: 100.0,
      taxesData: [
        [100.0, 6.0],
        [106.0, 6.36],
        [106.0, 3.18],
      ],
    },
  },
  {
    name: 'test_percent_taxes_for_l10n_in (round globally 11)',
    taxes: [
      leaf(1, 'percent', 6.0, { priceIncludeOverride: 'tax_included' }),
      leaf(2, 'percent', 6.0, { priceIncludeOverride: 'tax_excluded' }),
      leaf(3, 'percent', 3.0),
    ],
    priceUnit: 106.0,
    expected: {
      totalIncluded: 115.0,
      totalExcluded: 100.0,
      taxesData: [
        [100.0, 6.0],
        [100.0, 6.0],
        [100.0, 3.0],
      ],
    },
  },
];
