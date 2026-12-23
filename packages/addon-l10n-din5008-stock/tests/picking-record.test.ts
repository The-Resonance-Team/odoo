import { describe, expect, test } from 'bun:test';

import { STOCK_PICKING_MODEL, isStockPicking } from '../index';

describe('stock picking guard', () => {
  test('a stock.picking record passes', () => {
    expect(STOCK_PICKING_MODEL).toBe('stock.picking');
    expect(isStockPicking({ model: 'stock.picking' })).toBe(true);
  });

  test('another model fails', () => {
    expect(isStockPicking({ model: 'sale.order' })).toBe(false);
  });

  test('no record fails', () => {
    expect(isStockPicking(null)).toBe(false);
    expect(isStockPicking(undefined)).toBe(false);
  });
});
