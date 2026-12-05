// Cases ported from odoo-old/addons/account/tests/test_taxes_base_lines_tax_details.py (Odoo 20,
// 67611077d3ee), run with `round_globally` like its setUpClass. The expected numbers are Odoo's literals
// and are compared with Object.is (Odoo's assertDictEqual compares with ==, so this is stricter).
//
// Ported: test_dispatch_delta_on_base_lines (:17), test_dispatch_delta_on_net_zero_tax (:107) with its
//   2 sub-tests, test_include_base_amount_in_aggregate_base_line_tax_details (:208), also grouped by the
//   default accounting grouping key of the repartition lines (#70).
// Deferred: test_global_discount_raw_gross_total_excluded (:179): `_dispatch_global_discount_lines`,
//   `_squash_global_discount_lines` and `_add_and_round_raw_gross_total_excluded_and_discount` belong to the
//   global discount, which is on the deferred list. `_run_js_tests()`: the JS mirror is not executed.
import { describe, expect, test } from 'bun:test';

import {
  addAccountingDataInBaseLinesTaxDetails,
  aggregateBaseLineTaxDetails,
  type BaseLineWithDetails,
} from '@odoo/pkg-tax';

import { company, percentTax, populateDocument } from './document-helpers';
import { forDocument } from './repartition-fixtures';

const GLOBALLY = company('round_globally');

interface Expected {
  total_excluded: number;
  total_included: number;
  delta_total_excluded: number;
  taxes_data: { tax_amount: number; base_amount: number }[];
}

// The fields of `_extract_base_lines_details`: both currencies are the company currency here.
function check(lines: BaseLineWithDetails[], expected: Expected[]): void {
  expect(lines.length).toBe(expected.length);
  lines.forEach((line, i) => {
    const want = expected[i]!;
    const got = line.taxDetails;
    const same = (path: string, a: number, b: number): void => {
      if (!Object.is(a, b)) throw new Error(`line ${i} ${path}: expected ${a}, got ${b}`);
    };
    same('total_excluded', want.total_excluded, got.totalExcluded);
    same('total_excluded_currency', want.total_excluded, got.totalExcludedCurrency);
    same('total_included', want.total_included, got.totalIncluded);
    same('total_included_currency', want.total_included, got.totalIncludedCurrency);
    same('delta_total_excluded', want.delta_total_excluded, got.deltaTotalExcluded);
    same(
      'delta_total_excluded_currency',
      want.delta_total_excluded,
      got.deltaTotalExcludedCurrency,
    );
    expect(got.taxesData.length).toBe(want.taxes_data.length);
    got.taxesData.forEach((data, j) => {
      const wantData = want.taxes_data[j]!;
      same(`taxes_data[${j}].tax_amount`, wantData.tax_amount, data.taxAmount);
      same(`taxes_data[${j}].tax_amount_currency`, wantData.tax_amount, data.taxAmountCurrency);
      same(`taxes_data[${j}].base_amount`, wantData.base_amount, data.baseAmount);
      same(`taxes_data[${j}].base_amount_currency`, wantData.base_amount, data.baseAmountCurrency);
    });
  });
}

describe('test_dispatch_delta_on_base_lines', () => {
  test('the base line delta is dispatched evenly on base lines', () => {
    const tax21 = percentTax(1, 21.0);
    const lines = populateDocument(
      [
        { priceUnit: 10.04, discount: 10, taxes: [tax21] },
        ...Array.from({ length: 10 }, () => ({ priceUnit: 1.04, discount: 10, taxes: [tax21] })),
      ],
      GLOBALLY,
    );
    const line1: Expected = {
      total_excluded: 9.04,
      total_included: 10.94,
      delta_total_excluded: -0.03,
      taxes_data: [{ tax_amount: 1.8699999999999999, base_amount: 9.01 }],
    };
    const line2: Expected = {
      total_excluded: 0.94,
      total_included: 1.14,
      delta_total_excluded: 0.0,
      taxes_data: [{ tax_amount: 0.2, base_amount: 0.94 }],
    };
    check(lines, [
      line1,
      {
        ...line2,
        delta_total_excluded: -0.01,
        taxes_data: [{ tax_amount: 0.19, base_amount: 0.9299999999999999 }],
      },
      ...Array.from({ length: 9 }, () => line2),
    ]);
  });
});

describe('test_dispatch_delta_on_net_zero_tax', () => {
  // (total_excluded, total_included, tax_amount) per line; the taxes add up to zero.
  function netZero(values: [number, number, number][]): Expected[] {
    expect(Math.abs(values.reduce((sum, v) => sum + v[2], 0)) < 0.005).toBe(true);
    return values.map(([totalExcluded, totalIncluded, taxAmount]) => ({
      total_excluded: totalExcluded,
      total_included: totalIncluded,
      delta_total_excluded: 0.0,
      taxes_data: [{ tax_amount: taxAmount, base_amount: totalExcluded }],
    }));
  }

  test('19.99% tax, 100% global discount', () => {
    const tax = percentTax(1, 19.99);
    const lines = populateDocument(
      [19.99, 19.99, -39.98].map((priceUnit) => ({ priceUnit, quantity: 1, taxes: [tax] })),
      GLOBALLY,
    );
    check(
      lines,
      netZero([
        [19.99, 23.99, 4.0],
        [19.99, 23.99, 4.0],
        [-39.98, -47.97, -8.0],
      ]),
    );
  });

  test('7% tax, 30% line discount, 100% global discount', () => {
    const tax = percentTax(1, 7.0);
    const lines = populateDocument(
      [
        ...[1068, 46, 46, 298, 5].map((priceUnit) => ({
          priceUnit,
          quantity: 4,
          discount: 30,
          taxes: [tax],
        })),
        { priceUnit: -4096.4, taxes: [tax] },
      ],
      GLOBALLY,
    );
    check(
      lines,
      netZero([
        [2990.4, 3199.73, 209.33],
        [128.8, 137.82000000000002, 9.02],
        [128.8, 137.82000000000002, 9.02],
        [834.4, 892.81, 58.41],
        [14.0, 14.98, 0.98],
        [-4096.4, -4383.15, -286.76],
      ]),
    );
  });
});

