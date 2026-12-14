import { describe, expect, test } from 'bun:test';

import { computePriceUnitDropshipped } from '../index';

// Odoo 20 source: odoo-old/addons/stock_account/models/stock_move.py.

describe('computePriceUnitDropshipped (stock_move.py:955-959)', () => {
  test('the dropship price is the weighted move value', () => {
    expect(
      computePriceUnitDropshipped([
        { value: 70, valuedQty: 10 },
        { value: 30, valuedQty: 10 },
      ]),
    ).toBe(5);
  });

  test('no quantity gives zero', () => {
    expect(computePriceUnitDropshipped([{ value: 70, valuedQty: 0 }])).toBe(0);
  });
});
