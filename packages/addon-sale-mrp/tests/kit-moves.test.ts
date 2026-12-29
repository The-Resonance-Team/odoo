import { describe, expect, test } from 'bun:test';

import { classifyKitDeliveryMoves, classifyKitMoves } from '../index';
import type { KitDeliveryMove, KitFilterMove } from '../index';

// Odoo 20 source: odoo-old/addons/sale_mrp/models/sale_order_line.py:105-130
// (_get_incoming_outgoing_moves_filter) and :52-60 (the delivery filters),
// with stock_move._is_incoming/_is_outgoing
// (odoo-old/addons/stock/models/stock_move.py:2941-2951).

const filterMove = (
  overrides: Partial<KitFilterMove> & Pick<KitFilterMove, 'id'>,
): KitFilterMove => ({
  state: 'confirmed',
  bomId: null,
  bomType: null,
  ruleId: 10n,
  warehouseId: 1n,
  locationDestUsage: 'internal',
  locationUsage: 'internal',
  forecastedLocationUsage: 'customer',
  originReturnedMoveId: null,
  toRefund: false,
  ...overrides,
});

describe('classifyKitMoves (_get_incoming_outgoing_moves_filter)', () => {
  test('the first move per warehouse triggers, then every move of a seen kit BoM', () => {
    const filters = classifyKitMoves([
      filterMove({ id: 1n, ruleId: 10n, warehouseId: 1n, bomId: 5n, bomType: 'phantom' }),
      filterMove({ id: 2n, ruleId: 11n, warehouseId: 1n, bomId: 5n }),
      filterMove({ id: 3n, ruleId: 12n, warehouseId: 2n }),
      filterMove({ id: 4n, ruleId: 13n, warehouseId: 3n, bomId: 6n, bomType: 'normal' }),
      filterMove({ id: 5n, ruleId: 14n, warehouseId: 3n }),
    ]);
    expect(filters.triggeringRuleIds).toEqual([10n, 11n, 12n, 13n]);
  });

  test('incoming needs a triggering rule, a customer forecast and no unrefunded return', () => {
    const filters = classifyKitMoves([
      filterMove({ id: 1n, ruleId: 10n }),
      filterMove({ id: 2n, ruleId: 99n }),
      filterMove({ id: 3n, forecastedLocationUsage: null }),
      filterMove({ id: 4n, originReturnedMoveId: 7n, toRefund: false }),
      filterMove({ id: 5n, originReturnedMoveId: 7n, toRefund: true }),
      filterMove({ id: 6n, state: 'cancel' }),
      filterMove({ id: 7n, locationDestUsage: 'inventory' }),
    ]);
    expect([...filters.incomingMoveIds]).toEqual([1n, 5n]);
  });

  test('outgoing is a refunded move from a customer', () => {
    const filters = classifyKitMoves([
      filterMove({ id: 1n, locationUsage: 'customer', toRefund: true }),
      filterMove({ id: 2n, locationUsage: 'customer', toRefund: false }),
      filterMove({ id: 3n, state: 'cancel', locationUsage: 'customer', toRefund: true }),
      filterMove({
        id: 4n,
        locationDestUsage: 'inventory',
        locationUsage: 'customer',
        toRefund: true,
      }),
    ]);
    expect([...filters.outgoingMoveIds]).toEqual([1n]);
  });
});

const deliveryMove = (
  overrides: Partial<KitDeliveryMove> & Pick<KitDeliveryMove, 'id'>,
): KitDeliveryMove => ({
  location: { usage: 'internal', hasCompany: true },
  locationDest: { usage: 'internal', hasCompany: true },
  originReturnedMoveId: null,
  toRefund: false,
  ...overrides,
});

describe('classifyKitDeliveryMoves (_prepare_qty_delivered filters)', () => {
  test('a move to a customer is incoming unless it is an unrefunded return', () => {
    const filters = classifyKitDeliveryMoves([
      deliveryMove({ id: 1n, locationDest: { usage: 'customer' } }),
      deliveryMove({ id: 2n, locationDest: { usage: 'customer' }, originReturnedMoveId: 9n }),
      deliveryMove({
        id: 3n,
        locationDest: { usage: 'customer' },
        originReturnedMoveId: 9n,
        toRefund: true,
      }),
    ]);
    expect([...filters.incomingMoveIds]).toEqual([1n, 3n]);
  });

  test('outgoing is a refunded move from an external location', () => {
    const filters = classifyKitDeliveryMoves([
      deliveryMove({ id: 1n, location: { usage: 'customer' }, toRefund: true }),
      deliveryMove({ id: 2n, location: { usage: 'customer' }, toRefund: false }),
      deliveryMove({ id: 3n, location: { usage: 'supplier' }, toRefund: true }),
      deliveryMove({
        id: 4n,
        location: { usage: 'transit', hasCompany: false },
        toRefund: true,
      }),
      deliveryMove({
        id: 5n,
        location: { usage: 'transit', hasCompany: true },
        toRefund: true,
      }),
    ]);
    expect([...filters.outgoingMoveIds]).toEqual([1n, 3n, 4n]);
  });
});
