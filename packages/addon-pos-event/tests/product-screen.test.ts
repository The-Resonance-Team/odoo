import { describe, expect, test } from 'bun:test';

import {
  buildEventProductImageUrl,
  buildSlotTicketPairs,
  computeEventCurrentAvailability,
  computeMultiSlotTicketAvailabilities,
  computeSingleSlotTicketAvailabilities,
  computeSlotAvailabilityPerSlot,
  computeTicketPriceExtra,
  countEventRegistrations,
  EVENT_SOLD_OUT_MESSAGE,
  filterProductsForEventScreen,
  hasAvailableMultiSlotTickets,
  hasAvailableSingleSlotTickets,
  isEventSoldOut,
  selectFutureSlots,
  selectSellableEventTickets,
  selectUnsyncedEventRegistrations,
} from '../sale';

// Odoo 20 source: odoo-old/addons/pos_event/static/src/app/screens/
// product_screen/product_screen.js (pinned 67611077d3ee) :13-304 and
// addons/pos_event/tests/test_frontend.py.

const reg = (
  eventId: number,
  eventSlotId: number | null,
  eventTicketId: number | null,
  isSynced = false,
) => ({ eventId, eventSlotId, eventTicketId, isSynced });

describe('product screen filters and counts (product_screen.js:13-67)', () => {
  test('hides event-ticket products and builds the event image URL', () => {
    const products = [
      { id: 1, serviceTracking: 'event' },
      { id: 2, serviceTracking: null },
      { id: 3, serviceTracking: 'lot' },
    ];
    expect(filterProductsForEventScreen(products).map((p) => p.id)).toEqual([2, 3]);
    expect(buildEventProductImageUrl({ id: 4, image1024: 'abc', writeDate: 'w1' })).toBe(
      '/web/image?model=event.event&id=4&field=image_1024&unique=w1',
    );
    expect(buildEventProductImageUrl({ id: 4, image1024: false, writeDate: 'w1' })).toBe(false);
  });

  test('keeps unsynced registrations of the event and counts by slot/ticket', () => {
    const regs = [reg(1, 1, 10), reg(1, 1, 10, true), reg(1, 2, 10), reg(1, 1, 20), reg(2, 1, 10)];
    const unsynced = selectUnsyncedEventRegistrations(regs, 1);
    expect(unsynced).toHaveLength(3);
    expect(countEventRegistrations(unsynced)).toBe(3);
    expect(countEventRegistrations(unsynced, 1)).toBe(2);
    expect(countEventRegistrations(unsynced, 1, 10)).toBe(1);
    expect(countEventRegistrations(unsynced, null, 10)).toBe(2);
    expect(computeEventCurrentAvailability(2, unsynced)).toBe(0);
    expect(computeEventCurrentAvailability(10, unsynced)).toBe(7);
    expect(isEventSoldOut(true, 0)).toBe(true);
    expect(isEventSoldOut(false, 0)).toBe(false);
    expect(isEventSoldOut(true, 1)).toBe(false);
    expect(EVENT_SOLD_OUT_MESSAGE).toBe('No more seats available for this event');
  });

  test('keeps tickets with an event-tracking product and future slots', () => {
    const tickets = [
      { id: 1, product: { serviceTracking: 'event' } },
      { id: 2, product: null },
      { id: 3, product: { serviceTracking: 'lot' } },
    ];
    expect(selectSellableEventTickets(tickets).map((t) => t.id)).toEqual([1]);
    const now = new Date('2026-01-02T00:00:00.000Z');
    const slots = [
      { id: 1, startDatetime: new Date('2026-01-01T23:59:59.000Z'), seatsAvailable: 1 },
      { id: 2, startDatetime: now, seatsAvailable: 1 },
      { id: 3, startDatetime: new Date('2026-01-02T00:00:01.000Z'), seatsAvailable: 1 },
    ];
    expect(selectFutureSlots(slots, now).map((s) => s.id)).toEqual([3]);
  });
});

