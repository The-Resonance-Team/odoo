import { describe, expect, test } from 'bun:test';

import {
  formatProductStockValues,
  prepareCacWidgetData,
  type StockProduct,
} from '@odoo/addon-website-sale-collect';

import { PACK_OF_6, UNIT } from './uom-fixture';

const product = (overrides: Partial<StockProduct> = {}): StockProduct => ({
  isProductVariant: true,
  uom: UNIT,
  showAvailability: true,
  availableThreshold: 10,
  allowOutOfStockOrder: false,
  ...overrides,
});

// utils.py:4-37.
describe('format_product_stock_values (utils.py:4-37)', () => {
  test('only a product variant gets values', () => {
    expect(
      formatProductStockValues(product({ isProductVariant: false }), {
        freeQty: 10,
        digits: 2,
      }),
    ).toEqual({});
  });

  test('the cart quantity is subtracted from the free quantity', () => {
    expect(formatProductStockValues(product(), { freeQty: 10, cartQty: 3, digits: 2 })).toEqual({
      in_stock: true,
      uom_name: 'Units',
      show_quantity: true,
      quantity: 7,
    });
  });

  test('a null cart quantity is not subtracted, a zero one changes nothing', () => {
    expect(
      formatProductStockValues(product(), { freeQty: 10, cartQty: null, digits: 2 }).quantity,
    ).toBe(10);
    expect(
      formatProductStockValues(product(), { freeQty: 10, cartQty: 0, digits: 2 }).quantity,
    ).toBe(10);
  });

  test('the free quantity is resolved when not given', () => {
    expect(formatProductStockValues(product(), { getFreeQty: () => 4, digits: 2 }).quantity).toBe(
      4,
    );
    expect(() => formatProductStockValues(product(), { digits: 2 })).toThrow(
      'getFreeQty is required when freeQty is not given',
    );
  });

  test('a zero free quantity is used as-is, not resolved', () => {
    let called = false;
    expect(
      formatProductStockValues(product({ allowOutOfStockOrder: true }), {
        freeQty: 0,
        getFreeQty: () => {
          called = true;
          return 9;
        },
        digits: 2,
      }),
    ).toEqual({ in_stock: true, uom_name: 'Units', show_quantity: false, quantity: 0 });
    expect(called).toBe(false);
  });

  test('the quantity is converted to the display UoM, rounded DOWN then truncated', () => {
    expect(
      formatProductStockValues(product(), {
        freeQty: 10,
        uom: PACK_OF_6,
        digits: 2,
      }).quantity,
    ).toBe(1);
  });

  test('show_quantity compares the threshold with the unconverted free quantity', () => {
    expect(
      formatProductStockValues(product({ availableThreshold: 5 }), { freeQty: 10, digits: 2 })
        .show_quantity,
    ).toBe(false);
    expect(
      formatProductStockValues(product({ availableThreshold: 10 }), { freeQty: 10, digits: 2 })
        .show_quantity,
    ).toBe(true);
    expect(
      formatProductStockValues(product({ showAvailability: false }), { freeQty: 10, digits: 2 })
        .show_quantity,
    ).toBe(false);
  });

  test('continue selling makes an out-of-stock product in stock', () => {
    expect(
      formatProductStockValues(product({ allowOutOfStockOrder: true }), {
        freeQty: 0,
        digits: 2,
      }).in_stock,
    ).toBe(true);
  });

  test('a negative free quantity is clamped to zero', () => {
    expect(formatProductStockValues(product(), { freeQty: -4, digits: 2 }).quantity).toBe(0);
  });
});

// utils.py:40-55.
describe('prepare_cac_widget_data (utils.py:40-55)', () => {
  test('a missing estimated date becomes the empty string', () => {
    expect(
      prepareCacWidgetData(
        { id: 7, name: 'Store', deliveryType: 'in_store' },
        { in_stock: true },
        null,
      ),
    ).toEqual({
      stock_data: { in_stock: true },
      dm_id: 7,
      dm_name: 'Store',
      dm_type: 'in_store',
      estimated_date: '',
    });
  });

  test('an estimated date is kept', () => {
    expect(
      prepareCacWidgetData({ id: 7, name: 'Store', deliveryType: 'fixed' }, {}, '2026-01-05'),
    ).toEqual({
      stock_data: {},
      dm_id: 7,
      dm_name: 'Store',
      dm_type: 'fixed',
      estimated_date: '2026-01-05',
    });
  });
});
