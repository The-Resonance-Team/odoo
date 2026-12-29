import { describe, expect, test } from 'bun:test';

import {
  computeDisplayRemainingSeats,
  computeIsEventMultiSlot,
  computeTotalFutureSlots,
  computeTotalTicketSeats,
} from '../sale';

// Odoo 20 source: odoo-old/addons/pos_event/static/src/app/components/
// product_card/product_card.js (pinned 67611077d3ee) :7-50 and the Odoo unit
// tests static/tests/unit/components/product_card.test.js.

describe('totalTicketSeats (product_card.js:26-49; Odoo product_card.test.js)', () => {
  test('ticket seats_max=0 shows unlimited (0) when event not limited', () => {
    expect(
      computeTotalTicketSeats({
        seatsLimited: false,
        seatsAvailable: 0,
        eventTicketIds: [{ seatsMax: 0, seatsAvailable: 0 }],
      }),
    ).toBe(0);
  });

  test('ticket seats_max=0 respects event limit when event is limited', () => {
    expect(
      computeTotalTicketSeats({
        seatsLimited: true,
        seatsAvailable: 5,
        eventTicketIds: [{ seatsMax: 0, seatsAvailable: 0 }],
      }),
    ).toBe(5);
  });

  test('ticket seats_max=0 shows sold out (-1) only when limited event has no seats', () => {
    expect(
      computeTotalTicketSeats({
        seatsLimited: true,
        seatsAvailable: 0,
        eventTicketIds: [{ seatsMax: 0, seatsAvailable: 0 }],
      }),
    ).toBe(-1);
  });

  test('tickets with seats_max>0 sum their seats and respect the event limit', () => {
    expect(
      computeTotalTicketSeats({
        seatsLimited: true,
        seatsAvailable: 8,
        eventTicketIds: [{ seatsMax: 5, seatsAvailable: 3 }],
      }),
    ).toBe(3);
    expect(
      computeTotalTicketSeats({
        seatsLimited: true,
        seatsAvailable: 10,
        eventTicketIds: [
          { seatsMax: 5, seatsAvailable: 2 },
          { seatsMax: 5, seatsAvailable: 2 },
        ],
      }),
    ).toBe(4);
    expect(
      computeTotalTicketSeats({
        seatsLimited: false,
        seatsAvailable: 0,
        eventTicketIds: [{ seatsMax: 5, seatsAvailable: 0 }],
      }),
    ).toBe(-1);
  });

  test('no tickets is unlimited (0)', () => {
    expect(computeTotalTicketSeats({ seatsLimited: true, seatsAvailable: 5 })).toBe(0);
    expect(computeTotalTicketSeats(null)).toBe(0);
  });
});

describe('remaining seats getters (product_card.js:8-25)', () => {
  test('isEventMultiSlot and displayRemainingSeats', () => {
    expect(computeIsEventMultiSlot(null, true)).toBe(false);
    expect(computeIsEventMultiSlot({ id: 1 }, true)).toBe(true);
    expect(computeDisplayRemainingSeats({ id: 1 }, true, 0)).toBe(true);
    expect(computeDisplayRemainingSeats({ id: 1 }, false, 0)).toBe(false);
    expect(computeDisplayRemainingSeats({ id: 1 }, false, 3)).toBe(true);
    expect(computeDisplayRemainingSeats(null, false, 3)).toBe(false);
  });

  test('totalFutureSlots keeps future slots not sold out on limited events', () => {
    const now = new Date('2026-01-02T00:00:00.000Z');
    const slots = [
      {
        startDatetime: new Date('2026-01-01T23:59:59.000Z'),
        seatsAvailable: 2,
        event: { seatsLimited: true },
      },
      {
        startDatetime: new Date('2026-01-02T00:00:00.000Z'),
        seatsAvailable: 2,
        event: { seatsLimited: true },
      },
      {
        startDatetime: new Date('2026-01-03T00:00:00.000Z'),
        seatsAvailable: 0,
        event: { seatsLimited: true },
      },
      {
        startDatetime: new Date('2026-01-03T00:00:00.000Z'),
        seatsAvailable: 0,
        event: { seatsLimited: false },
      },
      {
        startDatetime: new Date('2026-01-04T00:00:00.000Z'),
        seatsAvailable: 2,
        event: { seatsLimited: true },
      },
    ];
    expect(computeTotalFutureSlots({ id: 1 }, slots, now)).toBe(2);
    expect(computeTotalFutureSlots(null, slots, now)).toBe(0);
    expect(computeTotalFutureSlots({ id: 1 }, undefined, now)).toBe(0);
  });
});