describe('single slot ticket availability (product_screen.js:188-222)', () => {
  test('applies seats, unsynced counts and per-order limit', () => {
    const regs = [
      reg(1, null, 1),
      reg(1, null, 1),
      reg(1, null, 2),
      reg(1, null, 5),
      reg(1, null, 5),
    ];
    const availability = computeSingleSlotTicketAvailabilities({
      tickets: [
        { id: 1, seatsMax: 0, seatsAvailable: 0, limitMaxPerOrder: 3 },
        { id: 2, seatsMax: 5, seatsAvailable: 4, limitMaxPerOrder: 2 },
        { id: 3, seatsMax: 0, seatsAvailable: 0, limitMaxPerOrder: 0 },
        { id: 4, seatsMax: 5, seatsAvailable: 1, limitMaxPerOrder: 0 },
        { id: 5, seatsMax: 5, seatsAvailable: 1, limitMaxPerOrder: 0 },
      ],
      unsyncedRegistrations: regs,
    });
    expect(availability).toEqual({ 1: 3, 2: 2, 3: 'unlimited', 4: 1, 5: 0 });
    expect(hasAvailableSingleSlotTickets(availability)).toBe(true);
    expect(hasAvailableSingleSlotTickets({ 1: 0, 2: -1 })).toBe(false);
  });
});

describe('multi slot availability (product_screen.js:71-178)', () => {
  const event = { seatsLimited: true, seatsMax: 10 };
  const slots = [
    { id: 1, startDatetime: new Date('2026-01-03T00:00:00.000Z'), seatsAvailable: 2 },
    { id: 2, startDatetime: new Date('2026-01-03T01:00:00.000Z'), seatsAvailable: 2 },
  ];
  const tickets = [
    { id: 1, seatsMax: 0, seatsAvailable: 0, limitMaxPerOrder: 3 },
    { id: 2, seatsMax: 1, seatsAvailable: 1, limitMaxPerOrder: 0 },
  ];
  const regs = [reg(1, 1, 1)];

  test('pairs are ticket-major and slot-minor', () => {
    expect(buildSlotTicketPairs(tickets, slots)).toEqual([
      [1, 1],
      [2, 1],
      [1, 2],
      [2, 2],
    ]);
  });

  test('computes per slot/ticket availability with unsynced registrations', () => {
    const availability = computeMultiSlotTicketAvailabilities({
      event,
      slots,
      tickets,
      slotTicketAvailabilities: [null, 5, 3, 1],
      unsyncedRegistrations: regs,
    });
    expect(availability).toEqual({
      1: { 1: 3, 2: 2 },
      2: { 1: 1, 2: 1 },
    });
    expect(hasAvailableMultiSlotTickets(availability)).toBe(true);
    expect(hasAvailableMultiSlotTickets({ 1: { 1: 0 }, 2: { 1: -1 } })).toBe(false);
  });

  test('computes availability per slot from ticket totals and slot seats', () => {
    const availabilityByTicket = {
      1: { 1: 3, 2: 2 },
      2: { 1: 1, 2: 1 },
    };
    expect(
      computeSlotAvailabilityPerSlot({
        event,
        slots,
        tickets,
        availabilityByTicket,
        unsyncedRegistrations: regs,
      }),
    ).toEqual({ 1: 1, 2: 2 });
    expect(
      computeSlotAvailabilityPerSlot({
        event: { seatsLimited: false },
        slots,
        tickets,
        availabilityByTicket,
        unsyncedRegistrations: regs,
      }),
    ).toEqual({ 1: 4, 2: 3 });
    expect(
      computeSlotAvailabilityPerSlot({
        event,
        slots,
        tickets,
        availabilityByTicket: {
          1: { 1: 'unlimited', 2: 'unlimited' },
          2: { 1: 'unlimited', 2: 'unlimited' },
        },
        unsyncedRegistrations: regs,
      }),
    ).toEqual({ 1: 1, 2: 2 });
  });

  test('ticket price extra subtracts the product list price', () => {
    expect(computeTicketPriceExtra({ price: 200, product: { listPrice: 100 } })).toBe(100);
  });
});
