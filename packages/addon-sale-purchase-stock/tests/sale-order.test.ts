// Odoo 20 source: odoo-old/addons/sale_purchase_stock/models/sale_order.py.
// Integration origins: test_link_sale_purchase_mto_link_multi_step
// (tests/test_sale_purchase_stock_flow.py:172-193, purchase_order_count == 1)
// and test_mto_cancel_reset_to_quotation_and_update (:254-308,
// po == so.stock_reference_ids.purchase_ids).
import { describe, expect, test } from 'bun:test';

import { computePurchaseOrderCount, mergePurchaseOrders } from '../index';

describe('mergePurchaseOrders (_get_purchase_orders, sale_order.py:14-15)', () => {
  test('the stock reference purchase orders are unioned after the line ones', () => {
    expect(mergePurchaseOrders([1n, 2n], [2n, 3n])).toEqual([1n, 2n, 3n]);
  });

  test('a sale order without stock references keeps its purchase orders', () => {
    expect(mergePurchaseOrders([3n, 1n], [])).toEqual([3n, 1n]);
  });

  test('the union is empty without any purchase order', () => {
    expect(mergePurchaseOrders([], [])).toEqual([]);
  });
});

describe('computePurchaseOrderCount (_compute_purchase_order_count, sale_order.py:10-12)', () => {
  test('the count is the length of the union, not the sum', () => {
    expect(computePurchaseOrderCount([1n, 2n], [2n, 3n])).toBe(3);
  });

  test('no purchase order gives zero', () => {
    expect(computePurchaseOrderCount([], [])).toBe(0);
  });
});
