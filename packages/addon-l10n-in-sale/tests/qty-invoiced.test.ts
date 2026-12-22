// Odoo 20 source: l10n_in_sale/models/sale_order_line.py:9-15, the sale hook
// at sale/models/sale_order_line.py:2396-2405, and
// l10n_in_sale/tests/test_l10n_in_sale_qty_invoiced.py.
import { describe, expect, test } from 'bun:test';

import { affectsQtyInvoiced } from '../index';

describe('affectsQtyInvoiced (_affects_qty_invoiced, sale_order_line.py:9-15)', () => {
  test('a standard invoice line keeps the sale hook decision', () => {
    expect(affectsQtyInvoiced(true, 'regular')).toBe(true);
    expect(affectsQtyInvoiced(true, null)).toBe(true);
  });

  test('a price adjustment credit or debit note does not affect the invoiced quantity', () => {
    expect(affectsQtyInvoiced(true, 'price_adjustment')).toBe(false);
  });

  test('a sale hook that already said no stays no', () => {
    expect(affectsQtyInvoiced(false, 'regular')).toBe(false);
    expect(affectsQtyInvoiced(false, 'price_adjustment')).toBe(false);
  });
});
