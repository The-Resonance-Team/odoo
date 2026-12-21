import { describe, expect, test } from 'bun:test';

import {
  canSendAbandonedCartFollowup,
  checkCartReadyForCheckout,
  needsCustomerAddress,
} from '../index';
import type { CheckoutEvent } from '../index';

// Odoo 20 source: odoo-old/addons/website_event_sale/models/sale_order.py.

describe('canSendAbandonedCartFollowup (sale_order.py:123-127)', () => {
  test('an order without tickets follows the super filter', () => {
    // `all(...)` over an empty ticket set is true.
    expect(canSendAbandonedCartFollowup({ superValue: true, ticketSaleAvailable: [] })).toBe(true);
    expect(canSendAbandonedCartFollowup({ superValue: false, ticketSaleAvailable: [] })).toBe(
      false,
    );
  });

  test('one ticket no longer on sale drops the order', () => {
    expect(
      canSendAbandonedCartFollowup({ superValue: true, ticketSaleAvailable: [true, false] }),
    ).toBe(false);
  });

  test('every ticket on sale keeps a super-kept order', () => {
    expect(
      canSendAbandonedCartFollowup({ superValue: true, ticketSaleAvailable: [true, true] }),
    ).toBe(true);
  });
});

describe('needsCustomerAddress (sale_order.py:129-139)', () => {
  test('a cart made only of tickets uses the billing-details setting', () => {
    // sale_order.py:134-137.
    expect(
      needsCustomerAddress({
        superValue: true,
        orderLines: [{ eventTicketId: 9 }, { eventTicketId: 10 }],
        requireBillingDetailsForEvents: false,
      }),
    ).toBe(false);
    expect(
      needsCustomerAddress({
        superValue: false,
        orderLines: [{ eventTicketId: 9 }],
        requireBillingDetailsForEvents: true,
      }),
    ).toBe(true);
  });

  test('a mixed cart keeps the super decision', () => {
    expect(
      needsCustomerAddress({
        superValue: true,
        orderLines: [{ eventTicketId: 9 }, { eventTicketId: null }],
        requireBillingDetailsForEvents: false,
      }),
    ).toBe(true);
  });

  test('an empty cart keeps the super decision', () => {
    // `if self.order_line and all(...)`.
    expect(
      needsCustomerAddress({
        superValue: true,
        orderLines: [],
        requireBillingDetailsForEvents: false,
      }),
    ).toBe(true);
  });
});

describe('checkCartReadyForCheckout (sale_order.py:141-171)', () => {
  const expectedMessage =
    'There are not enough seats available for Pycon:\nStandard: missing 1 seat(s)';

  function event(overrides: Partial<CheckoutEvent>): CheckoutEvent {
    return {
      eventName: 'Pycon',
      seatsLimited: true,
      seatsMax: 1,
      seatsAvailable: 0,
      registrations: [
        {
          saleOrderLineId: 55,
          slot: null,
          ticket: { seatsMax: 0, seatsAvailable: 0, name: 'Standard' },
          count: 1,
        },
      ],
      ...overrides,
    };
  }

  test('a cart without event lines keeps the super decision', () => {
    const result = checkCartReadyForCheckout({
      superReady: true,
      orderLines: [{ eventId: null }],
      events: [event({})],
    });
    expect(result).toEqual({ ready: true, blockingAlerts: [], lineWarnings: [] });
  });

  test('not enough seats blocks the cart and warns the line', () => {
    // sale_order.py:163-169.
    const result = checkCartReadyForCheckout({
      superReady: true,
      orderLines: [{ eventId: 3 }],
      events: [event({})],
    });
    expect(result.ready).toBe(false);
    expect(result.blockingAlerts).toEqual([expectedMessage]);
    expect(result.lineWarnings).toEqual([{ saleOrderLineId: 55, message: expectedMessage }]);
  });

  test('the warning is added once per line', () => {
    const result = checkCartReadyForCheckout({
      superReady: true,
      orderLines: [{ eventId: 3 }],
      events: [
        event({
          registrations: [
            {
              saleOrderLineId: 55,
              slot: null,
              ticket: { seatsMax: 0, seatsAvailable: 0, name: 'Standard' },
              count: 1,
            },
            {
              saleOrderLineId: 55,
              slot: null,
              ticket: { seatsMax: 0, seatsAvailable: 0, name: 'Standard' },
              count: 1,
            },
          ],
        }),
      ],
    });
    expect(result.lineWarnings).toHaveLength(1);
    expect(result.blockingAlerts).toHaveLength(1);
  });

  test('a line without sale order line is not warned', () => {
    const result = checkCartReadyForCheckout({
      superReady: true,
      orderLines: [{ eventId: 3 }],
      events: [
        event({
          registrations: [
            {
              saleOrderLineId: null,
              slot: null,
              ticket: { seatsMax: 0, seatsAvailable: 0, name: 'Standard' },
              count: 1,
            },
          ],
        }),
      ],
    });
    expect(result.ready).toBe(false);
    expect(result.lineWarnings).toEqual([]);
  });

  test('enough seats keep the super decision', () => {
    const result = checkCartReadyForCheckout({
      superReady: true,
      orderLines: [{ eventId: 3 }],
      events: [event({ seatsAvailable: 5 })],
    });
    expect(result).toEqual({ ready: true, blockingAlerts: [], lineWarnings: [] });
  });

  test('an unconstrained event never blocks', () => {
    const result = checkCartReadyForCheckout({
      superReady: true,
      orderLines: [{ eventId: 3 }],
      events: [
        event({
          seatsLimited: false,
          seatsMax: 0,
          registrations: [
            {
              saleOrderLineId: 55,
              slot: null,
              ticket: { seatsMax: 0, seatsAvailable: 0, name: 'Standard' },
              count: 99,
            },
          ],
        }),
      ],
    });
    expect(result.ready).toBe(true);
  });

  test('one failing event blocks a cart the others keep', () => {
    const result = checkCartReadyForCheckout({
      superReady: true,
      orderLines: [{ eventId: 3 }, { eventId: 4 }],
      events: [
        event({ seatsAvailable: 10 }),
        event({ eventName: 'Architects', seatsAvailable: 0 }),
      ],
    });
    expect(result.ready).toBe(false);
    expect(result.blockingAlerts).toEqual([
      'There are not enough seats available for Architects:\nStandard: missing 1 seat(s)',
    ]);
  });

  test('a slot ticket count uses the event-wide registered count', () => {
    // getSeatsAvailability: slot 2 seats, ticket 5 - 4 registered = 1 -> min 1.
    const result = checkCartReadyForCheckout({
      superReady: true,
      orderLines: [{ eventId: 3 }],
      events: [
        event({
          seatsAvailable: 10,
          registrations: [
            {
              saleOrderLineId: 55,
              slot: { seatsAvailable: 2, displayName: 'Morning' },
              ticket: { seatsMax: 5, seatsAvailable: 5, name: 'Standard' },
              count: 2,
              registered: 4,
            },
          ],
        }),
      ],
    });
    expect(result.ready).toBe(false);
    expect(result.blockingAlerts).toEqual([
      'There are not enough seats available for Pycon:\nStandard - Morning: missing 1 seat(s)',
    ]);
  });
});
