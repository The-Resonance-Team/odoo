import { describe, expect, test } from 'bun:test';

import {
  applyEventOrderLineValues,
  buildMyTicketsUrl,
  buildRegistrationsDataRequest,
  EVENT_PLACEHOLDER_IMAGE,
  eventImageUrl,
  filterAssociatedProducts,
  hasEventTicket,
  planCartQuantityChange,
  planProductSelection,
  planSelfOrderAddToCart,
  ticketAvailabilityText,
} from '../index';
import type { EventSummary, EventTicket } from '../index';

// Odoo 20 source: odoo-old/addons/pos_self_order_event/static/src/app/
// (pinned 67611077d3ee)
// Odoo cases: static/tests/unit/components/product_card.test.js,
// pages/cart_page.test.js and services/self_order_service.test.js.

const ticket = (overrides: Partial<EventTicket> = {}): EventTicket => ({
  id: 10,
  name: 'VIP',
  price: 100,
  seatsMax: 10,
  seatsAvailable: 5,
  productId: 100,
  productServiceTracking: 'event',
  ...overrides,
});

const event = (overrides: Partial<EventSummary> = {}): EventSummary => ({
  id: 1,
  seatsLimited: true,
  seatsAvailable: 5,
  isMultiSlots: false,
  slotIds: [],
  tickets: [ticket()],
  ...overrides,
});

describe('ticketAvailabilityText (product_card.js:6-28)', () => {
  test('the Odoo cases', () => {
    expect(ticketAvailabilityText(event({ slotIds: [1] }))).toBe('1 slots available');
    expect(ticketAvailabilityText(event({ seatsAvailable: 5 }))).toBe('5 seats available');
    expect(ticketAvailabilityText(event({ seatsAvailable: 0 }))).toBe('Sold out');
    expect(
      ticketAvailabilityText(
        event({
          seatsLimited: false,
          tickets: [ticket({ seatsMax: 0, seatsAvailable: 0 })],
        }),
      ),
    ).toBe('Unlimited Seats');
  });

  test('an unlimited event sums the ticket seats', () => {
    expect(
      ticketAvailabilityText(
        event({
          seatsLimited: false,
          tickets: [ticket({ seatsAvailable: 3 }), ticket({ id: 11, seatsAvailable: 4 })],
        }),
      ),
    ).toBe('7 seats available');
  });
});

describe('selectProduct (product_card.js:30-36)', () => {
  test('the Odoo cases', () => {
    expect(planProductSelection({ eventId: null })).toEqual({ action: 'add-to-cart' });
    expect(planProductSelection({ eventId: 1 })).toEqual({
      action: 'navigate',
      route: 'event_page',
      params: { id: 1 },
    });
  });
});

describe('associatedProducts (pos_category.js:4-9)', () => {
  test('event products are filtered out', () => {
    const products = [
      { id: 1, serviceTracking: 'event' },
      { id: 2, serviceTracking: 'product' },
      { id: 3, serviceTracking: null },
    ];
    expect(filterAssociatedProducts(products).map((product) => product.id)).toEqual([2, 3]);
  });
});

describe('changeQuantity (cart_page.js:11-19)', () => {
  test('the Odoo case: an event line cannot change quantity', () => {
    expect(planCartQuantityChange({ eventTicketId: 1 }, false)).toEqual({
      action: 'warning',
      message: 'You cannot change quantity for a line linked with an event registration',
    });
    expect(planCartQuantityChange({ eventTicketId: null }, false)).toEqual({
      action: 'delegate',
      increase: false,
    });
  });
});

describe('hasEventTicket (confirmation_page.js:5-10)', () => {
  test('no order, no line and an event line', () => {
    expect(hasEventTicket(null)).toBe(false);
    expect(hasEventTicket(undefined)).toBe(false);
    expect(hasEventTicket({})).toBe(false);
    expect(hasEventTicket({ lines: [{ eventTicketId: null }] })).toBe(false);
    expect(hasEventTicket({ lines: [{ eventTicketId: null }, { eventTicketId: 3 }] })).toBe(true);
  });
});

describe('getEventOrderLineValues (card_utils.js:3-28)', () => {
  test('a ticket id and a numeric price override the line', () => {
    expect(
      applyEventOrderLineValues({ price_unit: 50 }, { eventPrice: 80, eventTicketId: 3 }),
    ).toEqual({
      price_unit: 80,
      event_ticket_id: 3,
    });
    expect(
      applyEventOrderLineValues({ price_unit: 50 }, { eventPrice: 0, eventTicketId: 3 }),
    ).toEqual({
      price_unit: 0,
      event_ticket_id: 3,
    });
  });

  test('a missing ticket id or price keeps the line', () => {
    const values = { price_unit: 50 };
    expect(applyEventOrderLineValues(values, { eventPrice: 80 })).toBe(values);
    expect(applyEventOrderLineValues(values, { eventTicketId: 3 })).toBe(values);
  });
});

describe('eventImageUrl (self_order_service.js:20-24)', () => {
  test('the Odoo case', () => {
    expect(eventImageUrl({ id: 1, image1024: null })).toBe(EVENT_PLACEHOLDER_IMAGE);
    expect(eventImageUrl({ id: 1, image1024: 'testimageformat' })).toBe(
      '/web/image/event.event/1/image_1024',
    );
  });
});

describe('addToCart (self_order_service.js:26-47)', () => {
  test('an event product creates the line, others delegate', () => {
    const values = { product_id: 1 };
    expect(planSelfOrderAddToCart({ serviceTracking: 'event', values })).toEqual({
      action: 'create-line',
      values,
    });
    expect(planSelfOrderAddToCart({ serviceTracking: 'product', values })).toEqual({
      action: 'delegate',
    });
  });
});

describe('downloadOrderTickets (order_history_page.js:14-34)', () => {
  test('builds the my_tickets URL', () => {
    expect(buildMyTicketsUrl({ eventId: 1, registrationIds: [4, 5], ticketsHash: 'abc' })).toBe(
      '/event/1/my_tickets?registration_ids=[4,5]&tickets_hash=abc',
    );
  });

  test('builds the rpc payload', () => {
    expect(
      buildRegistrationsDataRequest({
        accessToken: 'pos-token',
        orderId: 7,
        eventTicketId: 3,
        orderAccessToken: 'order-token',
      }),
    ).toEqual({
      access_token: 'pos-token',
      order_id: 7,
      event_ticket_id: 3,
      order_access_token: 'order-token',
    });
  });
});
