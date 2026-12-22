import { describe, expect, test } from 'bun:test';

import {
  esIsBelowSimplifiedInvoiceLimit,
  esIsWithinSimplifiedInvoiceLimit,
} from '@odoo/addon-l10n-es-website-sale';

// The two comparisons this addon makes on l10n_es_simplified_invoice_limit.
// Odoo 20: l10n_es_website_sale/models/sale_order.py:12 and res_partner.py:34.
describe('simplified-invoice limit comparisons', () => {
  test('journal selection is strictly below the limit (sale_order.py:12)', () => {
    expect(esIsBelowSimplifiedInvoiceLimit(399.99, 400)).toBe(true);
    expect(esIsBelowSimplifiedInvoiceLimit(400, 400)).toBe(false);
    expect(esIsBelowSimplifiedInvoiceLimit(400.01, 400)).toBe(false);
  });

  test('checkout VAT is optional at or below the limit (res_partner.py:34)', () => {
    expect(esIsWithinSimplifiedInvoiceLimit(399.99, 400)).toBe(true);
    expect(esIsWithinSimplifiedInvoiceLimit(400, 400)).toBe(true);
    expect(esIsWithinSimplifiedInvoiceLimit(400.01, 400)).toBe(false);
  });

  test('the two rules disagree exactly on the limit', () => {
    for (const amount of [0, 100, 399.99, 400]) {
      expect(esIsWithinSimplifiedInvoiceLimit(amount, 400)).toBe(true);
    }
    expect(esIsWithinSimplifiedInvoiceLimit(400, 400)).toBe(true);
    expect(esIsBelowSimplifiedInvoiceLimit(400, 400)).toBe(false);
  });
});
