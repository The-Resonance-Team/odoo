import { describe, expect, test } from 'bun:test';

import { withInvoiceFlag } from '@odoo/addon-account-payment-custom';

// Source: odoo-old/addons/account_payment_custom/controllers/portal.py
// (Odoo 20 @ 67611077d3ee), _get_common_page_view_values (:8-10).

describe('_get_common_page_view_values (:8-10)', () => {
  test('is_invoice is injected for the invoice page', () => {
    // Odoo test_get_common_page_view_values_called_with_is_invoice_from_invoice_page
    // (tests/test_portal.py:21-30) asserts is_invoice is a kwarg.
    const values = withInvoiceFlag({ invoice: 1n });
    expect(values.is_invoice).toBe(true);
    expect(values.invoice).toBe(1n);
  });

  test('is_invoice is injected for the overdue invoices page', () => {
    // Odoo test_get_common_page_view_values_called_with_is_invoice_from_overdue_invoices_page
    // (tests/test_portal.py:32-39).
    expect(withInvoiceFlag({}).is_invoice).toBe(true);
  });

  test('an existing flag is overwritten', () => {
    // Odoo would raise TypeError on the duplicate keyword; the merge wins.
    expect(withInvoiceFlag({ is_invoice: false }).is_invoice).toBe(true);
  });
});
