import { describe, expect, test } from 'bun:test';

import {
  computeNameShort,
  isReorderAllowed,
  isSellable,
  shouldShowStrikethroughPrice,
} from '../index';

// Odoo 20 source: odoo-old/addons/website_event_sale/models/sale_order_line.py.

describe('computeNameShort (sale_order_line.py:10-16)', () => {
  test('a ticket line shows the ticket display name', () => {
    expect(
      computeNameShort({ superNameShort: 'Event Registration', ticketDisplayName: 'VIP' }),
    ).toBe('VIP');
  });

  test('a line without ticket keeps the super name', () => {
    // `if line.event_ticket_id` is false, the super value is untouched.
    expect(
      computeNameShort({ superNameShort: 'Event Registration', ticketDisplayName: null }),
    ).toBe('Event Registration');
  });
});

describe('shouldShowStrikethroughPrice (sale_order_line.py:18-20)', () => {
  test('an event line hides the strikethrough price', () => {
    expect(shouldShowStrikethroughPrice({ superValue: true, eventId: 3 })).toBe(false);
  });

  test('a non-event line keeps the super value', () => {
    expect(shouldShowStrikethroughPrice({ superValue: true, eventId: null })).toBe(true);
    expect(shouldShowStrikethroughPrice({ superValue: false, eventId: null })).toBe(false);
  });
});

describe('isReorderAllowed (sale_order_line.py:22-23)', () => {
  test('never for an event line', () => {
    expect(isReorderAllowed({ superValue: true, eventId: 3 })).toBe(false);
  });

  test('otherwise follows the super value', () => {
    expect(isReorderAllowed({ superValue: true, eventId: null })).toBe(true);
    expect(isReorderAllowed({ superValue: false, eventId: null })).toBe(false);
  });
});

describe('isSellable (sale_order_line.py:25-31)', () => {
  test('a ticket product line is not sellable', () => {
    expect(
      isSellable({
        superValue: true,
        productServiceTracking: 'event',
        linkedLineProductServiceTracking: null,
      }),
    ).toBe(false);
  });

  test('an additional product linked to a ticket line is not sellable', () => {
    expect(
      isSellable({
        superValue: true,
        productServiceTracking: 'no',
        linkedLineProductServiceTracking: 'event',
      }),
    ).toBe(false);
  });

  test('an ordinary line keeps the super value', () => {
    // An empty linked_line_id compares False != 'event' in Odoo.
    expect(
      isSellable({
        superValue: true,
        productServiceTracking: 'no',
        linkedLineProductServiceTracking: null,
      }),
    ).toBe(true);
    expect(
      isSellable({
        superValue: false,
        productServiceTracking: 'no',
        linkedLineProductServiceTracking: null,
      }),
    ).toBe(false);
  });
});
