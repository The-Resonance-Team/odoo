import { describe, expect, test } from 'bun:test';

import { esJournalComputePlan, type JournalComputeOrder } from '@odoo/addon-l10n-es-website-sale';

// Ported from odoo-old/addons/l10n_es_website_sale/tests/test_simplified_invoice.py
// (Odoo 20 @ 67611077d3ee) and models/sale_order.py:8-14.
function order(overrides: Partial<JournalComputeOrder> = {}): JournalComputeOrder {
  return {
    hasWebsite: true,
    hasJournal: false,
    amountTotal: 100,
    companySimplifiedInvoiceLimit: 400,
    ...overrides,
  };
}

describe('website order journal selection (sale_order.py:8-14)', () => {
  test('test_01_invoice_below_limit: a website order below the limit takes the simplified journal', () => {
    expect(esJournalComputePlan(order())).toBe('assign-website-simplified-journal');
  });

  test('test_02_invoice_above_limit: a website order above the limit keeps no simplified journal', () => {
    expect(esJournalComputePlan(order({ amountTotal: 500 }))).toBe('skip-base-compute');
  });

  test('test_03_backend_order_below_limit_not_simplified: an order without a website keeps the base compute', () => {
    expect(esJournalComputePlan(order({ hasWebsite: false }))).toBe('run-base-compute');
  });

  test('an order that already has a journal keeps the base compute', () => {
    expect(esJournalComputePlan(order({ hasJournal: true }))).toBe('run-base-compute');
    expect(esJournalComputePlan(order({ hasJournal: true, amountTotal: 500 }))).toBe(
      'run-base-compute',
    );
  });

  test('the limit itself is not below the limit (strict <)', () => {
    expect(esJournalComputePlan(order({ amountTotal: 400 }))).toBe('skip-base-compute');
    expect(esJournalComputePlan(order({ amountTotal: 399.99 }))).toBe(
      'assign-website-simplified-journal',
    );
  });

  test('a zero-total website order is below the limit', () => {
    expect(esJournalComputePlan(order({ amountTotal: 0 }))).toBe(
      'assign-website-simplified-journal',
    );
  });
});
