import { describe, expect, test } from 'bun:test';

import {
  buildAttendeeListDomain,
  checkEventLinesConfigured,
  computeAttendeeCount,
  getPartnerIdToSync,
  getProductCatalogDomain,
} from '../index';

// Odoo 20 source: odoo-old/addons/event_sale/models/sale_order.py (pinned
// 67611077d3ee):
//   write :13-21, action_confirm :23-39, action_view_attendee_list :41-44,
//   _compute_attendee_count :46-56, _get_product_catalog_domain :58-59.
// Odoo cases: odoo-old/addons/event_sale/tests/test_event_sale.py
//   test_event_crm_sale, test_event_sale_free_full_event_no_confirm.

describe('checkEventLinesConfigured (:23-39)', () => {
  test('every event line needs its event before confirmation', () => {
    expect(
      checkEventLinesConfigured([
        { name: 'Ticket A', serviceTracking: 'event', eventId: 1n },
        { name: 'Service', serviceTracking: 'task', eventId: null },
      ]),
    ).toBeNull();
    expect(
      checkEventLinesConfigured([
        { name: 'Ticket A', serviceTracking: 'event', eventId: null },
        { name: 'Ticket B', serviceTracking: 'event', eventId: 2n },
        { name: 'Ticket C', serviceTracking: 'event', eventId: null },
      ]),
    ).toBe(
      'Please make sure all your event related lines are configured before confirming this order:\n- Ticket A\n- Ticket C',
    );
  });

  test('an order without event lines is not checked', () => {
    expect(
      checkEventLinesConfigured([{ name: 'Service', serviceTracking: 'task', eventId: null }]),
    ).toBeNull();
  });
});

describe('getPartnerIdToSync (:13-21)', () => {
  test('a partner on an order with an event line propagates', () => {
    expect(getPartnerIdToSync([{ serviceTracking: 'event' }], 9n)).toBe(9n);
    expect(getPartnerIdToSync([{ serviceTracking: 'task' }], 9n)).toBeNull();
    expect(getPartnerIdToSync([{ serviceTracking: 'event' }], null)).toBeNull();
    expect(getPartnerIdToSync([], 9n)).toBeNull();
  });
});

describe('computeAttendeeCount (:46-56)', () => {
  test('the grouped non-cancelled registration counts, zero when none', () => {
    expect(
      computeAttendeeCount(
        [1n, 2n, 3n],
        [
          { saleOrderId: 1n, count: 5 },
          { saleOrderId: 3n, count: 2 },
        ],
      ),
    ).toEqual(
      new Map([
        [1n, 5],
        [2n, 0],
        [3n, 2],
      ]),
    );
  });
});

describe('action_view_attendee_list and the catalog domain', () => {
  test('the registrations of these orders (:41-44)', () => {
    expect(buildAttendeeListDomain([1n, 2n])).toEqual([['sale_order_id', 'in', [1n, 2n]]]);
  });

  test('the product catalog excludes event products (:58-59)', () => {
    expect(
      getProductCatalogDomain([
        ['sale_ok', '=', true],
        ['type', '=', 'service'],
      ]),
    ).toEqual([
      ['sale_ok', '=', true],
      ['type', '=', 'service'],
      ['service_tracking', '!=', 'event'],
    ]);
    expect(getProductCatalogDomain([])).toEqual([['service_tracking', '!=', 'event']]);
  });
});
