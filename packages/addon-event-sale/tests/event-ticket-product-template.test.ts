import { describe, expect, test } from 'bun:test';

import {
  computeTicketDescription,
  onchangeTypeEvent,
  prepareServiceTrackingTooltip,
} from '../index';

// Odoo 20 source (pinned 67611077d3ee):
//   event_sale/models/event_ticket.py:8-14
//   event_sale/models/product_template.py:7-15
// Odoo cases: odoo-old/addons/event_sale/tests/test_event_internals.py
//   test_event_configuration_from_type (ticket description from the product).

describe('computeTicketDescription (event_ticket.py:8-14)', () => {
  test('a product sale description wins, followed by the event name', () => {
    expect(
      computeTicketDescription({
        productDescriptionSale: 'Access to all talks',
        eventDescription: 'Conference',
      }),
    ).toBe('Access to all talks\nConference');
  });

  test('without a product description the event description is used', () => {
    expect(
      computeTicketDescription({ productDescriptionSale: null, eventDescription: 'Conference' }),
    ).toBe('Conference');
    expect(
      computeTicketDescription({ productDescriptionSale: '', eventDescription: 'Conference' }),
    ).toBe('Conference');
  });
});

describe('product template event tracking', () => {
  test('the tooltip names the attendee creation (:7-10)', () => {
    expect(prepareServiceTrackingTooltip('event', 'Create a task.')).toBe(
      'Create an Attendee for the selected Event.',
    );
    expect(prepareServiceTrackingTooltip('task', 'Create a task.')).toBe('Create a task.');
    expect(prepareServiceTrackingTooltip(null, 'Create a task.')).toBe('Create a task.');
  });

  test('choosing event tracking invoices on order (:12-15)', () => {
    expect(onchangeTypeEvent('event', 'delivery')).toBe('order');
    expect(onchangeTypeEvent('task', 'delivery')).toBe('delivery');
    expect(onchangeTypeEvent(null, 'delivery')).toBe('delivery');
  });
});
