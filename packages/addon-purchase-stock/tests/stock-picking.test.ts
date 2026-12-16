// Odoo 20 source: odoo-old/addons/purchase_stock/models/stock.py (:21-52).
// purchase_stock/tests/test_purchase_order.py and test_create_picking.py cover
// the return paths; the cases here are derived from the cited source lines.
import { describe, expect, test } from 'bun:test';

import {
  computeDaysToArrive,
  computeDelayPass,
  mapDaysToArriveSearch,
  mapDelayPassSearch,
  prepareReturnMoveValues,
  propagateReturnPartner,
} from '../index';

describe('computeDaysToArrive (_compute_effective_date, stock.py:21-26)', () => {
  test('a done receipt arrives at its completion date', () => {
    const done = new Date('2026-01-02T10:00:00Z');
    expect(
      computeDaysToArrive({ state: 'done', locationDestUsage: 'internal', dateDone: done }),
    ).toEqual(done);
  });

  test('a supplier return, an open picking or no date has no arrival', () => {
    const done = new Date('2026-01-02T10:00:00Z');
    expect(
      computeDaysToArrive({ state: 'done', locationDestUsage: 'supplier', dateDone: done }),
    ).toBeNull();
    expect(
      computeDaysToArrive({ state: 'assigned', locationDestUsage: 'internal', dateDone: null }),
    ).toBeNull();
  });
});

describe('computeDelayPass (_compute_date_order, stock.py:28-31)', () => {
  test('the purchase order date is the delay reference', () => {
    const order = new Date('2026-01-01T00:00:00Z');
    const now = new Date('2026-02-01T00:00:00Z');
    expect(computeDelayPass({ purchaseDateOrder: order, now })).toEqual(order);
  });

  test('without a purchase order it is now', () => {
    const now = new Date('2026-02-01T00:00:00Z');
    expect(computeDelayPass({ purchaseDateOrder: null, now })).toEqual(now);
  });
});

describe('search mappings (stock.py:33-40)', () => {
  test('days to arrive searches the done date', () => {
    expect(mapDaysToArriveSearch('>=', 'x')).toEqual({
      field: 'date_done',
      operator: '>=',
      value: 'x',
    });
  });

  test('delay pass searches the purchase order date, negative operators are not implemented', () => {
    expect(mapDelayPassSearch('<=', 'x')).toEqual({
      field: 'purchase_id.date_order',
      operator: '<=',
      value: 'x',
    });
    expect(mapDelayPassSearch('!=', 'x')).toBeNull();
    expect(mapDelayPassSearch('not in', ['x'])).toBeNull();
  });
});

describe('propagateReturnPartner (_create_return, stock.py:42-46)', () => {
  test('a single move partner replaces the picking partner', () => {
    expect(propagateReturnPartner({ pickingPartnerId: 1n, movePartnerIds: [2n, 2n] })).toBe(2n);
  });

  test('the picking partner is kept when the moves agree with it or differ', () => {
    expect(propagateReturnPartner({ pickingPartnerId: 1n, movePartnerIds: [1n] })).toBe(1n);
    expect(propagateReturnPartner({ pickingPartnerId: 1n, movePartnerIds: [2n, 3n] })).toBe(1n);
    expect(propagateReturnPartner({ pickingPartnerId: 1n, movePartnerIds: [] })).toBe(1n);
  });
});

describe('prepareReturnMoveValues (_prepare_return_move_default_values, stock.py:48-52)', () => {
  test('a return from a supplier takes the chain line and partner', () => {
    expect(
      prepareReturnMoveValues({
        locationUsage: 'supplier',
        chainPurchaseLineId: 5n,
        chainPartnerId: 9n,
        currentPurchaseLineId: null,
        currentPartnerId: 1n,
      }),
    ).toEqual({ purchaseLineId: 5n, partnerId: 9n });
  });

  test('any other return keeps the current values', () => {
    expect(
      prepareReturnMoveValues({
        locationUsage: 'internal',
        chainPurchaseLineId: 5n,
        chainPartnerId: 9n,
        currentPurchaseLineId: 6n,
        currentPartnerId: 2n,
      }),
    ).toEqual({ purchaseLineId: 6n, partnerId: 2n });
  });
});
