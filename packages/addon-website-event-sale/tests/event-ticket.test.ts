import { describe, expect, test } from 'bun:test';

import { shouldShowTicketDiscount } from '../index';

// Odoo 20 source: odoo-old/addons/website_event_sale/models/event_ticket.py:7-23.

describe('shouldShowTicketDiscount (event_ticket.py:7-23)', () => {
  test('a free ticket never shows a discount', () => {
    // event_ticket.py:10-11: `if not self.total_price: return False`.
    expect(
      shouldShowTicketDiscount({
        totalPrice: 0,
        totalPriceReduce: 0,
        pricelistItemShowsDiscount: true,
      }),
    ).toBe(false);
  });

  test('a strikethrough discount rule with a lower price shows the discount', () => {
    // event_ticket.py:23: show_discount and (total_price - total_price_reduce) > 0.
    expect(
      shouldShowTicketDiscount({
        totalPrice: 100,
        totalPriceReduce: 90,
        pricelistItemShowsDiscount: true,
      }),
    ).toBe(true);
  });

  test('a rule the shop does not strike through hides the discount', () => {
    expect(
      shouldShowTicketDiscount({
        totalPrice: 100,
        totalPriceReduce: 90,
        pricelistItemShowsDiscount: false,
      }),
    ).toBe(false);
  });

  test('a rule that did not lower the price hides the discount', () => {
    expect(
      shouldShowTicketDiscount({
        totalPrice: 100,
        totalPriceReduce: 100,
        pricelistItemShowsDiscount: true,
      }),
    ).toBe(false);
  });
});
