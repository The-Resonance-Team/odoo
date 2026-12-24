import { describe, expect, test } from 'bun:test';

import { computePurchaseLineInvoiceVals } from '../index';

// Odoo 20 source: odoo-old/addons/stock_landed_costs/models/purchase.py
// PurchaseOrderLine._prepare_account_move_line at lines 7-10.

describe('computePurchaseLineInvoiceVals (_prepare_account_move_line, :7-10)', () => {
  test('the bill line inherits the landed cost flag', () => {
    expect(computePurchaseLineInvoiceVals({ product_id: 5n, quantity: 1 }, true)).toEqual({
      product_id: 5n,
      quantity: 1,
      is_landed_costs_line: true,
    });
  });

  test('it overrides an existing flag', () => {
    expect(
      computePurchaseLineInvoiceVals({ is_landed_costs_line: true }, false).is_landed_costs_line,
    ).toBe(false);
  });
});
