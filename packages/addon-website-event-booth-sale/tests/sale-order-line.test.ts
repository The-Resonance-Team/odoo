import { describe, expect, test } from 'bun:test';

import { computeNameShort } from '../index';

// Odoo 20 source: odoo-old/addons/website_event_booth_sale/models/sale_order_line.py:11-16.

describe('computeNameShort (sale_order_line.py:11-16)', () => {
  test('a booth line with pending booths shows the event name', () => {
    expect(
      computeNameShort({
        superNameShort: 'Product',
        hasPendingBooths: true,
        eventName: 'My Event',
      }),
    ).toBe('My Event');
  });

  test('a line without pending booths keeps the super name', () => {
    expect(
      computeNameShort({
        superNameShort: 'Product',
        hasPendingBooths: false,
        eventName: 'My Event',
      }),
    ).toBe('Product');
  });

  test('pending booths with a missing event name fall back to super', () => {
    expect(
      computeNameShort({
        superNameShort: 'Product',
        hasPendingBooths: true,
        eventName: null,
      }),
    ).toBe('Product');
  });
});
