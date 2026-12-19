import { describe, expect, test } from 'bun:test';

import { checkEventTicketServiceTracking, getServiceTrackingBlacklist } from '../index';

// Odoo 20 source: odoo-old/addons/event_product/models/product_product.py
// (pinned 67611077d3ee): _check_event_ticket_service_tracking :11-20, and
// product_template.py:11-13 _service_tracking_blacklist.
// Odoo case: odoo-old/addons/event_product/tests/test_event_product.py
//   test_ensure_event_service_tracking (writing a non-event tracking on a
//   ticket product raises ValidationError).

describe('product.product _check_event_ticket_service_tracking (:11-20)', () => {
  test('a ticket product must track the event service', () => {
    expect(checkEventTicketServiceTracking([{ serviceTracking: 'no', eventTicketCount: 1 }])).toBe(
      'Products linked to an event ticket must have "Create on Order" set to "Event Registration".',
    );
  });

  test('an event-tracked ticket product is valid', () => {
    expect(
      checkEventTicketServiceTracking([{ serviceTracking: 'event', eventTicketCount: 1 }]),
    ).toBeNull();
  });

  test('a product without tickets is not constrained', () => {
    expect(
      checkEventTicketServiceTracking([{ serviceTracking: 'no', eventTicketCount: 0 }]),
    ).toBeNull();
  });

  test('one failing product in the recordset fails the whole check', () => {
    expect(
      checkEventTicketServiceTracking([
        { serviceTracking: 'event', eventTicketCount: 2 },
        { serviceTracking: 'no', eventTicketCount: 1 },
      ]),
    ).not.toBeNull();
  });
});

describe('product.template _service_tracking_blacklist (:11-13)', () => {
  test('appends event to the base blacklist', () => {
    expect(getServiceTrackingBlacklist()).toEqual(['event']);
    expect(getServiceTrackingBlacklist(['course'])).toEqual(['course', 'event']);
  });
});
