// Odoo 20 source: odoo-old/addons/sale_purchase_stock/models/purchase_order.py
// (:21-30). The move values extend the purchase_stock _prepare_stock_moves port
// of @odoo/addon-purchase-stock.
import { describe, expect, test } from 'bun:test';

import { applySaleLineToStockMoveValues } from '../index';
import type { SalePreparedStockMove } from '../index';

const unit = { id: 1n, factor: 1 };
const move = (overrides: Partial<SalePreparedStockMove> = {}): SalePreparedStockMove => ({
  pickingId: null,
  priceUnit: 5,
  productUomQty: 2,
  uom: unit,
  attachToDest: false,
  ...overrides,
});

describe('applySaleLineToStockMoveValues (_prepare_stock_moves, purchase_order.py:21-30)', () => {
  test('a customer forecasted destination links the sale line', () => {
    const [result] = applySaleLineToStockMoveValues(
      [move({ forecastedLocationId: 7n, forecastedLocationUsage: 'customer' })],
      { saleLineId: 10n, routeIds: [] },
    );
    expect(result.saleLineId).toBe(10n);
    expect(result.routeIdsToLink).toBeUndefined();
  });

  test('a transit forecasted destination links the sale line too', () => {
    const [result] = applySaleLineToStockMoveValues(
      [move({ forecastedLocationId: 8n, forecastedLocationUsage: 'transit' })],
      { saleLineId: 10n, routeIds: [] },
    );
    expect(result.saleLineId).toBe(10n);
  });

  test('an internal destination does not link the sale line', () => {
    const [result] = applySaleLineToStockMoveValues(
      [move({ forecastedLocationId: 9n, forecastedLocationUsage: 'internal' })],
      { saleLineId: 10n, routeIds: [] },
    );
    expect(result.saleLineId).toBeUndefined();
  });

  test('no forecasted location or no sale line leaves the move unchanged', () => {
    const [noLocation] = applySaleLineToStockMoveValues([move()], {
      saleLineId: 10n,
      routeIds: [],
    });
    expect(noLocation.saleLineId).toBeUndefined();
    const [noSaleLine] = applySaleLineToStockMoveValues(
      [move({ forecastedLocationId: 7n, forecastedLocationUsage: 'customer' })],
      { saleLineId: null, routeIds: [] },
    );
    expect(noSaleLine.saleLineId).toBeUndefined();
  });

  test('the sale line routes are linked on every move', () => {
    const results = applySaleLineToStockMoveValues(
      [move({ forecastedLocationId: 7n, forecastedLocationUsage: 'customer' }), move()],
      { saleLineId: 10n, routeIds: [3n, 4n] },
    );
    expect(results.map((result) => result.routeIdsToLink)).toEqual([
      [3n, 4n],
      [3n, 4n],
    ]);
  });

  test('a sale line without routes adds no route command', () => {
    const [result] = applySaleLineToStockMoveValues([move()], { saleLineId: 10n, routeIds: [] });
    expect(result.routeIdsToLink).toBeUndefined();
  });

  test('the other prepared values are preserved', () => {
    const [result] = applySaleLineToStockMoveValues([move({ pickingId: 2n })], {
      saleLineId: 10n,
      routeIds: [3n],
    });
    expect(result).toEqual({
      pickingId: 2n,
      priceUnit: 5,
      productUomQty: 2,
      uom: unit,
      attachToDest: false,
      routeIdsToLink: [3n],
    });
  });
});
