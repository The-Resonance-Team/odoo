// Odoo 20 source (pinned 67611077d3ee):
//   odoo-old/addons/event_booth_sale/models/sale_order.py:13-42
// Odoo tests: test_event_booth_sale.py test_event_booth_registrations_inverse
// (event_booth_count 2) and test_event_booth_prices_with_sale_order.
import { describe, expect, test } from 'bun:test';

import {
  buildBoothListDomain,
  checkEventBoothLinesConfigured,
  computeEventBoothCount,
  getProductCatalogDomain,
} from '../index';

describe('sale.order booth count (sale_order.py:13-22)', () => {
  test('grouped booth counts per order, zero when none', () => {
    const counts = computeEventBoothCount(
      [1n, 2n, 3n],
      [
        { saleOrderId: 1n, count: 2 },
        { saleOrderId: 2n, count: 1 },
      ],
    );
    expect([...counts]).toEqual([
      [1n, 2],
      [2n, 1],
      [3n, 0],
    ]);
  });
});

describe('sale.order confirmation check (sale_order.py:24-34)', () => {
  test('an order without booth lines is left alone', () => {
    expect(
      checkEventBoothLinesConfigured([
        { name: 'Event Line', serviceTracking: 'event', hasPendingBooths: false },
      ]),
    ).toEqual({ error: null, updateBooths: false });
  });

  test('configured booth lines proceed to the booth update', () => {
    expect(
      checkEventBoothLinesConfigured([
        { name: 'Booth Line', serviceTracking: 'event_booth', hasPendingBooths: true },
      ]),
    ).toEqual({ error: null, updateBooths: true });
  });

  test('a booth line without pending booths blocks the confirmation', () => {
    // The exact ValidationError text, each missing line on its own bullet.
    expect(
      checkEventBoothLinesConfigured([
        { name: 'Booth Line 1', serviceTracking: 'event_booth', hasPendingBooths: false },
        { name: 'Booth Line 2', serviceTracking: 'event_booth', hasPendingBooths: false },
        { name: 'Configured', serviceTracking: 'event_booth', hasPendingBooths: true },
      ]),
    ).toEqual({
      error:
        'Please make sure all your event-booth related lines are configured before confirming this order:\n- Booth Line 1\n- Booth Line 2',
      updateBooths: false,
    });
  });
});

describe('sale.order domains (sale_order.py:36-42)', () => {
  test('the booth list is the booths of these orders', () => {
    expect(buildBoothListDomain([1n, 2n])).toEqual([['sale_order_id', 'in', [1n, 2n]]]);
  });

  test('the product catalog excludes booth products', () => {
    expect(getProductCatalogDomain([['sale_ok', '=', true]])).toEqual([
      ['sale_ok', '=', true],
      ['service_tracking', '!=', 'event_booth'],
    ]);
  });
});
