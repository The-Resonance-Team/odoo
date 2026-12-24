// Odoo 20 source: odoo-old/addons/sale_purchase_stock/models/purchase_order.py
// (:35-71). The analytic distribution case follows
// test_mto_sale_order_propagates_analytic_distribution_to_purchase_line
// (tests/test_sale_purchase_stock_flow.py:557-577).
import { describe, expect, test } from 'bun:test';

import {
  applyProcurementValuesToPurchaseLine,
  filterCandidateLinesBySaleLine,
  vendorLangProcurementValues,
} from '../index';

describe('filterCandidateLinesBySaleLine (_find_candidate, purchase_order.py:35-43)', () => {
  const lines = [{ saleLineId: 10n }, { saleLineId: 11n }, { saleLineId: null }];

  test('a dropshipping procurement keeps only the lines of its sale line', () => {
    expect(filterCandidateLinesBySaleLine(lines, { saleLineId: 10n })).toEqual([
      { saleLineId: 10n },
    ]);
  });

  test('a procurement with destination moves keeps every line', () => {
    expect(filterCandidateLinesBySaleLine(lines, { saleLineId: 10n, moveDestIds: [4n] })).toEqual(
      lines,
    );
  });

  test('an empty destination move list is falsy and keeps the filter', () => {
    expect(filterCandidateLinesBySaleLine(lines, { saleLineId: 11n, moveDestIds: [] })).toEqual([
      { saleLineId: 11n },
    ]);
  });

  test('a procurement without sale line keeps every line', () => {
    expect(filterCandidateLinesBySaleLine(lines, { saleLineId: null })).toEqual(lines);
  });
});

describe('applyProcurementValuesToPurchaseLine (_prepare_purchase_order_line_from_procurement, :45-54)', () => {
  test('without destination moves the sale line is copied', () => {
    expect(applyProcurementValuesToPurchaseLine({ name: 'line' }, { saleLineId: 10n })).toEqual({
      name: 'line',
      saleLineId: 10n,
    });
  });

  test('a missing sale line is copied as empty', () => {
    expect(applyProcurementValuesToPurchaseLine({ name: 'line' }, {})).toEqual({
      name: 'line',
      saleLineId: null,
    });
  });

  test('with destination moves the sale line is not touched', () => {
    expect(
      applyProcurementValuesToPurchaseLine(
        { name: 'line' },
        { saleLineId: 10n, moveDestIds: [4n] },
      ),
    ).toEqual({ name: 'line' });
  });

  test('a set analytic distribution is propagated', () => {
    // test_mto_sale_order_propagates_analytic_distribution_to_purchase_line:557-577
    expect(
      applyProcurementValuesToPurchaseLine(
        { name: 'line' },
        { analyticDistribution: { '3': 100 } },
      ),
    ).toEqual({ name: 'line', saleLineId: null, analyticDistribution: { '3': 100 } });
  });

  test('an empty analytic distribution is falsy and ignored', () => {
    expect(
      applyProcurementValuesToPurchaseLine({ name: 'line' }, { analyticDistribution: {} }),
    ).toEqual({ name: 'line', saleLineId: null });
  });
});

describe('vendorLangProcurementValues (_vendor_lang_procurement_values, :56-71)', () => {
  const input = (overrides = {}) => ({
    saleLineExists: true,
    vendorLang: 'fr_FR',
    renderVariants: (lang: string) => `  variants in ${lang}  `,
    ...overrides,
  });

  test('the variant description is re-rendered in the vendor language and stripped', () => {
    expect(vendorLangProcurementValues({ productDescriptionVariants: 'old' }, input())).toEqual({
      productDescriptionVariants: 'variants in fr_FR',
    });
  });

  test('without a sale line the values are returned unchanged', () => {
    const values = { productDescriptionVariants: 'old' };
    expect(vendorLangProcurementValues(values, input({ saleLineExists: false }))).toBe(values);
  });

  test('without a variant description the values are returned unchanged', () => {
    const values = { productDescriptionVariants: '' };
    expect(vendorLangProcurementValues(values, input())).toBe(values);
  });

  test('without a vendor language the values are returned unchanged', () => {
    const values = { productDescriptionVariants: 'old' };
    expect(vendorLangProcurementValues(values, input({ vendorLang: null }))).toBe(values);
  });

  test('the render callback is only used when all conditions hold', () => {
    const calls: string[] = [];
    const renderVariants = (lang: string) => {
      calls.push(lang);
      return 'variants';
    };
    vendorLangProcurementValues({ productDescriptionVariants: 'old' }, input({ renderVariants }));
    expect(calls).toEqual(['fr_FR']);
    vendorLangProcurementValues({}, input({ renderVariants }));
    expect(calls).toEqual(['fr_FR']);
  });
});
