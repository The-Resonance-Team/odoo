// Odoo 20 source: odoo-old/addons/sale_stock_product_expiry/models/sale_order_line.py.
// Odoo case: sale_stock_product_expiry/tests/test_perishable_qty_at_date.py
// (test_forecast_widget_perishable_qty_at_date) asserts that a sale order line
// for a perishable product reports fresh (non-expired-removal) availability at
// the delivery date. The ORM wiring (super() with fresh_qty_forecast context,
// product reads) is not ported; the pure read_qties decision is.
import { describe, expect, test } from 'bun:test';

import {
  FRESH_QTY_FORECAST_CONTEXT,
  computeFreshQtyForecastContext,
  computeReadQtiesWithExpiry,
  hasExpirationTrackedProduct,
} from '../index';

describe('computeFreshQtyForecastContext (_read_qties, sale_order_line.py:9-10)', () => {
  test('super() is always called with fresh_qty_forecast=True', () => {
    expect(computeFreshQtyForecastContext()).toEqual({ fresh_qty_forecast: true });
    expect(FRESH_QTY_FORECAST_CONTEXT).toBe('fresh_qty_forecast');
  });
});

describe('hasExpirationTrackedProduct (_read_qties, sale_order_line.py:11)', () => {
  test('true when any product uses expiration dates', () => {
    expect(hasExpirationTrackedProduct([false, true, false])).toBe(true);
    expect(hasExpirationTrackedProduct([true])).toBe(true);
  });

  test('false when no product uses expiration dates', () => {
    expect(hasExpirationTrackedProduct([false, false])).toBe(false);
    expect(hasExpirationTrackedProduct([])).toBe(false);
  });
});

describe('computeReadQtiesWithExpiry (_read_qties, sale_order_line.py:9-16)', () => {
  const records = [
    { qty_available: 300, free_qty: 300, virtual_available: 300 },
    { qty_available: 300, free_qty: 300, virtual_available: 300 },
  ];

  test('replaces free_qty with fresh warehouse free_qty for expiration-tracked products', () => {
    // test_forecast_widget_perishable_qty_at_date: product 1 keeps 200 fresh
    // (one lot removed by expiration at delivery), product 2 keeps 100.
    expect(computeReadQtiesWithExpiry(records, [200, 100], [true, true])).toEqual([
      { qty_available: 300, free_qty: 200, virtual_available: 300 },
      { qty_available: 300, free_qty: 100, virtual_available: 300 },
    ]);
  });

  test('keeps super quantities when no product uses expiration dates', () => {
    expect(computeReadQtiesWithExpiry(records, [200, 100], [false, false])).toEqual(records);
  });

  test('overrides only by position and preserves other quantity fields', () => {
    expect(
      computeReadQtiesWithExpiry(
        [{ qty_available: 10, free_qty: 10, virtual_available: 8 }],
        [3],
        [true],
      ),
    ).toEqual([{ qty_available: 10, free_qty: 3, virtual_available: 8 }]);
  });

  test('a missing override leaves the super free_qty unchanged', () => {
    expect(computeReadQtiesWithExpiry(records, [50], [true, false])).toEqual([
      { qty_available: 300, free_qty: 50, virtual_available: 300 },
      { qty_available: 300, free_qty: 300, virtual_available: 300 },
    ]);
  });

  test('does not mutate the input records', () => {
    const original = [{ qty_available: 1, free_qty: 1, virtual_available: 1 }];
    const out = computeReadQtiesWithExpiry(original, [0], [true]);
    expect(out[0].free_qty).toBe(0);
    expect(original[0].free_qty).toBe(1);
    expect(out[0]).not.toBe(original[0]);
  });
});
