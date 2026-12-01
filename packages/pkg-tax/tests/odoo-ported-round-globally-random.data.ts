// Data of the `round_globally` sub-cases of odoo-old/addons/account/tests/test_taxes_computation.py
// (Odoo 20, 67611077d3ee), test_random_case_1 to _9 (:66-:480). Taxes are snapshots taken when the test calls `assert_taxes_computation`
// (the l10n tests mutate their taxes between calls). Tuples are (base_amount, tax_amount).
import { leaf, type RoundGloballyCase } from './odoo-ported-round-globally-case';

export const randomCases: RoundGloballyCase[] = [
  {
    name: 'test_random_case_1 (round globally 1)',
    taxes: [
      leaf(1, 'percent', 8.0, { priceIncludeOverride: 'tax_included' }),
      leaf(2, 'percent', 0.0, { priceIncludeOverride: 'tax_included' }),
    ],
    priceUnit: 124.4,
    expected: {
      totalIncluded: 124.4,
      totalExcluded: 115.185185,
      taxesData: [
        [115.185185, 9.214815],
        [115.185185, 0.0],
      ],
    },
  },
  {
    name: 'test_random_case_2 (round globally 1)',
    taxes: [leaf(1, 'percent', 5.0, { priceIncludeOverride: 'tax_included' })],
    priceUnit: 5.0,
    expected: { totalIncluded: 5.0, totalExcluded: 4.761905, taxesData: [[4.761905, 0.238095]] },
  },
  {
    name: 'test_random_case_2 (round globally 2)',
    taxes: [leaf(1, 'percent', 5.0, { priceIncludeOverride: 'tax_included' })],
    priceUnit: 10.0,
    expected: { totalIncluded: 10.0, totalExcluded: 9.52381, taxesData: [[9.52381, 0.47619]] },
  },
  {
    name: 'test_random_case_2 (round globally 3)',
    taxes: [leaf(1, 'percent', 5.0, { priceIncludeOverride: 'tax_included' })],
    priceUnit: 50.0,
    expected: { totalIncluded: 50.0, totalExcluded: 47.619048, taxesData: [[47.619048, 2.380952]] },
  },
  {
    name: 'test_random_case_3 (round globally 1)',
    taxes: [
      leaf(1, 'percent', 15.0),
      leaf(2, 'percent', 5.5, { priceIncludeOverride: 'tax_included' }),
    ],
    priceUnit: 2300.0,
    expected: {
      totalIncluded: 2627.014218,
      totalExcluded: 2180.094787,
      taxesData: [
        [2180.094787, 327.014218],
        [2180.094787, 119.905213],
      ],
    },
  },
  {
    name: 'test_random_case_4 (round globally 1)',
    taxes: [leaf(1, 'percent', 12.0, { priceIncludeOverride: 'tax_included' })],
    priceUnit: 52.5,
    expected: { totalIncluded: 52.5, totalExcluded: 46.875, taxesData: [[46.875, 5.625]] },
  },
  {
    name: 'test_random_case_5 (round globally 1)',
    taxes: [leaf(1, 'percent', 19.0)],
    priceUnit: 22689.0,
    expected: { totalIncluded: 26999.91, totalExcluded: 22689.0, taxesData: [[22689.0, 4310.91]] },
  },
  {
    name: 'test_random_case_5 (round globally 2)',
    taxes: [leaf(1, 'percent', 19.0)],
    priceUnit: 9176.0,
    expected: { totalIncluded: 10919.44, totalExcluded: 9176.0, taxesData: [[9176.0, 1743.44]] },
  },
  {
    name: 'test_random_case_5 (round globally 3)',
    taxes: [leaf(2, 'percent', 19.0, { priceIncludeOverride: 'tax_included' })],
    priceUnit: 27000.0,
    expected: {
      totalIncluded: 27000.0,
      totalExcluded: 22689.07563,
      taxesData: [[22689.07563, 4310.92437]],
    },
  },
  {
    name: 'test_random_case_5 (round globally 4)',
    taxes: [leaf(2, 'percent', 19.0, { priceIncludeOverride: 'tax_included' })],
    priceUnit: 10920.0,
    expected: {
      totalIncluded: 10920.0,
      totalExcluded: 9176.470588,
      taxesData: [[9176.470588, 1743.529412]],
    },
  },
  {
    name: 'test_random_case_6 (round globally 1)',
    taxes: [leaf(1, 'percent', 20.0, { priceIncludeOverride: 'tax_included' })],
    priceUnit: 399.999999,
    expected: {
      totalIncluded: 399.999999,
      totalExcluded: 333.3333325,
      taxesData: [[333.3333325, 66.6666665]],
    },
  },
  {
    name: 'test_random_case_7 (round globally 1)',
    taxes: [leaf(1, 'percent', 21.0, { priceIncludeOverride: 'tax_included' })],
    priceUnit: 11.9,
    expected: { totalIncluded: 11.9, totalExcluded: 9.834711, taxesData: [[9.834711, 2.065289]] },
  },
  {
    name: 'test_random_case_7 (round globally 2)',
    taxes: [leaf(1, 'percent', 21.0, { priceIncludeOverride: 'tax_included' })],
    priceUnit: 2.8,
    expected: { totalIncluded: 2.8, totalExcluded: 2.31405, taxesData: [[2.31405, 0.48595]] },
  },
  {
    name: 'test_random_case_7 (round globally 3)',
    taxes: [leaf(1, 'percent', 21.0, { priceIncludeOverride: 'tax_included' })],
    priceUnit: 7.0,
    expected: { totalIncluded: 7.0, totalExcluded: 5.785124, taxesData: [[5.785124, 1.214876]] },
  },
];
