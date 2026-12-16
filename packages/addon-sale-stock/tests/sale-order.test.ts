// Odoo 20 source: odoo-old/addons/sale_stock/models/sale_order.py.
// Odoo cases: sale_stock/tests/test_sale_stock.py (delivery status, warehouse
// warnings), test_sale_order_dates.py and test_return_order.py.
import { describe, expect, test } from 'bun:test';

import {
  computeDeliveryStatus,
  computeEffectiveDate,
  computeLateAvailability,
  searchLateAvailability,
} from '../index';

const date = (iso: string): Date => new Date(iso);

describe('computeEffectiveDate (_compute_effective_date, sale_order.py:70-75)', () => {
  test('the earliest done customer delivery wins', () => {
    expect(
      computeEffectiveDate([
        { state: 'done', locationDestUsage: 'customer', dateDone: date('2026-01-03T10:00:00Z') },
        { state: 'done', locationDestUsage: 'customer', dateDone: date('2026-01-01T10:00:00Z') },
        { state: 'done', locationDestUsage: 'internal', dateDone: date('2025-12-01T10:00:00Z') },
        {
          state: 'assigned',
          locationDestUsage: 'customer',
          dateDone: date('2025-12-01T10:00:00Z'),
        },
        { state: 'done', locationDestUsage: 'customer', dateDone: null },
      ]),
    ).toEqual(date('2026-01-01T10:00:00Z'));
  });

  test('no done customer delivery means no effective date', () => {
    expect(computeEffectiveDate([])).toBeNull();
    expect(
      computeEffectiveDate([
        { state: 'done', locationDestUsage: 'internal', dateDone: date('2026-01-01T10:00:00Z') },
      ]),
    ).toBeNull();
  });
});

describe('computeDeliveryStatus (_compute_delivery_status, sale_order.py:77-96)', () => {
  const delivered = { qtyDeliveredMethod: 'stock_move', qtyDeliveredIsZero: false };
  const nothingDelivered = { qtyDeliveredMethod: 'stock_move', qtyDeliveredIsZero: true };
  const manual = { qtyDeliveredMethod: 'manual', qtyDeliveredIsZero: false };

  test('no picking has no status', () => {
    expect(computeDeliveryStatus({ pickingStates: [], lines: [] })).toBeNull();
  });

  test('nothing done yet is pending', () => {
    expect(computeDeliveryStatus({ pickingStates: ['assigned'], lines: [delivered] })).toBe(
      'pending',
    );
  });

  test('a done picking without delivered stock is started', () => {
    // test_delivery_status: the picking is validated before the ship.
    expect(
      computeDeliveryStatus({ pickingStates: ['done', 'assigned'], lines: [nothingDelivered] }),
    ).toBe('started');
  });

  test('a done picking with a delivered stock line is partial', () => {
    expect(computeDeliveryStatus({ pickingStates: ['done', 'assigned'], lines: [delivered] })).toBe(
      'partial',
    );
  });

  test('every picking finished and delivered is full', () => {
    expect(computeDeliveryStatus({ pickingStates: ['done', 'cancel'], lines: [delivered] })).toBe(
      'full',
    );
  });

  test('every picking finished without stock delivery has no status', () => {
    // test_multistep_cancel_delivery_status: the ship is cancelled after the pick.
    expect(
      computeDeliveryStatus({ pickingStates: ['done', 'cancel'], lines: [nothingDelivered] }),
    ).toBeNull();
  });

  test('a manual delivered line does not count as stock delivered', () => {
    expect(computeDeliveryStatus({ pickingStates: ['done', 'assigned'], lines: [manual] })).toBe(
      'started',
    );
  });
});

describe('computeLateAvailability and searchLateAvailability (sale_order.py:102-121)', () => {
  test('any late picking makes the order late', () => {
    expect(computeLateAvailability([{ productsAvailabilityState: 'available' }])).toBe(false);
    expect(
      computeLateAvailability([
        { productsAvailabilityState: 'available' },
        { productsAvailabilityState: 'late' },
      ]),
    ).toBe(true);
  });

  const pickings = [
    { id: 1n, saleId: 10n, productsAvailabilityState: 'late' },
    { id: 2n, saleId: 11n, productsAvailabilityState: 'available' },
    { id: 3n, saleId: null, productsAvailabilityState: 'late' },
  ];

  test('a non-boolean value or another operator is not implemented', () => {
    expect(searchLateAvailability('=', 'late', pickings)).toBeNull();
    expect(searchLateAvailability('ilike', true, pickings)).toBeNull();
  });

  test('the operator selects the late state, ignoring the boolean value (Odoo does)', () => {
    expect(searchLateAvailability('=', true, pickings)).toEqual([['picking_ids', 'in', [1n]]]);
    expect(searchLateAvailability('=', false, pickings)).toEqual([['picking_ids', 'in', [1n]]]);
    expect(searchLateAvailability('!=', true, pickings)).toEqual([['picking_ids', 'in', [2n]]]);
    expect(searchLateAvailability('!=', false, pickings)).toEqual([['picking_ids', 'in', [2n]]]);
  });

  test('pickings without a sale are excluded', () => {
    expect(searchLateAvailability('=', true, [pickings[2]])).toEqual([['picking_ids', 'in', []]]);
  });
});
