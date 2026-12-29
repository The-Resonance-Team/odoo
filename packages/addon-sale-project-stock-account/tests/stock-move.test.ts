import { describe, expect, test } from 'bun:test';

import {
  REINVOICED_POLICIES,
  isExcludedReinvoicedMoveForAnalytic,
  isReinvoicedPolicy,
  isValidMoveForReinvoiceAnalytic,
} from '../index';

// Odoo 20 source: odoo-old/addons/sale_project_stock_account/models/stock_move.py
//   (pinned 67611077d3ee)
//   _get_valid_moves_domain :12-19
// Odoo tests: odoo-old/addons/sale_project_stock_account/tests/
//   test_analytics_reinvoice.py (TestAnalyticsReinvoice, extends
//   project_stock_account.tests.test_analytics.TestAnalytics)
//     test_no_analytic_lines_for_reinvoicable_products                 :12
//     test_analytic_lines_for_reinvoicable_products_other_active_company :59
// The Odoo tests are ORM/integration tests (create records, validate a picking,
// assert analytic lines). The pure decision they assert is ported here: a
// reinvoiced product under anglo-saxon accounting is excluded from the valid
// analytic moves, so the project is not charged.

describe('isReinvoicedPolicy (:17 reinvoice_policy in (sales_price, cost))', () => {
  test('cost and sales_price are reinvoiced policies', () => {
    expect(isReinvoicedPolicy('cost')).toBe(true);
    expect(isReinvoicedPolicy('sales_price')).toBe(true);
  });

  test('other values are not reinvoiced', () => {
    expect(isReinvoicedPolicy('no')).toBe(false);
    expect(isReinvoicedPolicy(null)).toBe(false);
    expect(isReinvoicedPolicy(undefined)).toBe(false);
    expect(isReinvoicedPolicy('')).toBe(false);
  });

  test('the exported policy list matches the domain', () => {
    expect(REINVOICED_POLICIES).toEqual(['sales_price', 'cost']);
  });
});

describe('isExcludedReinvoicedMoveForAnalytic (_get_valid_moves_domain, :12-19)', () => {
  test('a cost-reinvoiced product is excluded under anglo-saxon accounting', () => {
    // test_no_analytic_lines_for_reinvoicable_products (:12-57): reinvoicable
    // product (cost) + anglo_saxon_accounting True => no analytic lines.
    expect(
      isExcludedReinvoicedMoveForAnalytic({
        angloSaxonAccounting: true,
        reinvoicePolicy: 'cost',
      }),
    ).toBe(true);
  });

  test('a sales_price-reinvoiced product is excluded under anglo-saxon accounting', () => {
    // :17: reinvoice_policy not in ('sales_price', 'cost')
    expect(
      isExcludedReinvoicedMoveForAnalytic({
        angloSaxonAccounting: true,
        reinvoicePolicy: 'sales_price',
      }),
    ).toBe(true);
  });

  test('a non-reinvoiced product is not excluded under anglo-saxon accounting', () => {
    // test_analytic_lines_for_reinvoicable_products_other_active_company (:59-
    // 103): only product1 (cost, reinvoiced) is excluded; product2 (not
    // reinvoiced) still generates analytic lines.
    expect(
      isExcludedReinvoicedMoveForAnalytic({
        angloSaxonAccounting: true,
        reinvoicePolicy: 'no',
      }),
    ).toBe(false);
    expect(
      isExcludedReinvoicedMoveForAnalytic({
        angloSaxonAccounting: true,
        reinvoicePolicy: null,
      }),
    ).toBe(false);
  });

  test('anglo-saxon off never excludes, even for reinvoiced products', () => {
    // :16: company_id.anglo_saxon_accounting = False passes the OR branch.
    expect(
      isExcludedReinvoicedMoveForAnalytic({
        angloSaxonAccounting: false,
        reinvoicePolicy: 'cost',
      }),
    ).toBe(false);
    expect(
      isExcludedReinvoicedMoveForAnalytic({
        angloSaxonAccounting: false,
        reinvoicePolicy: 'sales_price',
      }),
    ).toBe(false);
  });
});

describe('isValidMoveForReinvoiceAnalytic (positive OR form, :14-18)', () => {
  test('valid when anglo-saxon is off', () => {
    expect(
      isValidMoveForReinvoiceAnalytic({
        angloSaxonAccounting: false,
        reinvoicePolicy: 'cost',
      }),
    ).toBe(true);
  });

  test('valid when the product is not reinvoiced', () => {
    expect(
      isValidMoveForReinvoiceAnalytic({
        angloSaxonAccounting: true,
        reinvoicePolicy: 'no',
      }),
    ).toBe(true);
  });

  test('invalid when anglo-saxon is on and the product is reinvoiced', () => {
    expect(
      isValidMoveForReinvoiceAnalytic({
        angloSaxonAccounting: true,
        reinvoicePolicy: 'cost',
      }),
    ).toBe(false);
  });
});
