import { describe, expect, test } from 'bun:test';

import { EventSaleUserError, MANUAL_QUANTITY_WARNING, verifyUpdatedQuantity } from '../index';
import type { VerifyUpdatedQuantityInput } from '../index';

// Odoo 20 source: odoo-old/addons/website_event_sale/models/sale_order.py:19-75.

const event = { seatsLimited: false, seatsMax: 0, seatsAvailable: 0 };
const ticket = {
  name: 'Standard',
  eventName: 'Pycon',
  seatsLimited: false,
  seatsMax: 0,
  seatsAvailable: 0,
};
const slot = { name: 'Morning', seatsAvailable: 10 };

function input(overrides: Partial<VerifyUpdatedQuantityInput>): VerifyUpdatedQuantityInput {
  return {
    orderLine: null,
    newQuantity: 1,
    warning: 'super warning',
    eventSlotId: null,
    eventTicketId: null,
    ticket: null,
    slot: null,
    event,
    ...overrides,
  };
}

describe('verifyUpdatedQuantity (sale_order.py:19-75)', () => {
  test('without a ticket, lowering a ticket line keeps the super quantity and warning', () => {
    // sale_order.py:33-35.
    expect(
      verifyUpdatedQuantity(
        input({
          orderLine: { productUomQty: 2, eventTicketId: 9 },
          newQuantity: 1,
        }),
      ),
    ).toEqual({ quantity: 1, warning: 'super warning' });
  });

  test('without a ticket, raising a ticket line is refused', () => {
    // sale_order.py:36-37.
    expect(
      verifyUpdatedQuantity(
        input({
          orderLine: { productUomQty: 2, eventTicketId: 9 },
          newQuantity: 5,
        }),
      ),
    ).toEqual({ quantity: 2, warning: MANUAL_QUANTITY_WARNING });
  });

  test('without a ticket, an equal quantity is refused too', () => {
    // Odoo only allows `new_qty < product_uom_qty`.
    expect(
      verifyUpdatedQuantity(
        input({
          orderLine: { productUomQty: 2, eventTicketId: 9 },
          newQuantity: 2,
        }),
      ),
    ).toEqual({ quantity: 2, warning: MANUAL_QUANTITY_WARNING });
  });

  test('without a ticket, a non-ticket line or no line keeps the super result', () => {
    expect(
      verifyUpdatedQuantity(
        input({ orderLine: { productUomQty: 2, eventTicketId: null }, newQuantity: 5 }),
      ),
    ).toEqual({ quantity: 5, warning: 'super warning' });
    expect(verifyUpdatedQuantity(input({ orderLine: null, newQuantity: 5 }))).toEqual({
      quantity: 5,
      warning: 'super warning',
    });
  });

  test('a missing ticket raises the Odoo UserError', () => {
    // sale_order.py:40-42.
    expect(() => verifyUpdatedQuantity(input({ eventTicketId: 9, ticket: null }))).toThrow(
      EventSaleUserError,
    );
    expect(() => verifyUpdatedQuantity(input({ eventTicketId: 9, ticket: null }))).toThrow(
      "The provided ticket doesn't exist",
    );
  });

  test('a missing slot raises the Odoo UserError', () => {
    // sale_order.py:43-45.
    expect(() =>
      verifyUpdatedQuantity(input({ eventTicketId: 9, eventSlotId: 7, ticket, slot: null })),
    ).toThrow("The provided ticket slot doesn't exist");
  });

  test('a ticket without slot uses the ticket seats available', () => {
    expect(
      verifyUpdatedQuantity(
        input({
          eventTicketId: 9,
          ticket: { ...ticket, seatsLimited: true, seatsAvailable: 3 },
          newQuantity: 5,
        }),
      ),
    ).toEqual({
      quantity: 3,
      warning:
        'Sorry, only 3 seats are still available for the Standard ticket for the Pycon event.',
    });
  });

  test('a sold out ticket keeps the existing quantity and warns', () => {
    // sale_order.py:56-64.
    expect(
      verifyUpdatedQuantity(
        input({
          orderLine: { productUomQty: 2, eventTicketId: 9 },
          eventTicketId: 9,
          ticket: { ...ticket, seatsLimited: true, seatsAvailable: 0 },
          newQuantity: 3,
        }),
      ),
    ).toEqual({
      quantity: 2,
      warning: 'Sorry, The Standard tickets for the Pycon event are sold out.',
    });
  });

  test('a partial availability clamps to the existing quantity plus seats', () => {
    // sale_order.py:65-73.
    expect(
      verifyUpdatedQuantity(
        input({
          orderLine: { productUomQty: 1, eventTicketId: 9 },
          eventTicketId: 9,
          ticket: { ...ticket, seatsLimited: true, seatsAvailable: 3 },
          newQuantity: 6,
        }),
      ),
    ).toEqual({
      quantity: 4,
      warning:
        'Sorry, only 3 seats are still available for the Standard ticket for the Pycon event.',
    });
  });

  test('the slot suffix names the slot', () => {
    expect(
      verifyUpdatedQuantity(
        input({
          eventTicketId: 9,
          eventSlotId: 7,
          ticket: { ...ticket, seatsLimited: true, seatsMax: 5, seatsAvailable: 3 },
          slot,
          registered: 2,
          newQuantity: 5,
        }),
      ).warning,
    ).toBe(
      'Sorry, only 3 seats are still available for the Standard ticket for the Pycon event on Morning.',
    );
  });

  test('with a slot the availability is the event and ticket one', () => {
    // sale_order.py:55: event._get_seats_availability([(slot, ticket)])[0].
    // Event limit 4, ticket limit 10 - 2 registered = 8 -> min is 4.
    expect(
      verifyUpdatedQuantity(
        input({
          eventTicketId: 9,
          eventSlotId: 7,
          event: { seatsLimited: true, seatsMax: 10, seatsAvailable: 5 },
          slot: { name: 'Morning', seatsAvailable: 4 },
          ticket: { ...ticket, seatsLimited: true, seatsMax: 10, seatsAvailable: 8 },
          registered: 2,
          newQuantity: 6,
        }),
      ),
    ).toEqual({
      quantity: 4,
      warning:
        'Sorry, only 4 seats are still available for the Standard ticket for the Pycon event on Morning.',
    });
  });

  test('a slot whose ticket is overbooked is sold out', () => {
    expect(
      verifyUpdatedQuantity(
        input({
          eventTicketId: 9,
          eventSlotId: 7,
          event: { seatsLimited: true, seatsMax: 10, seatsAvailable: 5 },
          slot: { name: 'Morning', seatsAvailable: 4 },
          ticket: { ...ticket, seatsLimited: true, seatsMax: 2, seatsAvailable: 2 },
          registered: 5,
          newQuantity: 1,
        }),
      ),
    ).toEqual({
      quantity: 0,
      warning: 'Sorry, The Standard tickets for the Pycon event are sold out.',
    });
  });

  test('enough seats keeps the new quantity and drops the super warning', () => {
    // sale_order.py:54 resets the warning before the seat branches.
    expect(
      verifyUpdatedQuantity(
        input({
          eventTicketId: 9,
          ticket: { ...ticket, seatsLimited: true, seatsAvailable: 5 },
          newQuantity: 2,
        }),
      ),
    ).toEqual({ quantity: 2, warning: '' });
  });

  test('an unlimited ticket keeps the new quantity without warning', () => {
    // seats_limited is false: no branch applies.
    expect(verifyUpdatedQuantity(input({ eventTicketId: 9, ticket, newQuantity: 12 }))).toEqual({
      quantity: 12,
      warning: '',
    });
  });
});
