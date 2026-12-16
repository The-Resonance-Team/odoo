// Odoo 20 source: odoo-old/addons/sale_stock/models/stock.py.
// Odoo cases: test_return_order.py (returnable quantities).
import { describe, expect, test } from 'bun:test';

import { computeReturnData } from '../index';

describe('computeReturnData (_prepare_return_data, stock.py:235-249)', () => {
  test('remaining delivered quantity subtracts the done returns', () => {
    // test_partial_return_remaining_delivered_qty (test_return_order.py:97-101).
    expect(
      computeReturnData({
        moveId: 1n,
        pickingName: 'WH/OUT/1',
        quantity: 2,
        returnedDoneQty: 1,
        lotNames: [],
      }),
    ).toEqual({ moveId: 1n, pickingName: 'WH/OUT/1', remainingDeliveredQty: 1, lotName: '' });
  });

  test('lot names are joined', () => {
    expect(
      computeReturnData({
        moveId: 1n,
        pickingName: 'WH/OUT/1',
        quantity: 5,
        returnedDoneQty: 0,
        lotNames: ['L1', 'L2'],
      }).lotName,
    ).toBe('L1, L2');
  });
});
