import { describe, expect, test } from 'bun:test';

import {
  canIncreaseTicket,
  eventTotalSeats,
  limitMessage,
  seatAvailability,
  slotAvailabilityText,
} from '../event-page';

// Odoo 20 source: odoo-old/addons/pos_self_order_event/static/src/app/pages/
//   event_page/event_page.js (pinned 67611077d3ee)
// Odoo cases: static/tests/unit/pages/event_page.test.js `slotAvailabilityText`,
// `seatAvailability`, `changeQuantity`.

const tickets = [
  {
    id: 10,
    name: 'VIP',
    price: 100,
    seatsMax: 10,
    seatsAvailable: 5,
    productId: 100,
    productServiceTracking: 'event',
  },
  {
    id: 11,
    name: 'Standard',
    price: 50,
    seatsMax: 5,
    seatsAvailable: 2,
    productId: 101,
    productServiceTracking: 'event',
  },
];

describe('slotAvailabilityText (:147-155)', () => {
  test('the Odoo cases', () => {
    expect(slotAvailabilityText({ id: 1, seatsAvailable: 5 }, true)).toBe('5 seats available');
    expect(slotAvailabilityText({ id: 1, seatsAvailable: 0 }, true)).toBe('No seats available');
    expect(slotAvailabilityText({ id: 1, seatsAvailable: 0 }, false)).toBe('Unlimited Seats');
  });
});

describe('seatAvailability (:157-166)', () => {
  const base = {
    ticket: { id: 10, seatsAvailable: 5, seatsMax: 10 },
    selectedSlot: null,
    slotTicketAvailabilities: {},
  };

  test('the Odoo cases', () => {
    const unlimitedEvent = { isMultiSlots: false, seatsLimited: false, seatsAvailable: 0 };
    expect(seatAvailability({ ...base, event: unlimitedEvent })).toBe(true);
    expect(seatAvailability({ ...base, event: { ...unlimitedEvent, seatsLimited: true } })).toBe(
      false,
    );
    expect(
      seatAvailability({
        ...base,
        event: { isMultiSlots: true, seatsLimited: true, seatsAvailable: 0 },
        selectedSlot: 1,
        slotTicketAvailabilities: { 10: { 1: 5 } },
      }),
    ).toBe(true);
  });

  test('a ticket with no maximum is available when the event is not limited', () => {
    expect(
      seatAvailability({
        event: { isMultiSlots: false, seatsLimited: false, seatsAvailable: 0 },
        ticket: { id: 10, seatsAvailable: 0, seatsMax: 0 },
        selectedSlot: null,
        slotTicketAvailabilities: {},
      }),
    ).toBe(true);
  });

  test('a selected slot with no availability hides the ticket', () => {
    expect(
      seatAvailability({
        event: { isMultiSlots: true, seatsLimited: false, seatsAvailable: 0 },
        ticket: { id: 10, seatsAvailable: 5, seatsMax: 10 },
        selectedSlot: 1,
        slotTicketAvailabilities: { 10: { 1: 0 } },
      }),
    ).toBe(false);
  });
});

describe('eventTotalSeats (:245-254)', () => {
  test('sums the ticket seats, unlimited when one ticket is unlimited', () => {
    expect(eventTotalSeats(tickets)).toBe(7);
    expect(eventTotalSeats([...tickets, { seatsMax: 0, seatsAvailable: 0 }])).toBe(
      Number.MAX_SAFE_INTEGER,
    );
  });
});

describe('canIncreaseTicket (:194-243)', () => {
  const event = {
    id: 1,
    isMultiSlots: false,
    seatsLimited: true,
    seatsAvailable: 10,
    slotIds: [],
    tickets,
  };

  test('caps at the ticket availability', () => {
    expect(
      canIncreaseTicket({
        ticket: { id: 10, seatsMax: 10, seatsAvailable: 2 },
        event,
        newQty: 3,
        selectedSlot: null,
        slotTicketAvailabilities: {},
        ticketQuantities: {},
      }),
    ).toEqual({ allowed: false, limit: 2, limitType: 'ticket' });

    expect(
      canIncreaseTicket({
        ticket: { id: 10, seatsMax: 10, seatsAvailable: 2 },
        event,
        newQty: 2,
        selectedSlot: null,
        slotTicketAvailabilities: {},
        ticketQuantities: {},
      }),
    ).toEqual({ allowed: true });
  });

  test('caps at the event availability', () => {
    expect(
      canIncreaseTicket({
        ticket: { id: 10, seatsMax: 0, seatsAvailable: 0 },
        event: { ...event, seatsAvailable: 1 },
        newQty: 2,
        selectedSlot: null,
        slotTicketAvailabilities: {},
        ticketQuantities: {},
      }),
    ).toEqual({ allowed: false, limit: 1, limitType: 'event' });
  });

  test('subtracts the other selected tickets', () => {
    expect(
      canIncreaseTicket({
        ticket: { id: 10, seatsMax: 10, seatsAvailable: 10 },
        event,
        newQty: 4,
        selectedSlot: null,
        slotTicketAvailabilities: {},
        ticketQuantities: { 10: 1, 11: 6 },
      }).allowed,
    ).toBe(false);
  });

  test('with a slot, the slot remaining and the slot ticket availability cap', () => {
    const multi = { ...event, isMultiSlots: true };
    const availabilities = { 10: { 1: 5 }, 11: { 1: 3 } };

    expect(
      canIncreaseTicket({
        ticket: { id: 10, seatsMax: 10, seatsAvailable: 10 },
        event: multi,
        newQty: 5,
        selectedSlot: 1,
        slotTicketAvailabilities: availabilities,
        ticketQuantities: { 11: 1 },
      }),
    ).toEqual({ allowed: false, limit: 5, limitType: 'slot' });

    expect(
      canIncreaseTicket({
        ticket: { id: 10, seatsMax: 10, seatsAvailable: 10 },
        event: multi,
        newQty: 4,
        selectedSlot: 1,
        slotTicketAvailabilities: availabilities,
        ticketQuantities: { 11: 1 },
      }),
    ).toEqual({ allowed: true });

    expect(
      canIncreaseTicket({
        ticket: { id: 11, seatsMax: 10, seatsAvailable: 10 },
        event: multi,
        newQty: 4,
        selectedSlot: 1,
        slotTicketAvailabilities: availabilities,
        ticketQuantities: {},
      }),
    ).toEqual({ allowed: false, limit: 3, limitType: 'ticket' });

    expect(
      canIncreaseTicket({
        ticket: { id: 10, seatsMax: 10, seatsAvailable: 10 },
        event: multi,
        newQty: 100,
        selectedSlot: 1,
        slotTicketAvailabilities: { 10: { 1: 'unlimited' } },
        ticketQuantities: {},
      }),
    ).toEqual({ allowed: true });
  });
});

describe('limitMessage (:256-263)', () => {
  test('no limit versus a remaining count', () => {
    expect(limitMessage(0, 'slot')).toBe('No seats available for slot');
    expect(limitMessage(undefined, 'ticket')).toBe('No seats available for ticket');
    expect(limitMessage(3, 'event')).toBe('Only 3 seats available for event');
  });
});
