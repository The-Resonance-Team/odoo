// Odoo 20 source: odoo-old/addons/sale_purchase_stock/models/purchase_order.py.
import { describe, expect, test } from 'bun:test';

import { computeSaleOrderCount, mergeSaleOrders } from '../index';

describe('mergeSaleOrders (_get_sale_orders, purchase_order.py:14-15)', () => {
  test('the reference sale orders are unioned after the line ones', () => {
    expect(mergeSaleOrders([1n, 2n], [2n, 3n])).toEqual([1n, 2n, 3n]);
  });

  test('a purchase order without references keeps its sale orders', () => {
    expect(mergeSaleOrders([2n], [])).toEqual([2n]);
  });

  test('the union is empty without any sale order', () => {
    expect(mergeSaleOrders([], [])).toEqual([]);
  });
});

describe('computeSaleOrderCount (_compute_sale_order_count, purchase_order.py:10-12)', () => {
  test('the count is the length of the union, not the sum', () => {
    expect(computeSaleOrderCount([1n, 2n], [2n, 3n])).toBe(3);
  });

  test('no sale order gives zero', () => {
    expect(computeSaleOrderCount([], [])).toBe(0);
  });
});