describe('test_include_base_amount_in_aggregate_base_line_tax_details', () => {
  test('the tax amount of an include_base_amount tax is propagated to the next tax', () => {
    const tax20 = percentTax(1, 20, { sequence: -1, includeBaseAmount: true });
    const tax18 = percentTax(2, 18);
    const [line] = populateDocument(
      [{ priceUnit: 2000.0, quantity: 5, discount: 20.0, taxes: [tax20, tax18] }],
      GLOBALLY,
    );
    const aggregated = aggregateBaseLineTaxDetails(line!, (_baseLine, taxData) =>
      taxData ? { key: `amount:${taxData.tax.amount}`, amount: taxData.tax.amount } : null,
    );
    const rows = [...aggregated.values()];
    expect(rows.map((r) => r.groupingKey?.amount)).toEqual([20.0, 18.0]);

    const amounts = (base: number, tax: number): Record<string, number> => ({
      baseAmount: base,
      baseAmountCurrency: base,
      rawBaseAmount: base,
      rawBaseAmountCurrency: base,
      rawTaxAmount: tax,
      rawTaxAmountCurrency: tax,
      rawTotalExcluded: base,
      rawTotalExcludedCurrency: base,
      targetBaseAmount: base,
      targetBaseAmountCurrency: base,
      targetTaxAmount: tax,
      targetTaxAmountCurrency: tax,
      targetTotalExcluded: base,
      targetTotalExcludedCurrency: base,
      taxAmount: tax,
      taxAmountCurrency: tax,
      totalExcluded: base,
      totalExcludedCurrency: base,
    });
    [amounts(8000.0, 1600.0), amounts(9600.0, 1728.0)].forEach((want, i) => {
      for (const [field, value] of Object.entries(want)) {
        const got = (rows[i] as unknown as Record<string, number>)[field];
        if (!Object.is(got, value))
          throw new Error(`row ${i} ${field}: expected ${value}, got ${got}`);
      }
    });

    // taxes_data: the tax, the batch, the subsequent taxes and the group, compared as ids.
    const ids = (row: (typeof rows)[number]) =>
      row.taxesData.map((d) => ({
        tax: d.tax.id,
        batch: d.batch.map((t) => t.id),
        taxes: d.taxes.map((t) => t.id),
        group: d.groupTaxId,
        isReverseCharge: d.isReverseCharge,
        originalPriceInclude: d.originalPriceInclude,
        priceInclude: d.priceInclude,
      }));
    const flags = {
      group: null,
      isReverseCharge: false,
      originalPriceInclude: false,
      priceInclude: false,
    };
    expect(ids(rows[0]!)).toEqual([{ tax: 1, batch: [1], taxes: [2], ...flags }]);
    expect(ids(rows[1]!)).toEqual([{ tax: 2, batch: [2], taxes: [], ...flags }]);
    expect(rows[0]!.taxesData[0]!.rawTaxAmount).toBe(1600.0);
    expect(rows[1]!.taxesData[0]!.rawBaseAmountCurrency).toBe(9600.0);
  });
});

describe('test_include_base_amount_in_aggregate_base_line_tax_details, by the accounting grouping key', () => {
  test('each tax line is its own key, with the amounts of the Odoo test', () => {
    const reps = (first: number) => [
      ...forDocument('invoice', [
        { id: first, factorPercent: 100, repartitionType: 'base' },
        { id: first + 1, factorPercent: 100, repartitionType: 'tax' },
      ]),
      ...forDocument('refund', [
        { id: first + 2, factorPercent: 100, repartitionType: 'base' },
        { id: first + 3, factorPercent: 100, repartitionType: 'tax' },
      ]),
    ];
    const tax20 = percentTax(1, 20, {
      sequence: -1,
      includeBaseAmount: true,
      repartitionLines: reps(1),
    });
    const tax18 = percentTax(2, 18, { repartitionLines: reps(5) });
    const [line] = addAccountingDataInBaseLinesTaxDetails(
      populateDocument(
        [{ priceUnit: 2000.0, quantity: 5, discount: 20.0, taxes: [tax20, tax18] }],
        GLOBALLY,
      ),
      GLOBALLY,
    );
    const rows = [
      ...aggregateBaseLineTaxDetails(
        line!,
        (_baseLine, taxData) => taxData?.taxRepsData?.[0]?.groupingKey ?? null,
      ).values(),
    ];
    expect(rows.map((r) => [r.groupingKey?.taxRepartitionLineId, r.groupingKey?.taxIds])).toEqual([
      [2, [2]],
      [6, []],
    ]);
    expect(rows.map((r) => [r.baseAmount, r.taxAmount, r.totalExcluded])).toEqual([
      [8000.0, 1600.0, 8000.0],
      [9600.0, 1728.0, 9600.0],
    ]);
  });
});
